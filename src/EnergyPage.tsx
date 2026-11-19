import { useEffect, useMemo, useRef, useState } from 'react'
import type { CSSProperties, PointerEvent } from 'react'
import { EvCard, Icon } from './App'
import type { EvState } from './App'
import './EnergyPage.css'

/* ---------- Plant model ---------- */

const PANELS = 20
const PANEL_W = 440
const SOLAR_KWP = (PANELS * PANEL_W) / 1000
const BREAKER_A = 40
const GRID_CO2_KG_PER_KWH = 0.85
const TARIFF_IDR = 1444.7

/** Clear-sky output with a few passing clouds, in kW, for an hour of the day (decimal). */
function solarAt(h: number) {
  if (h < 6.1 || h > 18.2) return 0
  const clear = SOLAR_KWP * 0.84 * Math.pow(Math.sin((Math.PI * (h - 6.1)) / 12.1), 1.4)
  const cloud = 1 - 0.2 * Math.max(0, Math.sin(h * 2.3) * Math.sin(h * 0.9 + 1))
  return clear * cloud
}

/** Typical household profile without the EV, in kW. */
function houseAt(h: number) {
  return 0.42 + 0.55 * Math.exp(-(((h - 13) / 3) ** 2)) + 1.3 * Math.exp(-(((h - 7.2) / 1.1) ** 2)) + 2.1 * Math.exp(-(((h - 19.6) / 1.7) ** 2))
}

const integrate = (f: (h: number) => number, to: number, step = 0.05) => {
  let sum = 0
  for (let h = 0; h < to; h += step) sum += f(h) * Math.min(step, to - h)
  return sum
}

/* Home battery: 13.5 kWh, 5 kW, keeps 10 % back for outages. */
const BATT_KWH = 13.5
const BATT_KW = 5
const BATT_RESERVE = 0.1
const BATT_EFF = 0.95

/** Battery power for a given surplus (solar − load), in kW: + charging, − discharging. */
function batteryPower(surplus: number, storedKwh: number) {
  if (surplus > 0) return storedKwh < BATT_KWH - 0.01 ? Math.min(surplus, BATT_KW) : 0
  return storedKwh > BATT_KWH * BATT_RESERVE + 0.01 ? -Math.min(-surplus, BATT_KW) : 0
}

/** Runs the day from midnight with the battery in self-consumption mode. */
function simulateDay(to: number) {
  const step = 0.05
  let stored = BATT_KWH * 0.46
  let produced = 0, consumed = 0, exported = 0, imported = 0, charged = 0, discharged = 0
  for (let h = 0; h < to; h += step) {
    const dt = Math.min(step, to - h)
    const s = solarAt(h), l = houseAt(h)
    const b = batteryPower(s - l, stored)
    stored = Math.min(BATT_KWH, Math.max(0, stored + (b > 0 ? b * BATT_EFF : b) * dt))
    const grid = l - s + b
    produced += s * dt; consumed += l * dt
    if (grid > 0) imported += grid * dt; else exported += -grid * dt
    if (b > 0) charged += b * dt; else discharged += -b * dt
  }
  return { produced, consumed, exported, imported, charged, discharged, stored, selfSufficiency: consumed > 0 ? 1 - imported / consumed : 0 }
}

const COLORS = { solar: '#c98500', home: '#3987e5', grid: '#199e70', ev: '#9085e9', battery: '#0ca30c' }
const PHASE_COLORS = ['#3987e5', '#d95926', '#199e70']

const fmtKw = (kw: number) => `${Math.abs(kw) < 10 ? Math.abs(kw).toFixed(2) : Math.abs(kw).toFixed(1)}`
const fmtTime = (h: number) => `${String(Math.floor(h) % 24).padStart(2, '0')}:${String(Math.round((h % 1) * 60) % 60).padStart(2, '0')}`

/** Small live wobble so the readings breathe like a real meter. */
function useTick(ms: number) {
  const [tick, setTick] = useState(0)
  useEffect(() => {
    const id = window.setInterval(() => setTick((t) => t + 1), ms)
    return () => window.clearInterval(id)
  }, [ms])
  return tick
}
const wobble = (tick: number, seed: number, amount: number) => 1 + amount * Math.sin(tick * 1.7 + seed * 12.9898) * Math.cos(tick * 0.6 + seed)

