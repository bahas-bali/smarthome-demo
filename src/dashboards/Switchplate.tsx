import { Suspense, useState } from 'react'
import type { CSSProperties } from 'react'
import './Switchplate.css'
import { floors, rooms, scenes } from '../home/data'
import type { Mode, Room } from '../home/data'
import { Icon } from '../home/Icon'
import { useHome, useNow } from '../home/useHome'
import type { Home } from '../home/useHome'
import { CamerasView, EnergyView, initialPage, PAGES } from '../home/pages'
import type { PageId } from '../home/pages'

const METER_MAX_KW = 12
const CX = 120, CY = 134
const meterPt = (kw: number, r: number) => {
  const a = ((-60 + (kw / METER_MAX_KW) * 120) * Math.PI) / 180
  return { x: CX + Math.sin(a) * r, y: CY - Math.cos(a) * r }
}

/** Analogue panel meter: the needle swings across 120° for 0–12 kW. */
function Meter({ kw }: { kw: number }) {
  const angle = -60 + (Math.min(kw, METER_MAX_KW) / METER_MAX_KW) * 120
  const ticks = Array.from({ length: 25 }, (_, i) => i / 2)
  const red0 = meterPt(10, 98), red1 = meterPt(12, 98)
  return (
    <figure className="sp-meter" aria-label={`Using ${kw.toFixed(2)} kilowatts`}>
      <svg viewBox="0 0 240 150" aria-hidden="true">
        {/* The top 2 kW is marked red: the main breaker is close to its limit there. */}
        <path d={`M${red0.x} ${red0.y}A98 98 0 0 1 ${red1.x} ${red1.y}`} className="sp-meter-red" />
        {ticks.map((v) => {
          const major = v % 2 === 0
          const p1 = meterPt(v, major ? 86 : 90), p2 = meterPt(v, 98)
          const lp = meterPt(v, 72)
          return (
            <g key={v}>
              <line x1={p1.x} y1={p1.y} x2={p2.x} y2={p2.y} className={major ? 'major' : ''} />
              {major && <text x={lp.x} y={lp.y + 4} textAnchor="middle">{v}</text>}
            </g>
          )
        })}
        <g className="sp-needle" style={{ transform: `rotate(${angle}deg)` }}>
          <line x1={CX} y1={CY} x2={CX} y2={CY - 100} />
        </g>
        <circle cx={CX} cy={CY} r="8" className="sp-meter-hub" />
      </svg>
      <figcaption><strong>{kw.toFixed(2)}</strong><span>kW in use</span></figcaption>
    </figure>
  )
}

/** One row per switch: indicator, name, state, and a pill toggle. The whole row is the button. */
function SwitchRow({ on, label, state, icon, onChange, safe = false }: { on: boolean; label: string; state: string; icon: string; onChange: () => void; safe?: boolean }) {
  return (
    <button className={`sp-row ${on ? 'on' : ''} ${safe ? 'safe' : ''}`} role="switch" aria-checked={on} onClick={onChange}>
      <span className="sp-row-icon"><Icon name={icon} size={17} /></span>
      <span className="sp-row-text"><strong>{label}</strong><small>{state}</small></span>
      <span className="sp-pill"><i /></span>
    </button>
  )
}

