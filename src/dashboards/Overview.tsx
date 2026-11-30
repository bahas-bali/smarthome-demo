import { Suspense, useEffect, useRef, useState } from 'react'
import './Overview.css'
import { lightKey, rooms, scenes, WATTS_PER_LAMP } from '../home/data'
import { Icon } from '../home/Icon'
import { useHome, useNow } from '../home/useHome'
import type { Home } from '../home/useHome'
import { CamerasView, EnergyView, initialPage, PAGES } from '../home/pages'
import type { PageId } from '../home/pages'

/** PLN household tariff (R-1, above 2,200 VA), rupiah per kWh. */
const TARIFF_IDR = 1444.7
const WINDOW_S = 120

type Kind = 'light' | 'ac' | 'other'
type Running = { key: string; room: string; label: string; icon: string; kind: Kind; watts: number; detail: string; action: string; off: () => void }
type LogEntry = { id: number; at: Date; room: string; text: string; on: boolean }

const fmtW = (w: number) => (w >= 1000 ? `${(w / 1000).toFixed(1)} kW` : `${Math.round(w)} W`)
const rupiah = (n: number) => `Rp ${(Math.round(n / 10) * 10).toLocaleString('id-ID')}`

const PARTS = [
  { key: 'climate', label: 'Air conditioning', color: '#60a5fa' },
  { key: 'ev', label: 'Car charging', color: '#34d399' },
  { key: 'outdoor', label: 'Pool & garden', color: '#2dd4bf' },
  { key: 'lighting', label: 'Lights', color: '#fbbf24' },
  { key: 'media', label: 'TV & speakers', color: '#c084fc' },
  { key: 'base', label: 'Fridge, wifi & standby', color: '#94a3b8' },
] as const

/** Everything that is switched on, biggest power users first. */
function runningDevices(home: Home): Running[] {
  const list: Running[] = []
  rooms.forEach((r) => {
    const st = home.states[r.name]
    r.lights.forEach((g) => {
      const l = home.lights[lightKey(r.name, g.id)]
      if (l.on) list.push({ key: `${r.name}:l:${g.id}`, room: r.name, label: g.label, icon: 'bulb', kind: 'light', watts: g.lamps.length * WATTS_PER_LAMP * (l.level / 100), detail: `${l.level}%`, action: 'Turn off', off: () => home.setLight(r.name, g.id, { on: false }) })
    })
    if (st.ac) list.push({ key: `${r.name}:ac`, room: r.name, label: 'Air conditioner', icon: 'snow', kind: 'ac', watts: st.mode === 'fan' ? 60 : 850, detail: `${st.target}°C`, action: 'Turn off', off: () => home.update(r.name, { ac: false }) })
    if (st.tv) list.push({ key: `${r.name}:tv`, room: r.name, label: 'Smart TV', icon: 'tv', kind: 'other', watts: 140, detail: 'Playing', action: 'Turn off', off: () => home.setTv(r.name, false) })
    r.extras?.forEach((x) => {
      if (x.id === 'lock' || !home.isOn(r.name, x.id)) return
      const isDoor = x.id.startsWith('door')
      const watts = r.name === 'Garage' && x.id === 'ev' ? home.evKw * 1000 : x.watts
      list.push({ key: `${r.name}:${x.id}`, room: r.name, label: x.label, icon: x.icon, kind: 'other', watts, detail: isDoor ? 'Open' : home.extraText(r.name, x, true), action: isDoor ? 'Close' : 'Turn off', off: () => home.toggleExtra(`${r.name}:${x.id}`) })
    })
  })
  return list.sort((a, b) => b.watts - a.watts)
}

/** A plain-language line for each change, wherever it was made. */
function useActivity(home: Home, now: Date) {
  const snap = { lights: home.lights, states: home.states, extras: home.extras }
  const [act, setAct] = useState({ prev: snap, log: [] as LogEntry[], seq: 0 })
  const p = act.prev
  if (p.lights !== snap.lights || p.states !== snap.states || p.extras !== snap.extras) {
    const out: LogEntry[] = []
    let seq = act.seq
    const add = (room: string, text: string, on: boolean) => out.push({ id: ++seq, at: now, room, text, on })
    rooms.forEach((r) => {
      r.lights.forEach((g) => {
        const k = lightKey(r.name, g.id)
        if (p.lights[k].on !== snap.lights[k].on) add(r.name, `${g.label} turned ${snap.lights[k].on ? 'on' : 'off'}`, snap.lights[k].on)
      })
      const a = p.states[r.name], b = snap.states[r.name]
      if (a.ac !== b.ac) add(r.name, `AC turned ${b.ac ? 'on' : 'off'}`, b.ac)
      if (a.tv !== b.tv) add(r.name, `TV turned ${b.tv ? 'on' : 'off'}`, b.tv)
      r.extras?.forEach((x) => {
        const k = `${r.name}:${x.id}`
        if (!!p.extras[k] !== !!snap.extras[k]) add(r.name, `${x.label}: ${(snap.extras[k] ? x.onText : x.offText)?.toLowerCase() ?? (snap.extras[k] ? 'on' : 'off')}`, !!snap.extras[k])
      })
    })
    setAct({ prev: snap, seq, log: out.length ? [...out.reverse(), ...act.log].slice(0, 30) : act.log })
  }
  return act.log
}