type Loads = { lighting: number; climate: number; media: number; outdoor: number; ev: number; base: number }

export default function EnergyPage({ now, loads, ev, evOn, evKw, onEvToggle, onEvLimit }: {
  now: Date
  loads: Loads
  ev: EvState
  evOn: boolean
  evKw: number
  onEvToggle: () => void
  onEvLimit: (v: number) => void
}) {
  const tick = useTick(2000)
  const hour = now.getHours() + now.getMinutes() / 60

  const solarKw = solarAt(hour) * wobble(tick, 1, 0.025)
  const houseKw = (loads.lighting + loads.climate + loads.media + loads.outdoor + loads.base) / 1000 * wobble(tick, 2, 0.015)
  const totalKw = houseKw + evKw

  const today = useMemo(() => ({ ...simulateDay(hour), forecast: integrate(solarAt, 24) }), [hour])

  // Live battery: starts where the day's simulation left it, then follows the live surplus (same ×60 demo clock as the EV).
  const [stored, setStored] = useState(() => simulateDay(new Date().getHours() + new Date().getMinutes() / 60).stored)
  const battKw = batteryPower(solarKw - totalKw, stored)
  const battRef = useRef(battKw)
  useEffect(() => { battRef.current = battKw })
  useEffect(() => {
    const kw = battRef.current
    const hours = (2 / 3600) * 60
    setStored((s) => Math.min(BATT_KWH, Math.max(0, s + (kw > 0 ? kw * BATT_EFF : kw) * hours)))
  }, [tick])
  const soc = stored / BATT_KWH
  const gridKw = totalKw - solarKw + battKw // + import, − export

  // House circuits are spread over the three phases; the EV wallbox is a single-phase 32 A load on L3.
  // The 3-phase inverter feeds a third of the solar output into each phase.
  const phaseLoadKw = [
    (loads.base + loads.lighting + loads.media) / 1000,
    loads.climate / 1000,
    (loads.outdoor / 1000) + evKw,
  ].map((kw, i) => kw * wobble(tick, 3 + i, 0.02))
  const phases = phaseLoadKw.map((kw, i) => {
    const net = kw - (solarKw - battKw) / 3
    const amps = (Math.abs(net) * 1000) / 230
    const volts = 230.6 + (net < 0 ? 1.4 : -0.06 * amps) + 0.8 * Math.sin(tick * 0.9 + i * 2.1)
    return { name: `L${i + 1}`, kw, net, volts, amps: (Math.abs(net) * 1000) / volts, color: PHASE_COLORS[i] }
  })
  const ampsList = phases.map((p) => p.amps)
  const avgA = ampsList.reduce((a, b) => a + b, 0) / 3
  // NEMA definition: largest deviation from the average phase current, relative to the average
  const imbalance = avgA > 0.5 ? Math.max(...ampsList.map((a) => Math.abs(a - avgA))) / avgA : 0
  const frequency = 50 + 0.02 * Math.sin(tick * 0.7)
  const pf = 0.96 + 0.015 * Math.sin(tick * 0.4)

  const breakdown = [
    { id: 'ev', label: 'EV charging', icon: 'bolt', kw: loads.ev / 1000 },
    { id: 'climate', label: 'Climate', icon: 'snow', kw: loads.climate / 1000 },
    { id: 'base', label: 'Always-on & kitchen', icon: 'home', kw: loads.base / 1000 },
    { id: 'outdoor', label: 'Pool & garden', icon: 'drop', kw: loads.outdoor / 1000 },
    { id: 'media', label: 'TV & audio', icon: 'tv', kw: loads.media / 1000 },
    { id: 'lighting', label: 'Lighting', icon: 'bulb', kw: loads.lighting / 1000 },
  ].sort((a, b) => b.kw - a.kw)
  const maxBreak = Math.max(...breakdown.map((b) => b.kw), 0.1)

  const exporting = gridKw < 0

  return (
    <main className="energy-page">
      <header className="en-head">
        <div>
          <p>{now.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })}</p>
          <h1>Energy</h1>
        </div>
        <span className="en-live"><i /> Live · {fmtTime(hour)}</span>
      </header>

      <section className="en-tiles">
        <Tile icon="solar" tone="solar" label="Solar production" value={fmtKw(solarKw)} unit="kW"
          sub={solarKw > 0.05 ? `${Math.round((solarKw / SOLAR_KWP) * 100)}% of ${SOLAR_KWP.toFixed(1)} kWp` : 'Inverter asleep · no sun'} />
        <Tile icon="home" tone="home" label="Home consumption" value={fmtKw(totalKw)} unit="kW"
          sub={evKw > 0 ? `incl. ${evKw.toFixed(1)} kW EV charging` : 'House circuits'} />
        <Tile icon="battery" tone="battery" label={battKw > 0.02 ? 'Battery charging' : battKw < -0.02 ? 'Battery discharging' : 'Home battery'} value={`${Math.round(soc * 100)}`} unit="%"
          sub={battKw > 0.02 ? `+${battKw.toFixed(2)} kW from solar` : battKw < -0.02 ? `${(-battKw).toFixed(2)} kW to the house` : soc >= 0.99 ? 'Full · standing by' : 'Holding 10 % reserve'} />
        <Tile icon="pylon" tone="grid" label={Math.abs(gridKw) < 0.02 ? 'Grid' : exporting ? 'Exporting to grid' : 'Importing from grid'} value={fmtKw(gridKw)} unit="kW"
          sub={Math.abs(gridKw) < 0.02 ? 'Running on solar & battery' : exporting ? 'Surplus solar sold to PLN' : `≈ Rp ${Math.round(gridKw * TARIFF_IDR).toLocaleString('id-ID')} per hour`} />
        <Tile icon="leaf" tone="good" label="Self-sufficiency today" value={`${Math.round(today.selfSufficiency * 100)}`} unit="%"
          sub={`${(today.produced * GRID_CO2_KG_PER_KWH).toFixed(1)} kg CO₂ avoided`} />
      </section>

      <section className="en-grid">
        <div className="en-card en-flow-card">
          <CardHead icon="energy" title="Power flow" sub="Where the energy is going right now" />
          <PowerFlow solar={solarKw} house={houseKw} ev={evKw} grid={gridKw} battery={battKw} soc={soc} evSoc={ev.soc} />
        </div>

        <div className="en-card en-day-card">
          <CardHead icon="sun" title="Today" sub={`Produced ${today.produced.toFixed(1)} kWh · used ${today.consumed.toFixed(1)} kWh`} />
          <DayChart hour={hour} solarNow={solarKw} homeNow={totalKw} />
          <div className="en-day-stats">
            <div><small>Produced</small><strong>{today.produced.toFixed(1)}<span> kWh</span></strong></div>
            <div><small>Forecast</small><strong>{today.forecast.toFixed(1)}<span> kWh</span></strong></div>
            <div><small>Into battery</small><strong>{today.charged.toFixed(1)}<span> kWh</span></strong></div>
            <div><small>Grid in / out</small><strong>{today.imported.toFixed(1)}<span> / </span>{today.exported.toFixed(1)}<span> kWh</span></strong></div>
          </div>
        </div>

        <div className="en-card en-solar-card">
          <CardHead icon="solar" title="Solar array" sub={`${PANELS} × ${PANEL_W} W · roof, north-facing`}
            badge={solarKw > 0.05 ? { tone: 'good', text: 'Producing' } : { tone: 'idle', text: 'Standby' }} />
          <SolarArray kw={solarKw} tick={tick} />
          <div className="en-kv">
            <div><small>Inverter</small><strong>{solarKw > 0.05 ? '97.4 %' : '—'}</strong><span>efficiency</span></div>
            <div><small>DC string</small><strong>{solarKw > 0.05 ? `${Math.round(360 + solarKw * 6)} V` : '0 V'}</strong><span>{solarKw > 0.05 ? `${((solarKw * 1000) / (360 + solarKw * 6)).toFixed(1)} A` : '0.0 A'}</span></div>
            <div><small>Inverter temp.</small><strong>{Math.round(31 + solarKw * 1.6)} °C</strong><span>normal</span></div>
            <div><small>Lifetime</small><strong>{(18.42 + today.produced / 1000).toFixed(2)} MWh</strong><span>since Mar 2024</span></div>
          </div>
        </div>

        <div className="en-card en-batt-card">
          <CardHead icon="battery" title="Home battery" sub={`${BATT_KWH} kWh · ${BATT_KW} kW · LFP`}
            badge={battKw > 0.02 ? { tone: 'good', text: 'Charging' } : battKw < -0.02 ? { tone: 'good', text: 'Discharging' } : { tone: 'idle', text: 'Idle' }} />
          <HomeBattery soc={soc} kw={battKw} />
          <div className="en-kv">
            <div><small>Stored</small><strong>{stored.toFixed(1)} kWh</strong><span>of {BATT_KWH}</span></div>
            <div><small>{battKw >= 0 ? 'Full in' : 'Lasts'}</small><strong>{battKw > 0.02 ? fmtHoursShort((BATT_KWH - stored) / (battKw * BATT_EFF)) : battKw < -0.02 ? fmtHoursShort((stored - BATT_KWH * BATT_RESERVE) / -battKw) : '—'}</strong><span>{battKw < -0.02 ? 'at this load' : 'at this rate'}</span></div>
            <div><small>Today</small><strong>+{today.charged.toFixed(1)} / −{today.discharged.toFixed(1)}</strong><span>kWh in / out</span></div>
            <div><small>Health</small><strong>98 %</strong><span>412 cycles</span></div>
          </div>
        </div>

        <div className="en-card en-phase-card">
          <CardHead icon="wave" title="3-phase supply" sub={`PLN 3 × ${BREAKER_A} A · 230/400 V · 27.7 kVA`}
            badge={avgA <= 3 ? { tone: 'good', text: 'Light load' } : imbalance > 0.6 ? { tone: 'warn', text: 'Unbalanced' } : { tone: 'good', text: 'Balanced' }} />
          <div className="en-phase-body">
            <Phasor phases={phases} />
            <div className="en-phase-rows" role="table" aria-label="Phase readings">
              <div className="en-phase-row head" role="row">
                <span role="columnheader">Phase</span><span role="columnheader">Voltage</span><span role="columnheader">Current</span>
                <span role="columnheader">Power</span><span role="columnheader">Load of {BREAKER_A} A</span>
              </div>
              {phases.map((p) => {
                const load = Math.min(1, p.amps / BREAKER_A)
                const level = load > 0.85 ? 'critical' : load > 0.65 ? 'warn' : 'ok'
                return (
                  <div className="en-phase-row" role="row" key={p.name}>
                    <span role="cell" className="ph-name"><i style={{ background: p.color }} />{p.name}</span>
                    <span role="cell">{p.volts.toFixed(1)} V</span>
                    <span role="cell">{p.amps.toFixed(1)} A</span>
                    <span role="cell">{p.net < 0 ? '−' : ''}{fmtKw(p.net)} kW{p.net < 0 && <em>export</em>}</span>
                    <span role="cell" className="ph-bar">
                      <b style={{ width: `${load * 100}%`, background: p.color }} />
                      {level !== 'ok' && <em className={`ph-flag ${level}`}>⚠ {Math.round(load * 100)}%</em>}
                    </span>
                  </div>
                )
              })}
            </div>
          </div>
          <div className="en-kv three">
            <div><small>Frequency</small><strong>{frequency.toFixed(2)} Hz</strong></div>
            <div><small>Power factor</small><strong>{pf.toFixed(2)}</strong></div>
            <div><small>Phase imbalance</small><strong>{avgA > 3 ? `${Math.round(imbalance * 100)} %` : '—'}</strong>{avgA <= 3 && <span>load too low to matter</span>}</div>
          </div>
        </div>

        <div className="en-card en-ev-card">
          <EvCar charging={evKw > 0} soc={ev.soc} kw={evKw} />
          <EvCard ev={ev} on={evOn} power={evKw} onToggle={onEvToggle} onLimit={onEvLimit} />
          <div className="en-ev-solar">
            <Icon name="solar" size={16} />
            {evKw > 0
              ? <span>{Math.min(100, Math.round((Math.min(solarKw, totalKw) / totalKw) * 100))}% of the charge is coming from your roof right now</span>
              : <span>Tip: start charging between 10:00 and 14:00 to charge mostly from solar</span>}
          </div>
        </div>

        <div className="en-card en-break-card">
          <CardHead icon="home" title="Where the power goes" sub="Live load by category" />
          <div className="en-break">
            {breakdown.map((b) => (
              <div className="en-break-row" key={b.id} title={`${b.label}: ${(b.kw * 1000).toFixed(0)} W`}>
                <span className="eb-label"><Icon name={b.icon} size={15} />{b.label}</span>
                <span className="eb-bar"><b style={{ width: `${(b.kw / maxBreak) * 100}%` }} /></span>
                <span className="eb-val">{b.kw >= 1 ? `${b.kw.toFixed(2)} kW` : `${Math.round(b.kw * 1000)} W`}</span>
              </div>
            ))}
          </div>
        </div>
      </section>
    </main>
  )
}

