import { Suspense, useState } from 'react'
import './Wall.css'
import { floors, rooms, scenes } from '../home/data'
import { Icon } from '../home/Icon'
import { greetingFor, useHome, useNow } from '../home/useHome'
import { CamerasView, EnergyView, initialPage, PAGES } from '../home/pages'
import type { PageId } from '../home/pages'

/** The background follows the real sky outside. */
const skyFor = (h: number) => (h >= 5 && h < 10 ? 'morning' : h >= 10 && h < 16 ? 'day' : h >= 16 && h < 19 ? 'evening' : 'night')

export default function Wall({ onExit }: { onExit: () => void }) {
  const home = useHome()
  const now = useNow(1000)
  const [floor, setFloor] = useState(0)
  const [page, setPage] = useState<PageId>(initialPage)
  const h = now.getHours()
  const sky = skyFor(h)
  const dark = sky === 'night' || sky === 'evening'
  const hh = String(h).padStart(2, '0')
  const mm = String(now.getMinutes()).padStart(2, '0')
  const date = now.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })
  const locked = home.isOn('Entryway', 'lock')
  const garage = home.isOn('Garage', 'door')
  const anyLight = home.lightsOnTotal > 0
  const floorRooms = rooms.filter((r) => r.floor === floor)

  return (
    <div className={`wl sky-${sky}`}>
      <div className={`wl-wrap ${page === 'home' ? '' : 'wl-sub'}`}>
        <section className="wl-left">
          <div className="wl-head">
            <button className="wl-back" onClick={onExit}><Icon name="rooms" size={16} />Layouts</button>
            <nav className="wl-pages" aria-label="Sections">
              {PAGES.map((p) => (
                <button key={p.id} aria-current={page === p.id ? 'page' : undefined} onClick={() => setPage(p.id)}>
                  <Icon name={p.icon} size={16} />{p.label}
                </button>
              ))}
            </nav>
            <p className="wl-weather"><Icon name={dark ? 'moon' : 'sun'} size={18} />27° Jakarta · {dark ? 'Clear sky' : 'Partly cloudy'}</p>
          </div>

          {page !== 'home' ? (
            <Suspense fallback={<p className="wl-loading">Loading…</p>}>
              {page === 'energy' && <EnergyView theme="glass" />}
              {page === 'cameras' && <CamerasView theme="glass" />}
            </Suspense>
          ) : (<>
          <div className="wl-now">
            <p className="wl-greet">{greetingFor(h)}, Jonathan</p>
            <time className="wl-clock" dateTime={`${hh}:${mm}`}>
              <span>{hh}</span><i aria-hidden="true">:</i><span>{mm}</span>
            </time>
            <p className="wl-date">{date}</p>
          </div>

          <div className="wl-panel">
            <div className="wl-panel-head">
              <h2>Rooms</h2>
              <div className="wl-floors" role="tablist" aria-label="Floor">
                {floors.map((f, i) => (
                  <button key={f.code} role="tab" aria-selected={floor === i} onClick={() => setFloor(i)}>{f.label}</button>
                ))}
              </div>
            </div>
            <div className="wl-roomgrid">
              {floorRooms.map((r) => {
                const on = home.roomLightsOn(r).length
                return (
                  <button key={r.name} className={`wl-room ${on ? 'on' : ''}`} aria-pressed={on > 0} onClick={() => home.setRoomLights(r.name, on === 0)}>
                    <span className="wl-room-icon"><Icon name="bulb" size={18} /></span>
                    <strong>{r.name}</strong>
                    <small>{on ? `${on} of ${r.lights.length} lights on` : 'Lights off'}</small>
                  </button>
                )
              })}
            </div>
          </div>
          </>)}
        </section>

        {page === 'home' && <section className="wl-right">
          <div className="wl-scenes" aria-label="Scenes">
            {scenes.map((sc, i) => {
              const active = home.activeScene === sc.name
              return (
                <button key={sc.name} className={`wl-scene s${i}`} aria-pressed={active} onClick={() => setFloor(rooms.find((r) => r.name === home.applyScene(sc.name))!.floor)}>
                  <span className="wl-scene-icon"><Icon name={sc.icon} size={22} /></span>
                  <span className="wl-scene-text">
                    <strong>{sc.name}</strong>
                    <small>{active ? 'Running now' : sc.desc}</small>
                  </span>
                </button>
              )
            })}
          </div>

          <div className="wl-quick">
            <button className={locked ? 'ok' : 'warn'} onClick={() => home.toggleExtra('Entryway:lock')}>
              <Icon name="lock" size={20} />
              <span><strong>Front door</strong><small>{locked ? 'Locked' : 'Unlocked'}</small></span>
            </button>
            <button className={garage ? 'warn' : 'ok'} onClick={() => home.toggleExtra('Garage:door')}>
              <Icon name="garage" size={20} />
              <span><strong>Garage</strong><small>{garage ? 'Open' : 'Closed'}</small></span>
            </button>
            <button disabled={!anyLight} onClick={() => rooms.forEach((r) => home.setRoomLights(r.name, false))}>
              <Icon name="bulb" size={20} />
              <span><strong>All lights off</strong><small>{anyLight ? `${home.lightsOnTotal} on now` : 'All off'}</small></span>
            </button>
          </div>
        </section>}
      </div>
    </div>
  )
}