/** Power since the page opened (up to two minutes), stretched across the full width. */
function Chart({ samples }: { samples: number[] }) {
  const W = 400, H = 120
  const max = Math.max(4, Math.ceil(Math.max(...samples) / 1000 / 2) * 2)
  const n = Math.max(samples.length, 2)
  const pts = samples.map((w, i) => `${((i / (n - 1)) * W).toFixed(1)},${(H - (w / 1000 / max) * H).toFixed(1)}`)
  if (samples.length === 1) pts.unshift(`0,${pts[0].split(',')[1]}`)
  return (
    <div className="ov-chart-wrap">
      <svg className="ov-chart" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" role="img" aria-label="Power use over the last two minutes">
        <defs>
          <linearGradient id="ov-fill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#34d399" stopOpacity=".3" /><stop offset="1" stopColor="#34d399" stopOpacity="0" /></linearGradient>
        </defs>
        {[0.25, 0.5, 0.75].map((f) => <line key={f} x1="0" x2={W} y1={H * f} y2={H * f} className="ov-gridline" />)}
        <polygon points={`0,${H} ${pts.join(' ')} ${W},${H}`} fill="url(#ov-fill)" />
        <polyline points={pts.join(' ')} className="ov-line" />
      </svg>
      <div className="ov-axis"><span>{max} kW</span><span>0</span></div>
    </div>
  )
}