function Tile({ icon, tone, label, value, unit, sub }: { icon: string; tone: string; label: string; value: string; unit: string; sub: string }) {
  return (
    <div className={`en-tile tone-${tone}`}>
      <span className="en-tile-icon"><Icon name={icon} size={18} /></span>
      <small>{label}</small>
      <strong>{value}<span>{unit}</span></strong>
      <p>{sub}</p>
    </div>
  )
}

function CardHead({ icon, title, sub, badge }: { icon: string; title: string; sub: string; badge?: { tone: string; text: string } }) {
  return (
    <div className="en-card-head">
      <span className="en-card-icon"><Icon name={icon} size={17} /></span>
      <span><strong>{title}</strong><small>{sub}</small></span>
      {badge && <em className={`en-badge ${badge.tone}`}><i />{badge.text}</em>}
    </div>
  )
}

const fmtHoursShort = (h: number) => {
  if (!isFinite(h) || h <= 0) return '—'
  const m = Math.round(h * 60)
  return m >= 60 ? `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')}` : `${m} min`
}

const CAR_PHOTO = 'https://images.unsplash.com/photo-1590362891991-f776e747a588?auto=format&fit=crop&w=900&q=75'

/** Wall-mounted battery cabinet with a level gauge and an animated current band. */
function HomeBattery({ soc, kw }: { soc: number; kw: number }) {
  const state = kw > 0.02 ? 'charging' : kw < -0.02 ? 'discharging' : 'idle'
  const cells = 10
  return (
    <div className={`hbatt ${state}`}>
      <div className="hbatt-unit" aria-hidden="true">
        <span className="hbatt-logo" />
        <div className="hbatt-cells">
          {Array.from({ length: cells }, (_, i) => {
            const fill = Math.min(1, Math.max(0, soc * cells - (cells - 1 - i)))
            return <i key={i} style={{ '--f': fill } as CSSProperties} />
          })}
        </div>
        <span className="hbatt-led" />
      </div>
      <div className="hbatt-read">
        <strong>{Math.round(soc * 100)}<span>%</span></strong>
        <small>{state === 'charging' ? `Charging +${kw.toFixed(2)} kW` : state === 'discharging' ? `Supplying ${(-kw).toFixed(2)} kW` : soc >= 0.99 ? 'Full' : 'Idle · reserve kept'}</small>
        <div className="hbatt-scale">
          <b style={{ width: `${soc * 100}%` }} />
          <em style={{ left: `${BATT_RESERVE * 100}%` }}>Backup reserve 10%</em>
        </div>
      </div>
    </div>
  )
}

