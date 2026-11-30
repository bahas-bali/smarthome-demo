import { Suspense, useEffect, useRef, useState } from 'react'
import type { CSSProperties } from 'react'
import './Tiles.css'
import { floors, kelvin, rooms, scenes } from '../home/data'
import type { Mode, Room } from '../home/data'
import { Icon } from '../home/Icon'
import { greetingFor, useHome, useNow } from '../home/useHome'
import type { Home } from '../home/useHome'
import { CamerasView, EnergyView, initialPage, PAGES } from '../home/pages'
import type { PageId } from '../home/pages'

type Tone = 'light' | 'cool' | 'media' | 'safe'
type Detail = { room: string; kind: 'light'; id: string } | { room: string; kind: 'ac' } | { room: string; kind: 'shade' }

type TileProps = {
  icon: string; name: string; status: string; on: boolean; tone: Tone
  onToggle: () => void; onAdjust?: () => void; level?: number
}

function Tile({ icon, name, status, on, tone, onToggle, onAdjust, level }: TileProps) {
  return (
    <div className={`tl-tile tone-${tone} ${on ? 'on' : ''}`}>
      <button className="tl-tile-main" role="switch" aria-checked={on} onClick={onToggle}>
        <span className="tl-tile-icon"><Icon name={icon} size={19} /></span>
        <span className="tl-tile-text"><strong>{name}</strong><small>{status}</small></span>
        {level !== undefined && on && <span className="tl-tile-level" style={{ '--lv': `${level}%` } as CSSProperties} />}
      </button>
      {onAdjust && (
        <button className="tl-tile-more" onClick={onAdjust} aria-label={`Adjust ${name}`}>
          <svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true"><path d="M4 8h10M18 8h2M4 16h2M10 16h10" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /><circle cx="16" cy="8" r="2" fill="none" stroke="currentColor" strokeWidth="1.8" /><circle cx="8" cy="16" r="2" fill="none" stroke="currentColor" strokeWidth="1.8" /></svg>
        </button>
      )}
    </div>
  )
}

function RoomCard({ room, home, adjust }: { room: Room; home: Home; adjust: (d: Detail) => void }) {
  const st = home.states[room.name]
  const running = home.devicesOn(room)
  return (
    <section className="tl-room" aria-labelledby={`tl-${room.name}`}>
      <header>
        <div>
          <h2 id={`tl-${room.name}`}>{room.name}</h2>
          <small>{room.temp}°C · {running ? `${running} on` : 'Everything off'}</small>
        </div>
        <button className="tl-alloff" disabled={!running} onClick={() => home.roomOff(room.name)}>
          <Icon name="power" size={15} />All off
        </button>
      </header>
      <div className="tl-grid">
        {room.lights.map((g) => {
          const l = home.getLight(room.name, g.id)
          return (
            <Tile
              key={g.id} icon="bulb" name={g.label} tone="light" on={l.on} level={l.level}
              status={l.on ? `${l.level}%` : 'Off'}
              onToggle={() => home.setLight(room.name, g.id, { on: !l.on })}
              onAdjust={() => adjust({ room: room.name, kind: 'light', id: g.id })}
            />
          )
        })}
        {room.ac && (
          <Tile
            icon="snow" name="AC" tone="cool" on={st.ac}
            status={st.ac ? `${st.target}°C · ${st.mode}` : 'Off'}
            onToggle={() => home.update(room.name, { ac: !st.ac })}
            onAdjust={() => adjust({ room: room.name, kind: 'ac' })}
          />
        )}
        {room.shade && (
          <Tile
            icon="blinds" name={room.curtains ? 'Curtains' : 'Blinds'} tone="cool" on={st.shade > 0}
            status={st.shade === 0 ? 'Closed' : st.shade === 100 ? 'Open' : `${st.shade}% open`}
            onToggle={() => home.update(room.name, { shade: st.shade > 0 ? 0 : 100 })}
            onAdjust={() => adjust({ room: room.name, kind: 'shade' })}
          />
        )}
        {room.tv && <Tile icon="tv" name="TV" tone="media" on={st.tv} status={st.tv ? 'Playing' : 'Off'} onToggle={() => home.setTv(room.name, !st.tv)} />}
        {room.extras?.map((x) => {
          const on = home.isOn(room.name, x.id)
          const tone: Tone = x.id === 'lock' || x.id.startsWith('door') ? 'safe' : x.id === 'audio' ? 'media' : 'cool'
          return <Tile key={x.id} icon={x.icon} name={x.label} tone={tone} on={on} status={home.extraText(room.name, x, on)} onToggle={() => home.toggleExtra(`${room.name}:${x.id}`)} />
        })}
      </div>
    </section>
  )
}