function HomeSection({ home, now }: { home: Home; now: Date }) {
  const running = runningDevices(home)
  const log = useActivity(home, now)
  const [filter, setFilter] = useState<'all' | Kind>('all')

  const energyRef = useRef(home.energy)
  useEffect(() => { energyRef.current = home.energy }, [home.energy])
  const [samples, setSamples] = useState<number[]>(() => [home.energy])
  useEffect(() => {
    const id = window.setInterval(() => setSamples((cur) => [...cur, energyRef.current].slice(-WINDOW_S)), 1000)
    return () => window.clearInterval(id)
  }, [])

  const kw = home.energy / 1000
  const perHour = kw * TARIFF_IDR
  const count = (k: Kind) => running.filter((r) => r.kind === k).length
  const shown = filter === 'all' ? running : running.filter((r) => r.kind === filter)
  const loads = home.loads as Record<string, number>
  const parts = [...PARTS].filter((p) => loads[p.key] > 0).sort((a, b) => loads[b.key] - loads[a.key])
  const top = Math.max(...parts.map((p) => loads[p.key]))
  const locked = home.isOn('Entryway', 'lock')

  return (
    <>
      {/* Row 1: the answer first, then four facts of equal size */}
      <section className="ov-row ov-row-hero">
        <div className="ov-card ov-hero">
          <p>Your home is using</p>
          <strong className="ov-kw">{kw.toFixed(2)}<span>kW</span></strong>
          <p className="ov-cost">About <b>{rupiah(perHour)} per hour</b>, or {rupiah(perHour * 24)} a day at this rate.</p>
        </div>
        <div className="ov-facts">
          <div className="ov-card ov-fact">
            <span className="ov-fact-icon light"><Icon name="bulb" size={18} /></span>
            <small>Lights on</small><strong>{home.lightsOnTotal}<em>of {home.lightGroupsTotal}</em></strong>
          </div>
          <div className="ov-card ov-fact">
            <span className="ov-fact-icon ac"><Icon name="snow" size={18} /></span>
            <small>AC running</small><strong>{home.climateOn}<em>{home.climateOn === 1 ? 'room' : 'rooms'}</em></strong>
          </div>
          <div className={`ov-card ov-fact ${home.secured ? '' : 'warn'}`}>
            <span className="ov-fact-icon safe"><Icon name="shield" size={18} /></span>
            <small>Doors</small><strong>{home.secured ? 'Locked' : !locked ? 'Unlocked' : 'Garage open'}</strong>
            {!home.secured && (
              <button onClick={() => (!locked ? home.toggleExtra('Entryway:lock') : home.setExtras((c) => ({ ...c, 'Garage:door': false, 'Garage:door2': false })))}>
                {!locked ? 'Lock now' : 'Close now'}
              </button>
            )}
          </div>
          <div className="ov-card ov-fact">
            <span className="ov-fact-icon ev"><Icon name="bolt" size={18} /></span>
            <small>Car battery</small><strong>{Math.floor(home.ev.soc)}<em>% {home.evCharging ? 'charging' : ''}</em></strong>
          </div>
        </div>
      </section>

      {/* Row 2: scenes, five equal buttons */}
      <section className="ov-scenes" aria-label="Scenes">
        {scenes.map((sc) => (
          <button key={sc.name} aria-pressed={home.activeScene === sc.name} onClick={() => home.applyScene(sc.name)}>
            <Icon name={sc.icon} size={18} />
            <span><strong>{sc.name}</strong><small>{sc.desc}</small></span>
          </button>
        ))}
      </section>

      {/* Row 3: three cards of the same height */}
      <section className="ov-row ov-row-three">
        <div className="ov-card">
          <header><h2>Power right now</h2><span className="ov-live">{fmtW(home.energy)}</span></header>
          <Chart samples={samples} />
        </div>
        <div className="ov-card">
          <header><h2>What uses the most</h2></header>
          <ul className="ov-bars">
            {parts.slice(0, 5).map((p) => (
              <li key={p.key}>
                <span className="ov-bar-label">{p.label}<b>{fmtW(loads[p.key])}</b></span>
                <span className="ov-bar"><i style={{ width: `${(loads[p.key] / top) * 100}%`, background: p.color }} /></span>
              </li>
            ))}
          </ul>
        </div>
        <div className="ov-card">
          <header><h2>Recent changes</h2></header>
          {log.length === 0 ? (
            <p className="ov-empty">Nothing has changed yet. Anything switched from any dashboard shows up here.</p>
          ) : (
            <ol className="ov-log" aria-live="polite">
              {log.slice(0, 6).map((e) => (
                <li key={e.id} className={e.on ? 'on' : ''}>
                  <time>{e.at.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}</time>
                  <span><strong>{e.room}</strong> {e.text}</span>
                </li>
              ))}
            </ol>
          )}
        </div>
      </section>

      {/* Row 4: everything that is on, as a tidy grid of equal rows */}
      <section className="ov-card ov-running" aria-labelledby="ov-running-h">
        <header>
          <h2 id="ov-running-h">Switched on right now</h2>
          <div className="ov-tabs" role="tablist" aria-label="Filter">
            {([['all', 'All', running.length], ['light', 'Lights', count('light')], ['ac', 'AC', count('ac')], ['other', 'Other', count('other')]] as const).map(([id, label, n]) => (
              <button key={id} role="tab" aria-selected={filter === id} onClick={() => setFilter(id)}>{label}<span>{n}</span></button>
            ))}
          </div>
          <button className="ov-alloff" disabled={!running.length} onClick={() => home.applyScene('Away')}><Icon name="power" size={15} />Turn everything off</button>
        </header>
        {shown.length === 0 ? (
          <p className="ov-empty">Nothing in this group is switched on.</p>
        ) : (
          <ul className="ov-list">
            {shown.map((r) => (
              <li key={r.key} className={`kind-${r.kind}`}>
                <span className="ov-icon"><Icon name={r.icon} size={17} /></span>
                <span className="ov-what"><strong>{r.label}</strong><small>{r.room} · {r.detail}{r.watts > 0 ? ` · ${fmtW(r.watts)}` : ''}</small></span>
                <button onClick={r.off}>{r.action}</button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  )
}

export default function Overview({ onExit }: { onExit: () => void }) {
  const home = useHome()
  const now = useNow(1000)
  const [page, setPage] = useState<PageId>(initialPage)

  return (
    <div className="ov">
      <div className="ov-wrap">
        <header className="ov-topbar">
          <button className="ov-back" onClick={onExit}><Icon name="rooms" size={16} />Layouts</button>
          <nav className="ov-pages" aria-label="Sections">
            {PAGES.map((p) => (
              <button key={p.id} aria-current={page === p.id ? 'page' : undefined} onClick={() => setPage(p.id)}>
                <Icon name={p.icon} size={17} />{p.id === 'home' ? 'Overview' : p.label}
              </button>
            ))}
          </nav>
          <time className="ov-clock">{now.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}</time>
        </header>

        {page === 'home' && <HomeSection home={home} now={now} />}
        <Suspense fallback={<p className="ov-empty ov-loading">Loading…</p>}>
          {page === 'energy' && <EnergyView theme="dark" />}
          {page === 'cameras' && <CamerasView theme="dark" />}
        </Suspense>
      </div>
    </div>
  )
}