/** The car on the charger, with the cable lit while energy flows. */
function EvCar({ charging, soc, kw }: { charging: boolean; soc: number; kw: number }) {
  return (
    <div className={`evcar ${charging ? 'charging' : ''}`}>
      <img src={CAR_PHOTO} alt="Electric car parked at the wallbox" />
      <span className="evcar-shade" />
      <span className="evcar-wallbox"><i /></span>
      <svg className="evcar-cable" viewBox="0 0 100 60" preserveAspectRatio="none" aria-hidden="true">
        <path d="M8 22 C 14 52, 26 56, 36 46" />
      </svg>
      <span className="evcar-chip">
        <Icon name="bolt" size={14} />
        {charging ? `Charging · ${kw.toFixed(1)} kW · ${Math.floor(soc)}%` : `Plugged in · ${Math.floor(soc)}%`}
      </span>
    </div>
  )
}

/* ---------- Power flow diagram ---------- */

function PowerFlow({ solar, house, ev, grid, battery, soc, evSoc }: {
  solar: number; house: number; ev: number; grid: number; battery: number; soc: number; evSoc: number
}) {
  // Hub layout in a 600 × 430 box: solar on top, battery below, home in the middle, grid left, EV right.
  const hub = { x: 300, y: 200 }
  const nodes = {
    solar: { x: 300, y: 48 },
    grid: { x: 75, y: 200 },
    ev: { x: 520, y: 200 },
    battery: { x: 300, y: 372 },
  }
  const width = (kw: number) => 2 + Math.min(6, kw * 0.8)
  const lines = [
    { id: 'solar', from: nodes.solar, to: hub, kw: solar, reverse: false, color: COLORS.solar },
    { id: 'grid', from: nodes.grid, to: hub, kw: Math.abs(grid), reverse: grid < 0, color: COLORS.grid },
    { id: 'ev', from: hub, to: nodes.ev, kw: ev, reverse: false, color: COLORS.ev },
    { id: 'battery', from: nodes.battery, to: hub, kw: Math.abs(battery), reverse: battery > 0, color: COLORS.battery },
  ]
  const pos = (x: number, y: number): CSSProperties => ({ left: `${(x / 600) * 100}%`, top: `${(y / 430) * 100}%` })
  return (
    <div className="flow">
      <svg viewBox="0 0 600 430" aria-hidden="true">
        {lines.map((l) => {
          const active = l.kw > 0.02
          const d = `M${l.from.x} ${l.from.y} L${l.to.x} ${l.to.y}`
          return (
            <g key={l.id}>
              <path d={d} className="flow-track" />
              {active && (
                <path
                  d={d}
                  className={`flow-dash ${l.reverse ? 'rev' : ''}`}
                  style={{ stroke: l.color, strokeWidth: width(l.kw), animationDuration: `${Math.max(0.5, 2.2 - l.kw * 0.2)}s` }}
                />
              )}
            </g>
          )
        })}
      </svg>
      {lines.map((l) => {
        // the vertical chips sit nearer the outer node so they clear the House label
        const t = l.id === 'battery' ? 0.38 : 0.5
        const mid = { x: l.from.x + (l.to.x - l.from.x) * t, y: l.from.y + (l.to.y - l.from.y) * t }
        const active = l.kw > 0.02
        return (
          <span key={l.id} className={`flow-chip ${active ? '' : 'idle'}`} style={pos(mid.x, mid.y)}>
            {active ? `${fmtKw(l.kw)} kW` : 'idle'}
            {l.id === 'grid' && active && <em>{l.reverse ? 'export ←' : 'import →'}</em>}
            {l.id === 'battery' && active && <em>{l.reverse ? 'charging ↓' : 'discharging ↑'}</em>}
          </span>
        )
      })}
      <FlowNode at={pos(nodes.solar.x, nodes.solar.y)} icon="solar" color={COLORS.solar} label="Solar" value={solar} />
      <FlowNode at={pos(nodes.grid.x, nodes.grid.y)} icon="pylon" color={COLORS.grid} label="Grid" value={Math.abs(grid)} />
      <FlowNode at={pos(nodes.battery.x, nodes.battery.y)} icon="battery" color={COLORS.battery} label={`Battery ${Math.round(soc * 100)}%`} value={Math.abs(battery)} />
      <div className={`flow-node car ${ev > 0.02 ? 'on' : ''}`} style={{ ...pos(nodes.ev.x, nodes.ev.y), '--c': COLORS.ev } as CSSProperties}>
        <span className="fn-car"><img src={CAR_PHOTO} alt="" /></span>
        <small>EV {Math.floor(evSoc)}%</small>
      </div>
      <FlowNode at={pos(hub.x, hub.y)} icon="home" color={COLORS.home} label="House" value={house} big />
    </div>
  )
}