function Card({ room, home }: { room: Room; home: Home }) {
  const st = home.states[room.name]
  const lit = room.lights.filter((g) => home.getLight(room.name, g.id).on)
  const level = lit.length ? Math.round(lit.reduce((n, g) => n + home.getLight(room.name, g.id).level, 0) / lit.length) : 0
  const watts = home.roomWatts(room)
  const running = home.devicesOn(room)
  const hasDevices = !!(room.ac || room.shade || room.tv || room.extras?.length)

  return (
    <article className="sp-card">
      <header className="sp-card-head">
        <div>
          <h3>{room.name}</h3>
          <small>{room.temp}°C · {watts >= 1000 ? `${(watts / 1000).toFixed(1)} kW` : `${Math.round(watts)} W`}</small>
        </div>
        <button
          className={`sp-master ${running ? 'on' : ''}`}
          aria-label={running ? `Turn everything in ${room.name} off` : `Turn ${room.name} lights on`}
          onClick={() => (running ? home.roomOff(room.name) : home.setRoomLights(room.name, true))}
        >
          <Icon name="power" size={18} />
        </button>
      </header>

      <div className="sp-block">
        <h4>Lights</h4>
        <div className="sp-rows">
          {room.lights.map((g) => {
            const l = home.getLight(room.name, g.id)
            return <SwitchRow key={g.id} on={l.on} label={g.label} state={l.on ? `${l.level}%` : 'Off'} icon="bulb" onChange={() => home.setLight(room.name, g.id, { on: !l.on })} />
          })}
        </div>
        <label className={`sp-fader ${lit.length ? '' : 'idle'}`}>
          <span>Dimmer</span>
          <input
            type="range" min={1} max={100} value={level || 1} disabled={!lit.length} aria-label={`${room.name} brightness`}
            style={{ '--v': `${lit.length ? level : 0}%` } as CSSProperties}
            onChange={(e) => lit.forEach((g) => home.setLight(room.name, g.id, { level: Number(e.target.value) }))}
          />
          <output>{lit.length ? `${level}%` : 'Off'}</output>
        </label>
      </div>

      {hasDevices && (
        <div className="sp-block">
          <h4>Climate &amp; devices</h4>
          {room.ac && (
            <div className={`sp-ac ${st.ac ? 'on' : ''}`}>
              <SwitchRow on={st.ac} label="Air conditioner" state={st.ac ? `${st.mode[0].toUpperCase()}${st.mode.slice(1)} · ${st.target}°C` : 'Off'} icon="snow" onChange={() => home.update(room.name, { ac: !st.ac })} />
              <div className="sp-ac-controls">
                <div className="sp-stepper">
                  <button aria-label="Cooler" onClick={() => home.update(room.name, { target: Math.max(16, st.target - 1), ac: true })}>−</button>
                  <output>{st.target}°</output>
                  <button aria-label="Warmer" onClick={() => home.update(room.name, { target: Math.min(30, st.target + 1), ac: true })}>+</button>
                </div>
                <div className="sp-modes" role="radiogroup" aria-label="AC mode">
                  {(['cool', 'auto', 'dry', 'fan'] as Mode[]).map((m) => (
                    <button key={m} role="radio" aria-checked={st.ac && st.mode === m} onClick={() => home.update(room.name, { mode: m, ac: true })}>{m}</button>
                  ))}
                </div>
              </div>
            </div>
          )}
          {room.shade && (
            <label className="sp-fader">
              <span>{room.curtains ? 'Curtains' : 'Blinds'}</span>
              <input type="range" min={0} max={100} value={st.shade} aria-label={`${room.name} shade position`} style={{ '--v': `${st.shade}%` } as CSSProperties} onChange={(e) => home.update(room.name, { shade: Number(e.target.value) })} />
              <output>{st.shade === 0 ? 'Shut' : `${st.shade}%`}</output>
            </label>
          )}
          {(room.tv || !!room.extras?.length) && (
            <div className="sp-rows">
              {room.tv && <SwitchRow on={st.tv} label="Smart TV" state={st.tv ? 'Playing' : 'Standby'} icon="tv" onChange={() => home.setTv(room.name, !st.tv)} />}
              {room.extras?.map((x) => {
                const on = home.isOn(room.name, x.id)
                return <SwitchRow key={x.id} on={on} label={x.label} state={home.extraText(room.name, x, on)} icon={x.icon} safe={x.id === 'lock'} onChange={() => home.toggleExtra(`${room.name}:${x.id}`)} />
              })}
            </div>
          )}
        </div>
      )}
    </article>
  )
}

export default function Switchplate({ onExit }: { onExit: () => void }) {
  const home = useHome()
  const now = useNow()
  const [floor, setFloor] = useState(0)
  const [page, setPage] = useState<PageId>(initialPage)
  const time = now.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })
  const date = now.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })

  return (
    <div className="sp">
      <div className="sp-wrap">
        <header className="sp-top">
          <div className="sp-clock">
            <button className="sp-back" onClick={onExit}><Icon name="rooms" size={15} />Layouts</button>
            <strong>{time}</strong>
            <span>{date}</span>
          </div>
          <nav className="sp-pages" aria-label="Sections">
            {PAGES.map((p) => (
              <button key={p.id} aria-current={page === p.id ? 'page' : undefined} onClick={() => setPage(p.id)}>
                <Icon name={p.icon} size={17} />{p.label}
              </button>
            ))}
          </nav>
          <Meter kw={home.energy / 1000} />
        </header>

        {page === 'home' && (<>

        <section className="sp-scenes" aria-label="Scenes">
          {scenes.map((sc) => (
            <button key={sc.name} className="sp-key" aria-pressed={home.activeScene === sc.name} onClick={() => setFloor(rooms.find((r) => r.name === home.applyScene(sc.name))!.floor)}>
              <span className="sp-key-top"><Icon name={sc.icon} size={18} /><i className="sp-led" /></span>
              <strong>{sc.name}</strong>
              <small>{sc.desc}</small>
            </button>
          ))}
          <div className={`sp-lockstate ${home.secured ? 'ok' : ''}`}>
            <span className="sp-key-top"><Icon name="shield" size={18} /><i className="sp-led" /></span>
            <strong>{home.secured ? 'Locked' : 'Not locked'}</strong>
            <small>{home.secured ? 'Front door and garage' : home.garageOpen ? 'Garage is open' : 'Front door is unlocked'}</small>
          </div>
        </section>

        <div className="sp-floorbar">
          <div className="sp-slide" role="radiogroup" aria-label="Floor" style={{ '--i': floor } as CSSProperties}>
            <i className="sp-slide-thumb" />
            {floors.map((f, i) => (
              <button key={f.code} role="radio" aria-checked={floor === i} onClick={() => setFloor(i)}>{f.label}</button>
            ))}
          </div>
          <span>{rooms.filter((r) => r.floor === floor).length} rooms</span>
        </div>

        <main className="sp-cards">
          {rooms.filter((r) => r.floor === floor).map((r) => <Card key={r.name} room={r} home={home} />)}
        </main>
        </>)}

        <Suspense fallback={<p className="sp-loading">Loading…</p>}>
          {page === 'energy' && <EnergyView theme="warm" />}
          {page === 'cameras' && <CamerasView theme="warm" />}
        </Suspense>
      </div>
    </div>
  )
}
