import { Suspense, useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import './Assistant.css'
import { rooms } from '../home/data'
import { Icon } from '../home/Icon'
import { greetingFor, useHome, useNow } from '../home/useHome'
import type { Home } from '../home/useHome'
import { CamerasView, EnergyView, initialPage, PAGES } from '../home/pages'
import type { PageId } from '../home/pages'
import { respond, rupiah, STARTERS, TARIFF_IDR } from '../home/commands'
import type { Reply } from '../home/commands'

type Msg = { id: number; from: 'me' | 'bot' } & Partial<Reply> & { text: string }

/** A live mini card for a room: it always shows the current state, and its chips switch things directly. */
function RoomChip({ name, home }: { name: string; home: Home }) {
  const r = rooms.find((x) => x.name === name)
  if (!r) return null
  const st = home.states[r.name]
  return (
    <div className="as-room">
      <div className="as-room-head">
        <strong>{r.name}</strong>
        <small>{r.temp}°C · {home.devicesOn(r) ? `${home.devicesOn(r)} on` : 'all off'}</small>
      </div>
      <div className="as-room-chips">
        {r.lights.map((g) => {
          const l = home.getLight(r.name, g.id)
          return (
            <button key={g.id} className={l.on ? 'on light' : ''} aria-pressed={l.on} onClick={() => home.setLight(r.name, g.id, { on: !l.on })}>
              <Icon name="bulb" size={14} />{g.label}{l.on && <em>{l.level}%</em>}
            </button>
          )
        })}
        {r.ac && (
          <button className={st.ac ? 'on cool' : ''} aria-pressed={st.ac} onClick={() => home.update(r.name, { ac: !st.ac })}>
            <Icon name="snow" size={14} />AC{st.ac && <em>{st.target}°</em>}
          </button>
        )}
        {r.shade && (
          <button className={st.shade > 0 ? 'on cool' : ''} aria-pressed={st.shade > 0} onClick={() => home.update(r.name, { shade: st.shade > 0 ? 0 : 100 })}>
            <Icon name="blinds" size={14} />{r.curtains ? 'Curtains' : 'Blinds'}<em>{st.shade > 0 ? `${st.shade}%` : 'shut'}</em>
          </button>
        )}
        {r.tv && (
          <button className={st.tv ? 'on media' : ''} aria-pressed={st.tv} onClick={() => home.setTv(r.name, !st.tv)}><Icon name="tv" size={14} />TV</button>
        )}
        {r.extras?.map((x) => {
          const on = home.isOn(r.name, x.id)
          return (
            <button key={x.id} className={on ? (x.id === 'lock' ? 'on safe' : 'on media') : ''} aria-pressed={on} onClick={() => home.toggleExtra(`${r.name}:${x.id}`)}>
              <Icon name={x.icon} size={14} />{x.label}<em>{home.extraText(r.name, x, on)}</em>
            </button>
          )
        })}
      </div>
    </div>
  )
}

function Chat({ home }: { home: Home }) {
  const now = useNow()
  const seq = useRef(1)
  const [draft, setDraft] = useState('')
  const [thinking, setThinking] = useState(false)
  const [msgs, setMsgs] = useState<Msg[]>(() => [{
    id: 0, from: 'bot',
    text: `${greetingFor(new Date().getHours())}, Jonathan. ${home.lightsOnTotal} lights are on, the house is using ${(home.energy / 1000).toFixed(1)} kW and ${home.secured ? 'the doors are locked' : 'a door is open'}. What would you like to do?`,
    chips: STARTERS,
  }])
  const endRef = useRef<HTMLDivElement>(null)
  const homeRef = useRef(home)
  useEffect(() => { homeRef.current = home })
  useEffect(() => { endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }) }, [msgs, thinking])

  const send = (text: string) => {
    const clean = text.trim()
    if (!clean || thinking) return
    setMsgs((m) => [...m, { id: seq.current++, from: 'me', text: clean }])
    setDraft('')
    setThinking(true)
    // A short pause so the reply reads as an answer, not an instant echo.
    window.setTimeout(() => {
      const reply = respond(clean, homeRef.current)
      setMsgs((m) => [...m, { id: seq.current++, from: 'bot', ...reply }])
      setThinking(false)
    }, 450)
  }
  const onSubmit = (e: FormEvent) => { e.preventDefault(); send(draft) }
  const last = msgs.at(-1)

  return (
    <section className="as-chat" aria-label="Conversation">
      <div className="as-log" aria-live="polite">
        <p className="as-day">Today · {now.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}</p>
        {msgs.map((m) => (
          <div key={m.id} className={`as-msg ${m.from}`}>
            {m.from === 'bot' && <span className="as-orb" aria-hidden="true" />}
            <div className="as-bubble-wrap">
              <p className={`as-bubble ${m.ok ? 'ok' : ''}`}>{m.ok && <Icon name="shield" size={14} />}{m.text}</p>
              {m.rooms && m.rooms.length > 0 && (
                <div className="as-rooms">{m.rooms.map((r) => <RoomChip key={r} name={r} home={home} />)}</div>
              )}
            </div>
          </div>
        ))}
        {thinking && (
          <div className="as-msg bot">
            <span className="as-orb" aria-hidden="true" />
            <p className="as-bubble as-typing" aria-label="Assistant is replying"><i /><i /><i /></p>
          </div>
        )}
        <div ref={endRef} />
      </div>

      <div className="as-compose">
        {!thinking && last?.from === 'bot' && last.chips && last.chips.length > 0 && (
          <div className="as-suggest" aria-label="Suggestions">
            {last.chips.map((c) => <button key={c} onClick={() => send(c)}>{c}</button>)}
          </div>
        )}
        <form className="as-input" onSubmit={onSubmit}>
          <input
            value={draft} onChange={(e) => setDraft(e.target.value)} aria-label="Ask your home"
            placeholder='Ask anything, e.g. "turn off the kitchen lights" or "matikan lampu dapur"'
          />
          <button type="submit" disabled={!draft.trim() || thinking} aria-label="Send">
            <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M5 12h13M13 6l6 6-6 6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
          </button>
        </form>
      </div>
    </section>
  )
}