function FlowNode({ at, icon, color, label, value, big }: { at: CSSProperties; icon: string; color: string; label: string; value: number; big?: boolean }) {
  return (
    <div className={`flow-node ${big ? 'big' : ''} ${value > 0.02 ? 'on' : ''}`} style={{ ...at, '--c': color } as CSSProperties}>
      <span className="fn-ring"><Icon name={icon} size={big ? 26 : 20} /></span>
      <small>{label}</small>
    </div>
  )
}

/* ---------- Today chart: solar vs consumption ---------- */

function DayChart({ hour, solarNow, homeNow }: { hour: number; solarNow: number; homeNow: number }) {
  const W = 720, H = 262, L = 38, R = 24, T = 26, B = 26
  const max = Math.ceil(Math.max(SOLAR_KWP * 0.9, homeNow + 0.5, 6) / 2) * 2
  const x = (h: number) => L + (h / 24) * (W - L - R)
  const y = (kw: number) => T + (1 - kw / max) * (H - T - B)
  const step = 0.25
  const sample = (f: (h: number) => number, from: number, to: number) => {
    const pts: [number, number][] = []
    for (let h = from; h < to; h += step) pts.push([h, f(h)])
    pts.push([to, f(to)])
    return pts
  }
  // history follows the typical profile, easing into the live reading over the last hour
  const homeFn = (h: number) => {
    const k = Math.min(1, Math.max(0, (h - (hour - 1)) / 1))
    return houseAt(h) + (homeNow - houseAt(hour)) * k * k
  }
  const solarPast = sample(solarAt, 0, hour)
  const solarFuture = sample(solarAt, hour, 24)
  const homePast = sample(homeFn, 0, hour)
  const line = (pts: [number, number][]) => pts.map(([h, v], i) => `${i ? 'L' : 'M'}${x(h).toFixed(1)} ${y(v).toFixed(1)}`).join('')
  const area = (pts: [number, number][]) => `${line(pts)}L${x(pts[pts.length - 1][0])} ${y(0)}L${x(pts[0][0])} ${y(0)}Z`

  const ref = useRef<HTMLDivElement>(null)
  const [hover, setHover] = useState<number | null>(null)
  const onMove = (e: PointerEvent) => {
    const box = ref.current?.getBoundingClientRect()
    if (!box) return
    const px = ((e.clientX - box.left) / box.width) * W
    const h = Math.max(0, Math.min(24, ((px - L) / (W - L - R)) * 24))
    setHover(Math.round(h * 4) / 4)
  }
  const hv = hover === null ? null : { h: hover, solar: solarAt(hover), home: hover <= hour ? homeFn(hover) : null }

  return (
    <div className="daychart" ref={ref} onPointerMove={onMove} onPointerLeave={() => setHover(null)}>
      <div className="dc-legend">
        <span><i style={{ background: COLORS.solar }} />Solar production</span>
        <span><i className="dash" style={{ borderColor: COLORS.solar }} />Solar forecast</span>
        <span><i style={{ background: COLORS.home }} />Home consumption</span>
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Solar production and home consumption today, now ${solarNow.toFixed(2)} kW produced and ${homeNow.toFixed(2)} kW used`}>
        {Array.from({ length: max / 2 + 1 }, (_, i) => i * 2).map((kw) => (
          <g key={kw}>
            <line x1={L} x2={W - R} y1={y(kw)} y2={y(kw)} className={kw === 0 ? 'dc-base' : 'dc-grid'} />
            <text x={L - 8} y={y(kw) + 4} className="dc-tick" textAnchor="end">{kw}</text>
          </g>
        ))}
        <text x={L - 8} y={T - 14} className="dc-tick" textAnchor="end">kW</text>
        {[0, 3, 6, 9, 12, 15, 18, 21, 24].map((h) => (
          <text key={h} x={x(h)} y={H - 6} className="dc-tick" textAnchor="middle">{fmtTime(h)}</text>
        ))}

        <path d={area(solarPast)} fill={COLORS.solar} opacity={0.22} />
        <path d={line(solarPast)} fill="none" stroke={COLORS.solar} strokeWidth={2} strokeLinejoin="round" />
        <path d={line(solarFuture)} fill="none" stroke={COLORS.solar} strokeWidth={2} strokeDasharray="4 5" opacity={0.75} />
        <path d={line(homePast)} fill="none" stroke={COLORS.home} strokeWidth={2} strokeLinejoin="round" />

        <line x1={x(hour)} x2={x(hour)} y1={T} y2={y(0)} className="dc-now" />
        <text x={x(hour)} y={T - 12} className="dc-now-label" textAnchor="middle">Now {fmtTime(hour)}</text>
        <circle cx={x(hour)} cy={y(solarAt(hour))} r={5} fill={COLORS.solar} className="dc-dot" />
        <circle cx={x(hour)} cy={y(homeNow)} r={5} fill={COLORS.home} className="dc-dot" />
        <text x={x(12.2)} y={y(solarAt(12.2)) - 10} className="dc-direct" textAnchor="middle">Solar</text>
        <text x={x(hour) + (hour > 20 ? -10 : 10)} y={y(homeNow) + 4} className="dc-direct" textAnchor={hour > 20 ? 'end' : 'start'}>Home {homeNow.toFixed(1)} kW</text>

        {hv && (
          <g className="dc-hover">
            <line x1={x(hv.h)} x2={x(hv.h)} y1={T} y2={y(0)} />
            <circle cx={x(hv.h)} cy={y(hv.solar)} r={4.5} fill={COLORS.solar} />
            {hv.home !== null && <circle cx={x(hv.h)} cy={y(hv.home)} r={4.5} fill={COLORS.home} />}
          </g>
        )}
      </svg>
      {hv && (
        <div className="dc-tip" style={{ left: `${(x(hv.h) / W) * 100}%` }}>
          <b>{fmtTime(hv.h)}{hv.h > hour ? ' · forecast' : ''}</b>
          <span><i style={{ background: COLORS.solar }} />Solar <em>{hv.solar.toFixed(2)} kW</em></span>
          {hv.home !== null && <span><i style={{ background: COLORS.home }} />Home <em>{hv.home.toFixed(2)} kW</em></span>}
        </div>
      )}
    </div>
  )
}

/* ---------- Solar array ---------- */

function SolarArray({ kw, tick }: { kw: number; tick: number }) {
  const per = (kw * 1000) / PANELS
  return (
    <div className="array" role="list" aria-label="Output per panel">
      {Array.from({ length: PANELS }, (_, i) => {
        // panels 17–18 sit partly in the chimney's shadow in the afternoon
        const shade = i === 17 || i === 18 ? 0.62 : 1
        const w = per * shade * (0.95 + 0.06 * Math.sin(i * 7.31)) * wobble(tick, i + 10, 0.02)
        const level = Math.min(1, w / PANEL_W)
        return (
          <div key={i} role="listitem" className={`panel-cell ${shade < 1 && kw > 0.05 ? 'shaded' : ''}`}
            style={{ '--lvl': level } as CSSProperties} title={`Panel ${i + 1}: ${Math.round(w)} W${shade < 1 && kw > 0.05 ? ' · partial shade' : ''}`}>
            <span>{Math.round(w)}</span>
          </div>
        )
      })}
    </div>
  )
}

/* ---------- Phasor diagram ---------- */

function Phasor({ phases }: { phases: { name: string; amps: number; net: number; color: string }[] }) {
  const c = 100, rMax = 78
  const pf = 0.96
  const lag = (Math.acos(pf) * 180) / Math.PI
  return (
    <svg className="phasor" viewBox="0 0 200 200" role="img" aria-label="Phasor diagram of the three phase currents">
      <circle cx={c} cy={c} r={rMax} className="ph-ring" />
      <circle cx={c} cy={c} r={rMax / 2} className="ph-ring" />
      {phases.map((p, i) => {
        const base = -90 + i * 120
        const rad = (d: number) => (d * Math.PI) / 180
        const vx = c + rMax * Math.cos(rad(base)), vy = c + rMax * Math.sin(rad(base))
        const len = Math.max(4, Math.min(1, p.amps / BREAKER_A) * rMax)
        const ang = rad(base + lag + (p.net < 0 ? 180 : 0))
        const ix = c + len * Math.cos(ang), iy = c + len * Math.sin(ang)
        const lx = c + (rMax + 13) * Math.cos(rad(base)), ly = c + (rMax + 13) * Math.sin(rad(base)) + 4
        return (
          <g key={p.name}>
            <line x1={c} y1={c} x2={vx} y2={vy} className="ph-volt" />
            <line x1={c} y1={c} x2={ix} y2={iy} stroke={p.color} strokeWidth={3} strokeLinecap="round" />
            <circle cx={ix} cy={iy} r={4} fill={p.color} stroke="#1a1f1e" strokeWidth={2} />
            <text x={lx} y={ly} textAnchor="middle" className="ph-label">{p.name}</text>
          </g>
        )
      })}
      <circle cx={c} cy={c} r={3} fill="#c3c2b7" />
    </svg>
  )
}