function Sheet({ detail, home, onClose }: { detail: Detail; home: Home; onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null)
  const closeRef = useRef(onClose)
  useEffect(() => { closeRef.current = onClose })
  // Focus the sheet once when it opens (not on every re-render, or a dragged slider would lose focus).
  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null
    ref.current?.focus()
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') closeRef.current() }
    window.addEventListener('keydown', onKey)
    return () => { window.removeEventListener('keydown', onKey); opener?.focus() }
  }, [])
  const room = rooms.find((r) => r.name === detail.room)!
  const st = home.states[room.name]

  let title = ''
  let body = null
  if (detail.kind === 'light') {
    const g = room.lights.find((x) => x.id === detail.id)!
    const l = home.getLight(room.name, g.id)
    title = g.label
    body = (
      <>
        <div className="tl-big">{l.on ? `${l.level}%` : 'Off'}</div>
        <input
          className="tl-range light" type="range" min={0} max={100} value={l.on ? l.level : 0} aria-label="Brightness"
          style={{ '--v': `${l.on ? l.level : 0}%` } as CSSProperties}
          onChange={(e) => { const v = Number(e.target.value); home.setLight(room.name, g.id, { level: Math.max(v, 1), on: v > 0 }) }}
        />
        <div className="tl-presets">
          {[25, 50, 75, 100].map((v) => (
            <button key={v} aria-pressed={l.on && l.level === v} onClick={() => home.setLight(room.name, g.id, { level: v, on: true })}>{v}%</button>
          ))}
        </div>
        <label className="tl-field">
          <span>Light colour <b>{kelvin(st.warmth)} K</b></span>
          <input className="tl-range kelvin" type="range" min={0} max={100} value={st.warmth} aria-label="Light colour" onChange={(e) => home.update(room.name, { warmth: Number(e.target.value) })} />
          <span className="tl-scale"><small>Warm</small><small>Daylight</small></span>
        </label>
      </>
    )
  } else if (detail.kind === 'ac') {
    title = 'Air conditioner'
    body = (
      <>
        <div className="tl-temp">
          <button aria-label="Cooler" onClick={() => home.update(room.name, { target: Math.max(16, st.target - 1), ac: true })}><Icon name="minus" size={22} /></button>
          <div className="tl-big">{st.target}°<small>{st.ac ? `Room is ${room.temp}°C` : 'AC is off'}</small></div>
          <button aria-label="Warmer" onClick={() => home.update(room.name, { target: Math.min(30, st.target + 1), ac: true })}><Icon name="plus" size={22} /></button>
        </div>
        <div className="tl-presets modes">
          {(['cool', 'auto', 'dry', 'fan'] as Mode[]).map((m) => (
            <button key={m} aria-pressed={st.ac && st.mode === m} onClick={() => home.update(room.name, { mode: m, ac: true })}>
              <Icon name={m === 'cool' ? 'snow' : m === 'dry' ? 'drop' : m === 'fan' ? 'fan' : 'sun'} size={16} />{m[0].toUpperCase() + m.slice(1)}
            </button>
          ))}
        </div>
        <button className="tl-wide" onClick={() => home.update(room.name, { ac: !st.ac })}>{st.ac ? 'Turn AC off' : 'Turn AC on'}</button>
      </>
    )
  } else {
    title = room.curtains ? 'Curtains' : 'Blinds'
    body = (
      <>
        <div className="tl-big">{st.shade === 0 ? 'Closed' : `${st.shade}%`}</div>
        <input className="tl-range cool" type="range" min={0} max={100} value={st.shade} aria-label="How far open" style={{ '--v': `${st.shade}%` } as CSSProperties} onChange={(e) => home.update(room.name, { shade: Number(e.target.value) })} />
        <div className="tl-presets">
          {[0, 50, 100].map((v) => <button key={v} aria-pressed={st.shade === v} onClick={() => home.update(room.name, { shade: v })}>{v === 0 ? 'Close' : v === 100 ? 'Open' : 'Half'}</button>)}
        </div>
      </>
    )
  }

  return (
    <div className="tl-overlay" onClick={onClose}>
      <div className="tl-sheet" role="dialog" aria-modal="true" aria-label={`${room.name} ${title}`} tabIndex={-1} ref={ref} onClick={(e) => e.stopPropagation()}>
        <header>
          <div><small>{room.name}</small><h3>{title}</h3></div>
          <button className="tl-close" onClick={onClose}>Done</button>
        </header>
        {body}
      </div>
    </div>
  )
}