function Glance({ home }: { home: Home }) {
  const busy = rooms.filter((r) => home.devicesOn(r) > 0).sort((a, b) => home.roomWatts(b) - home.roomWatts(a))
  const kw = home.energy / 1000
  return (
    <aside className="as-side" aria-label="Your home at a glance">
      <div className="as-glance">
        <small>Using now</small>
        <strong>{kw.toFixed(2)}<span>kW</span></strong>
        <p>About {rupiah(kw * TARIFF_IDR)} per hour</p>
      </div>
      <dl className="as-facts">
        <div><dt>Lights on</dt><dd>{home.lightsOnTotal}</dd></div>
        <div><dt>AC running</dt><dd>{home.climateOn}</dd></div>
        <div className={home.secured ? 'ok' : 'warn'}><dt>Doors</dt><dd>{home.secured ? 'Locked' : 'Open'}</dd></div>
        <div><dt>Car</dt><dd>{Math.floor(home.ev.soc)}%</dd></div>
      </dl>
      <div className="as-busy">
        <h2>Rooms in use</h2>
        {busy.length === 0 ? <p>Every room is off.</p> : (
          <ul>
            {busy.map((r) => (
              <li key={r.name}>
                <span>{r.name}</span>
                <small>{home.devicesOn(r)} on</small>
                <button onClick={() => home.roomOff(r.name)} aria-label={`Turn everything in ${r.name} off`}><Icon name="power" size={14} /></button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </aside>
  )
}

export default function Assistant({ onExit }: { onExit: () => void }) {
  const home = useHome()
  const [page, setPage] = useState<PageId>(initialPage)

  return (
    <div className="as">
      <header className="as-top">
        <button className="as-back" onClick={onExit}><Icon name="rooms" size={16} />Layouts</button>
        <nav className="as-pages" aria-label="Sections">
          {PAGES.map((p) => (
            <button key={p.id} aria-current={page === p.id ? 'page' : undefined} onClick={() => setPage(p.id)}>
              <Icon name={p.icon} size={16} />{p.id === 'home' ? 'Assistant' : p.label}
            </button>
          ))}
        </nav>
        <span className="as-brand"><span className="as-orb small" aria-hidden="true" />Villa Magnolia</span>
      </header>

      {/* The conversation stays mounted while Energy or Cameras is open, so it is still there on return. */}
      <div className="as-body" hidden={page !== 'home'}>
        <Chat home={home} />
        <Glance home={home} />
      </div>
      {page !== 'home' && (
        <div className="as-sub">
          <Suspense fallback={<p className="as-loading">Loading…</p>}>
            {page === 'energy' && <EnergyView theme="light" />}
            {page === 'cameras' && <CamerasView theme="light" />}
          </Suspense>
        </div>
      )}
    </div>
  )
}
