import { useState } from 'react'
import './Launcher.css'
import { photoUrl } from './home/data'
import { useHome, useNow } from './home/useHome'
import { dashboards, rememberLast } from './dashboards/registry'
import type { DashboardId } from './dashboards/registry'

/** A small drawing of each dashboard, so people can recognise them before opening one. */
function Poster({ id, time }: { id: DashboardId; time: string }) {
  if (id === 'villa') {
    return (
      <div className="ln-poster villa">
        <img src={photoUrl('1600121848594-d8644e57abab', 640)} alt="" loading="lazy" />
        <span className="glow" />
        <span className="pin" />
        <span className="panel" />
      </div>
    )
  }
  if (id === 'tiles') {
    const tiles = [['#fff4dd', '#f59e0b'], ['#ffffff', '#c9ced8'], ['#e9f0ff', '#2f6bf2'], ['#fff4dd', '#f59e0b'], ['#ffffff', '#c9ced8'], ['#f1ebff', '#7c4dff']]
    return (
      <svg className="ln-poster" viewBox="0 0 320 220" aria-hidden="true">
        <rect width="320" height="220" fill="#f1f3f7" />
        <rect x="24" y="22" width="120" height="12" rx="6" fill="#121620" opacity=".85" />
        {tiles.map(([bg, c], i) => {
          const x = 24 + (i % 3) * 94, y = 50 + Math.floor(i / 3) * 80
          return (
            <g key={i}>
              <rect x={x} y={y} width="84" height="70" rx="14" fill={bg} />
              <rect x={x + 10} y={y + 10} width="20" height="20" rx="7" fill={c} />
              <rect x={x + 10} y={y + 44} width="46" height="7" rx="3.5" fill="#121620" opacity=".75" />
              <rect x={x + 10} y={y + 56} width="30" height="5" rx="2.5" fill="#697184" opacity=".6" />
            </g>
          )
        })}
      </svg>
    )
  }
  if (id === 'switchplate') {
    return (
      <svg className="ln-poster" viewBox="0 0 320 220" aria-hidden="true">
        <rect width="320" height="220" fill="#dcd9d2" />
        {[0, 1].map((c) => (
          <g key={c} transform={`translate(${20 + c * 146} 24)`}>
            <rect width="134" height="172" rx="16" fill="#f5f4f0" />
            <rect x="12" y="14" width="70" height="9" rx="4.5" fill="#2a2a28" />
            <circle cx="112" cy="19" r="10" fill={c === 0 ? '#ff5a1f' : '#ebe9e3'} />
            {[0, 1, 2].map((r) => {
              const on = (c + r) % 2 === 0
              return (
                <g key={r} transform={`translate(12 ${42 + r * 30})`}>
                  <rect width="110" height="24" rx="8" fill={on ? '#ffe6dc' : '#ebe9e3'} />
                  <rect x="4" y="4" width="16" height="16" rx="5" fill={on ? '#ff5a1f' : '#f5f4f0'} />
                  <rect x="26" y="9" width="40" height="6" rx="3" fill="#2a2a28" opacity=".7" />
                  <rect x="84" y="6" width="20" height="12" rx="6" fill={on ? '#ff5a1f' : '#cfcbc2'} />
                </g>
              )
            })}
            <rect x="12" y="140" width="110" height="5" rx="2.5" fill="#d6d2c9" />
            <rect x="12" y="140" width={c === 0 ? 76 : 40} height="5" rx="2.5" fill="#2a2a28" />
          </g>
        ))}
      </svg>
    )
  }
  if (id === 'overview') {
    return (
      <svg className="ln-poster" viewBox="0 0 320 220" aria-hidden="true">
        <rect width="320" height="220" fill="#0e1217" />
        <rect x="18" y="18" width="160" height="96" rx="16" fill="#161b22" />
        <text x="32" y="44" fill="#8b95a5" fontSize="11" fontFamily="Plus Jakarta Sans, sans-serif">Your home is using</text>
        <text x="30" y="88" fill="#e8edf3" fontSize="40" fontWeight="700" letterSpacing="-1.5" fontFamily="Plus Jakarta Sans, sans-serif">3.3<tspan fontSize="14" fill="#8b95a5"> kW</tspan></text>
        <rect x="32" y="98" width="100" height="5" rx="2.5" fill="#34d399" opacity=".7" />
        <rect x="188" y="18" width="114" height="96" rx="16" fill="#161b22" />
        <polyline points="196,96 214,90 230,92 246,74 262,78 278,56 294,60" fill="none" stroke="#34d399" strokeWidth="2.5" strokeLinejoin="round" />
        {[0, 1, 2].map((i) => (
          <g key={i} transform={`translate(18 ${124 + i * 28})`}>
            <rect width="284" height="22" rx="8" fill="#1e242d" />
            <rect x="5" y="4" width="14" height="14" rx="4" fill={['#fbbf24', '#60a5fa', '#c084fc'][i]} opacity=".85" />
            <rect x="26" y="8" width={70 - i * 10} height="6" rx="3" fill="#e8edf3" opacity=".7" />
            <rect x="238" y="5" width="40" height="12" rx="5" fill="#0e1217" />
          </g>
        ))}
      </svg>
    )
  }
  if (id === 'assistant') {
    return (
      <svg className="ln-poster" viewBox="0 0 320 220" aria-hidden="true">
        <defs>
          <radialGradient id="ln-orb" cx=".32" cy=".28" r=".8"><stop offset="0" stopColor="#fff" /><stop offset=".25" stopColor="#b9a8ff" /><stop offset=".6" stopColor="#5b4cff" /><stop offset="1" stopColor="#2b1fb8" /></radialGradient>
        </defs>
        <rect width="320" height="220" fill="#f6f5fb" />
        <circle cx="34" cy="38" r="12" fill="url(#ln-orb)" />
        <rect x="54" y="24" width="170" height="30" rx="12" fill="#fff" />
        <rect x="66" y="35" width="120" height="7" rx="3.5" fill="#17151f" opacity=".7" />
        <rect x="150" y="68" width="148" height="28" rx="12" fill="#5b4cff" />
        <rect x="164" y="79" width="104" height="7" rx="3.5" fill="#fff" opacity=".9" />
        <circle cx="34" cy="122" r="12" fill="url(#ln-orb)" />
        <rect x="54" y="108" width="150" height="26" rx="12" fill="#fff" />
        <rect x="66" y="118" width="96" height="6" rx="3" fill="#17151f" opacity=".7" />
        <rect x="54" y="140" width="200" height="30" rx="10" fill="#fff" stroke="#e7e4f0" />
        <rect x="62" y="148" width="52" height="14" rx="7" fill="#fff3dc" />
        <rect x="118" y="148" width="40" height="14" rx="7" fill="#e6f0ff" />
        <rect x="18" y="184" width="284" height="24" rx="12" fill="#fff" stroke="#e7e4f0" />
        <rect x="278" y="188" width="20" height="16" rx="6" fill="#5b4cff" />
      </svg>
    )
  }
  return (
    <div className="ln-poster wall">
      <strong>{time}</strong>
      <span className="tiles"><i /><i /><i /><i /></span>
    </div>
  )
}