export default function Tiles({ onExit }: { onExit: () => void }) {
  const home = useHome()
  const now = useNow()
  const [page, setPage] = useState<PageId>(initialPage)
  const [floor, setFloor] = useState(0)
  const [detail, setDetail] = useState<Detail | null>(null)
  const date = now.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })
  const floorRooms = rooms.filter((r) => r.floor === floor)

  return (
    <div className="tl">
      <div className="tl-wrap">
        <header className="tl-bar">
          <button className="tl-back" onClick={onExit}><Icon name="rooms" size={16} />Layouts</button>
          <nav className="tl-pages" aria-label="Sections">
            {PAGES.map((p) => (
              <button key={p.id} aria-current={page === p.id ? 'page' : undefined} onClick={() => setPage(p.id)}>
                <Icon name={p.icon} size={17} />{p.label}
              </button>
            ))}
          </nav>
          <ul className="tl-status" aria-label="House status">
            <li><Icon name="bulb" size={15} />{home.lightsOnTotal} on</li>
            <li><Icon name="energy" size={15} />{(home.energy / 1000).toFixed(1)} kW</li>
            <li className={home.secured ? 'safe' : 'warn'}><Icon name="shield" size={15} />{home.secured ? 'Locked' : 'Open'}</li>
          </ul>
        </header>

        {page === 'home' && (
          <>
            <section className="tl-intro">
              <div>
                <h1>{greetingFor(now.getHours())}, Jonathan</h1>
                <p>{date}</p>
              </div>
            </section>

            <section className="tl-scenes" aria-label="Scenes">
              {scenes.map((sc) => (
                <button key={sc.name} aria-pressed={home.activeScene === sc.name} onClick={() => setFloor(rooms.find((r) => r.name === home.applyScene(sc.name))!.floor)}>
                  <span><Icon name={sc.icon} size={18} /></span>
                  <strong>{sc.name}</strong>
                </button>
              ))}
            </section>

            <div className="tl-toolbar">
              <div className="tl-floors" role="tablist" aria-label="Floors">
                {floors.map((f, i) => (
                  <button key={f.code} role="tab" aria-selected={floor === i} onClick={() => setFloor(i)}>{f.label}</button>
                ))}
              </div>
              <span>{floorRooms.length} rooms · {floorRooms.reduce((n, r) => n + home.devicesOn(r), 0)} devices on</span>
            </div>

            <main className="tl-rooms">
              {floorRooms.map((r) => <RoomCard key={r.name} room={r} home={home} adjust={setDetail} />)}
            </main>
          </>
        )}

        <Suspense fallback={<p className="tl-loading">Loading…</p>}>
          {page === 'energy' && <EnergyView theme="light" />}
          {page === 'cameras' && <CamerasView theme="light" />}
        </Suspense>
      </div>
      {detail && <Sheet detail={detail} home={home} onClose={() => setDetail(null)} />}
    </div>
  )
}