export default function Launcher({ onOpen }: { onOpen: (id: DashboardId) => void }) {
  const home = useHome()
  const now = useNow()
  const [last] = useState(rememberLast)
  const time = now.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })

  return (
    <div className="ln">
      <header className="ln-head">
        <div className="ln-brand">
          <svg viewBox="0 0 32 32" width="30" height="30" aria-hidden="true"><path d="M4 15 16 5l12 10" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" /><path d="M9 14v12h14V14" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinejoin="round" /><circle cx="16" cy="19.5" r="2.6" fill="currentColor" /></svg>
          <span>Villa Magnolia</span>
        </div>
        <dl className="ln-live" aria-label="Your home right now">
          <div><dt>Lights on</dt><dd>{home.lightsOnTotal} of {home.lightGroupsTotal}</dd></div>
          <div><dt>Using</dt><dd>{(home.energy / 1000).toFixed(2)} kW</dd></div>
          <div className={home.secured ? 'good' : 'warn'}><dt>Doors</dt><dd>{home.secured ? 'Locked' : home.garageOpen ? 'Garage open' : 'Front door open'}</dd></div>
        </dl>
      </header>

      <section className="ln-intro">
        <h1>How would you like to see your home?</h1>
        <p>Six dashboards for the same house. A light you switch on in one is already on when you open another, so pick whichever suits the moment.</p>
      </section>

      <ul className="ln-grid">
        {dashboards.map((d) => (
          <li key={d.id}>
            <button className={`ln-card ${d.id}`} onClick={() => onOpen(d.id)}>
              <span className="ln-frame"><Poster id={d.id} time={time} /></span>
              <span className="ln-text">
                <span className="ln-name">
                  <strong>{d.name}</strong>
                  {last === d.id && <em>Opened last</em>}
                </span>
                <span className="ln-pitch">{d.pitch}</span>
                <span className="ln-best">Best for: {d.bestFor.toLowerCase()}</span>
              </span>
              <span className="ln-open">Open {d.name}</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}
