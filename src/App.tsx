import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { CSSProperties, ReactNode } from 'react'
import './App.css'
import EnergyPage from './EnergyPage'
import CamerasPage from './CamerasPage'
import { Icon } from './home/Icon'
import {
  EV, evHoursLeft, floors, fmtHours, initialExtras, initialStates, kelvin, lightColor, photoUrl, rooms, scenes,
} from './home/data'
import type { EvState, Extra, Lamp, LampKind, Mode, Pt, Room, Sky } from './home/data'
import { greetingFor, useHome, useNow } from './home/useHome'

export { Icon }
export type { EvState }





/** The fictional series playing on every TV. */
const show = {
  title: 'Northern Lights',
  episode: 'S1:E1 · “The First Night”',
  hero: '1531366936337-7c912a4589a7',
  scenes: ['1531366936337-7c912a4589a7', '1534447677768-be436bb09401', '1519681393784-d120267933ba', '1446776811953-b23d57bd21aa'],
  subtitles: ['— Look up. It only lasts a few minutes.', '— The lake is so still tonight…', '— We should have come here years ago.', '— From up here, everything looks quiet.'],
  row: ['1509316785289-025f5b846b35', '1477959858617-67f85cf4f1df', '1505142468610-359e7d316be0', '1500530855697-b586d89ba3ee', '1470071459604-3b5ec3a7fe05', '1502134249126-9f3755a50d78', '1506905925346-21bda4d32df4'],
}

/** Projective transform that maps a w×h box onto the quad (TL, TR, BR, BL), as a CSS matrix3d. */
function quadMatrix(w: number, h: number, q: [Pt, Pt, Pt, Pt]) {
  const [[x0, y0], [x1, y1], [x2, y2], [x3, y3]] = q
  const dx1 = x1 - x2, dx2 = x3 - x2, dx3 = x0 - x1 + x2 - x3
  const dy1 = y1 - y2, dy2 = y3 - y2, dy3 = y0 - y1 + y2 - y3
  const den = dx1 * dy2 - dx2 * dy1
  const g = den ? (dx3 * dy2 - dx2 * dy3) / den : 0
  const k = den ? (dx1 * dy3 - dx3 * dy1) / den : 0
  const a = x1 - x0 + g * x1, b = x3 - x0 + k * x3
  const d = y1 - y0 + g * y1, e = y3 - y0 + k * y3
  const m = [a / w, d / w, 0, g / w, b / h, e / h, 0, k / h, 0, 0, 1, 0, x0, y0, 0, 1]
  return `matrix3d(${m.map((n) => +n.toFixed(8)).join(',')})`
}

type Drop = { x: number; y: number; z: number; vx: number; vy: number; vz: number; px: number; py: number; s: number }
type Ripple = { x: number; y: number; age: number; max: number }

/** Rotor-sprinkler water simulated on the lawn: ballistic droplets in ground perspective, landing ripples, mist and pop-up heads. */
function Sprinklers({ heads, on }: { heads: NonNullable<Room['sprinklers']>; on: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const onRef = useRef(on)
  useEffect(() => { onRef.current = on }, [on])

  useEffect(() => {
    const canvas = ref.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    const FORESHORTEN = 0.36
    const GRAVITY = 0.5
    const FLIGHT = 1.15
    const drops: Drop[] = []
    const ripples: Ripple[] = []
    const state = heads.map((h, i) => ({ angle: h.from + ((h.to - h.from) * i) / heads.length, dir: 1, pop: 0, carry: 0 }))
    let W = 1, H = 1, dpr = 1, raf = 0, last = performance.now()

    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2)
      W = canvas.clientWidth
      H = canvas.clientHeight
      canvas.width = Math.round(W * dpr)
      canvas.height = Math.round(H * dpr)
    }
    const ro = new ResizeObserver(resize)
    ro.observe(canvas)
    resize()

    const update = (dt: number, t: number) => {
      const active = onRef.current
      const aspect = H / W

      state.forEach((st, i) => {
        const h = heads[i]
        st.pop += ((active ? 1 : 0) - st.pop) * Math.min(1, dt * (active ? 5 : 3))
        if (!active || st.pop < 0.85) return
        st.angle += st.dir * 38 * dt
        if (st.angle > h.to) { st.angle = h.to; st.dir = -1 }
        if (st.angle < h.from) { st.angle = h.from; st.dir = 1 }
        // impact-sprinkler rhythm: bursts of water, ~6 pulses a second
        const pulse = 0.55 + 0.45 * Math.max(0, Math.sin(t / 1000 * Math.PI * 12))
        st.carry += 520 * pulse * dt
        const hx = h.x / 100
        const hy = (h.y / 100) * aspect
        while (st.carry >= 1) {
          st.carry -= 1
          // most water stays in a tight jet that reaches far; the rest breaks up into a shorter, wider spray
          const core = Math.random() < 0.65
          const a = ((st.angle + (Math.random() - 0.5) * (core ? 3 : 14)) * Math.PI) / 180
          const reach = h.range * (core ? 0.85 + Math.random() * 0.2 : 0.2 + Math.random() * 0.7)
          const T = FLIGHT * (core ? 0.95 + Math.random() * 0.1 : 0.55 + Math.random() * 0.4)
          const u = reach / T
          drops.push({
            x: hx, y: hy, z: 0.006,
            vx: Math.cos(a) * u, vy: Math.sin(a) * u * FORESHORTEN,
            vz: (GRAVITY * T) / 2,
            px: hx, py: hy - 0.006,
            s: core ? 0.9 + Math.random() * 0.6 : 0.5 + Math.random() * 0.7,
          })
        }
      })

      for (let i = drops.length - 1; i >= 0; i--) {
        const d = drops[i]
        d.px = d.x * W
        d.py = (d.y - d.z) * W
        d.x += d.vx * dt
        d.y += d.vy * dt
        d.vz -= GRAVITY * dt
        d.z += d.vz * dt
        if (d.z <= 0) {
          if (Math.random() < 0.22) ripples.push({ x: d.x, y: d.y, age: 0, max: 0.5 + Math.random() * 0.45 })
          drops.splice(i, 1)
        }
      }
      for (let i = ripples.length - 1; i >= 0; i--) {
        ripples[i].age += dt
        if (ripples[i].age > ripples[i].max) ripples.splice(i, 1)
      }
    }

    const draw = () => {
      const active = onRef.current
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.clearRect(0, 0, W, H)

      // mist hanging over each running head
      state.forEach((st, i) => {
        if (st.pop < 0.85 || !active) return
        const h = heads[i]
        const x = (h.x / 100) * W, y = (h.y / 100) * H
        const r = h.range * W * 0.55
        const g = ctx.createRadialGradient(x, y - r * 0.15, 0, x, y - r * 0.15, r)
        g.addColorStop(0, 'rgba(225,238,255,0.10)')
        g.addColorStop(1, 'rgba(225,238,255,0)')
        ctx.fillStyle = g
        ctx.beginPath()
        ctx.ellipse(x, y - r * 0.15, r, r * 0.5, 0, 0, Math.PI * 2)
        ctx.fill()
      })

      // droplets
      ctx.lineCap = 'round'
      ctx.globalCompositeOperation = 'lighter'
      for (const d of drops) {
        const x = d.x * W, y = (d.y - d.z) * W
        ctx.strokeStyle = `rgba(220,236,255,${0.42 * d.s})`
        ctx.lineWidth = 1.1 * d.s
        ctx.beginPath()
        ctx.moveTo(d.px, d.py)
        ctx.lineTo(x, y)
        ctx.stroke()
      }

      // landing ripples and splashes, flattened onto the lawn
      ctx.globalCompositeOperation = 'source-over'
      for (const r of ripples) {
        const k = r.age / r.max
        const rx = (0.002 + Math.sqrt(k) * 0.016) * W
        const x = r.x * W, y = r.y * W
        ctx.strokeStyle = `rgba(220,236,255,${0.45 * (1 - k)})`
        ctx.lineWidth = 1
        ctx.beginPath()
        ctx.ellipse(x, y, rx, rx * FORESHORTEN, 0, 0, Math.PI * 2)
        ctx.stroke()
        if (k < 0.25) {
          ctx.fillStyle = `rgba(235,244,255,${0.5 * (1 - k * 4)})`
          ctx.fillRect(x - 0.6, y - k * 6 - 1, 1.2, 1.2)
        }
      }

      // pop-up heads
      state.forEach((st, i) => {
        if (st.pop < 0.02) return
        const h = heads[i]
        const x = (h.x / 100) * W, y = (h.y / 100) * H
        const w = Math.max(3, W * 0.005)
        const hh = Math.max(4, W * 0.011) * st.pop
        ctx.fillStyle = 'rgba(0,0,0,0.45)'
        ctx.beginPath()
        ctx.ellipse(x, y, w * 1.3, w * 0.45, 0, 0, Math.PI * 2)
        ctx.fill()
        const grad = ctx.createLinearGradient(x - w / 2, 0, x + w / 2, 0)
        grad.addColorStop(0, '#2a2e2c')
        grad.addColorStop(0.5, '#6b716d')
        grad.addColorStop(1, '#1e2220')
        ctx.fillStyle = grad
        ctx.fillRect(x - w / 2, y - hh, w, hh)
        ctx.fillStyle = '#8a908c'
        ctx.beginPath()
        ctx.ellipse(x, y - hh, w / 2, w * 0.2, 0, 0, Math.PI * 2)
        ctx.fill()
      })
    }

    const frame = (t: number) => {
      const dt = Math.min(0.05, (t - last) / 1000)
      last = t
      update(dt, t)
      draw()
      const idle = !onRef.current && drops.length === 0 && ripples.length === 0 && state.every((st) => st.pop < 0.02)
      if (idle) {
        ctx.clearRect(0, 0, W, H)
        raf = 0
        return
      }
      raf = requestAnimationFrame(frame)
    }

    const start = () => {
      if (raf) return
      last = performance.now()
      raf = requestAnimationFrame(frame)
    }

    // Already watering when the room opens: fast-forward so the water is mid-flight, not just starting.
    if (onRef.current) {
      state.forEach((st) => { st.pop = 1 })
      const now = performance.now()
      for (let i = 0; i < 150; i++) update(1 / 60, now - (150 - i) * (1000 / 60))
      draw()
    }
    start()
    const poll = window.setInterval(() => { if (onRef.current) start() }, 250)
    return () => {
      cancelAnimationFrame(raf)
      window.clearInterval(poll)
      ro.disconnect()
    }
  }, [heads])

  return (
    <>
      <div className={`lawn-wet ${on ? 'on' : ''}`} style={{ background: heads.map((h) => `radial-gradient(ellipse ${h.range * 120}% ${h.range * 70}% at ${h.x}% ${h.y - 3}%, rgba(0,0,0,.55), transparent 70%)`).join(', ') }} />
      <div className={`lawn-sheen ${on ? 'on' : ''}`} style={{ background: heads.map((h) => `radial-gradient(ellipse ${h.range * 100}% ${h.range * 45}% at ${h.x}% ${h.y - 3}%, rgba(190,215,255,.16), transparent 70%)`).join(', ') }} />
      <canvas ref={ref} className="sprinkler-canvas" aria-hidden="true" />
    </>
  )
}


function EvBattery({ soc, limit, charging, compact = false }: { soc: number; limit: number; charging: boolean; compact?: boolean }) {
  const tone = soc < 20 ? 'low' : soc < 50 ? 'mid' : 'high'
  return (
    <div className={`ev-battery ${compact ? 'compact' : ''} ${charging ? 'charging' : ''} tone-${tone}`}>
      <div className="ev-cell">
        <div className="ev-fill" style={{ width: `${soc}%` }}><span className="ev-flow" /></div>
        {!compact && <span className="ev-limit" style={{ left: `${limit}%` }}><i>{limit}%</i></span>}
        {!compact && (
          <span className="ev-pct">
            {charging && <Icon name="bolt" size={18} />}
            {Math.floor(soc)}<small>%</small>
          </span>
        )}
      </div>
      <span className="ev-nub" />
    </div>
  )
}

export function EvCard({ ev, on, power, onToggle, onLimit }: {
  ev: EvState; on: boolean; power: number; onToggle: () => void; onLimit: (v: number) => void
}) {
  const charging = on && ev.soc < ev.limit
  const done = on && ev.soc >= ev.limit
  const left = evHoursLeft(ev.soc, ev.limit)
  const status = charging ? `Charging · ${power.toFixed(1)} kW` : done ? `Charged to ${ev.limit}%` : 'Plugged in · Idle'
  return (
    <div className={`ev-card ${charging ? 'is-charging' : ''}`}>
      <div className="card-row">
        <span className={`card-icon ${charging ? 'ev' : done ? 'cool' : ''}`}><Icon name="bolt" size={19} /></span>
        <span className="card-title"><strong>EV charger</strong><small>{status}</small></span>
        <Toggle on={on} label="EV charging" onChange={onToggle} />
      </div>

      <EvBattery soc={ev.soc} limit={ev.limit} charging={charging} />

      <div className="ev-stats">
        <div><small>Power</small><strong>{charging ? power.toFixed(1) : '0.0'}<span> kW</span></strong></div>
        <div><small>{done ? 'Finished' : `Time to ${ev.limit}%`}</small><strong>{done ? 'Ready' : charging ? fmtHours(left) : '—'}</strong></div>
        <div><small>Est. range</small><strong>{Math.round(ev.soc * EV.kmPerPct)}<span> km</span></strong></div>
        <div><small>Energy added</small><strong>{ev.added.toFixed(1)}<span> kWh</span></strong></div>
      </div>

      <div className="ev-limit-row">
        <span>Charge limit</span>
        <div className="segmented small">
          {[80, 90, 100].map((v) => (
            <button key={v} className={ev.limit === v ? 'active' : ''} onClick={() => onLimit(v)}>{v}%</button>
          ))}
        </div>
      </div>
      <p className="ev-foot">Wallbox {EV.maxKw} kW · 32 A · {EV.capacity} kWh battery · demo time ×{EV.demoSpeed}</p>
    </div>
  )
}

type DoorStatus = 'open' | 'closed' | 'opening' | 'closing'

const DOOR_TRAVEL_S = 6.5
const easeInOut = (t: number) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2)

/**
 * Sectional garage doors that really travel: the door's own texture (cut from the photo, with the same
 * exposure layers as the room) slides up into the header, revealing the garage interior behind it.
 */
function GarageDoors({ photo, garage, open, dayIn, nightOpacity, evCharging, onStatus }: {
  photo: string
  garage: NonNullable<Room['garage']>
  open: Record<string, boolean>
  dayIn: number
  nightOpacity: number
  evCharging: boolean
  onStatus: (id: string, status: DoorStatus) => void
}) {
  const panels = useRef<Record<string, HTMLDivElement | null>>({})
  const lights = useRef<Record<string, HTMLDivElement | null>>({})
  const motion = useRef<Record<string, { pos: number; from: number; to: number; start: number; dur: number; light: number }>>({})
  const openRef = useRef(open)
  const statusRef = useRef(onStatus)
  useEffect(() => { openRef.current = open; statusRef.current = onStatus })

  useLayoutEffect(() => {
    let raf = 0
    garage.doors.forEach((d) => {
      const p = openRef.current[d.id] ? 1 : 0
      motion.current[d.id] ??= { pos: p, from: p, to: p, start: 0, dur: 0, light: p }
    })
    const apply = (id: string, m: { pos: number; light: number }, moving: boolean) => {
      const panel = panels.current[id]
      if (panel) {
        const jitter = moving ? (Math.random() - 0.5) * 0.6 : 0
        panel.style.transform = `translate(${jitter}px, ${-m.pos * 100}%)`
      }
      const light = lights.current[id]
      if (light) {
        light.style.setProperty('--open', m.pos.toFixed(3))
        light.style.setProperty('--lamp', m.light.toFixed(3))
      }
    }
    const tick = (t: number) => {
      garage.doors.forEach((d) => {
        const m = motion.current[d.id]
        const target = openRef.current[d.id] ? 1 : 0
        if (target !== m.to) {
          m.from = m.pos
          m.to = target
          m.start = t
          m.dur = DOOR_TRAVEL_S * 1000 * Math.abs(target - m.pos)
          statusRef.current(d.id, target ? 'opening' : 'closing')
        }
        const moving = m.pos !== m.to
        if (moving) {
          const k = m.dur ? Math.min(1, (t - m.start) / m.dur) : 1
          m.pos = m.from + (m.to - m.from) * easeInOut(k)
          if (k >= 1) {
            m.pos = m.to
            statusRef.current(d.id, m.to ? 'open' : 'closed')
          }
        }
        // opener light: on while moving or open, fades out slowly after closing
        const wantLight = moving || m.pos > 0 ? 1 : 0
        m.light += (wantLight - m.light) * Math.min(1, (wantLight ? 0.08 : 0.02))
        apply(d.id, m, moving)
      })
      raf = requestAnimationFrame(tick)
    }
    garage.doors.forEach((d) => apply(d.id, motion.current[d.id], false))
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [garage])

  const src = photoUrl(photo, 2000)

  return (
    <>
      {garage.doors.map((d) => {
        const [x, y, r, b] = d.rect
        const w = r - x
        const h = b - y
        return (
          <div key={d.id} className="gdoor-wrap" ref={(el) => { lights.current[d.id] = el }}>
            <div
              className="gdoor-spill"
              style={{ left: `${x - w * 0.35}%`, top: `${b}%`, width: `${w * 1.7}%`, height: `${h * 1.1}%` }}
            />
            <div className="gdoor" style={{ left: `${x}%`, top: `${y}%`, width: `${w}%`, height: `${h}%` }}>
              <div className={`gdoor-inside ${d.indoor ? 'indoor' : ''}`}>
                <img src={photoUrl(d.interior, 900)} alt="" style={{ objectPosition: d.focus }} />
                {d.indoor && <><span className="garage-walls" /><span className="garage-downlight" /></>}
              </div>
              {d.ev && <div className={`gdoor-wallbox ${evCharging ? 'on' : ''}`} />}
              <div className="gdoor-lamp" />
              <div className="gdoor-panel" ref={(el) => { panels.current[d.id] = el }}>
                <div
                  className="gdoor-scene"
                  style={{ left: `${-(x / w) * 100}%`, top: `${-(y / h) * 100}%`, width: `${(100 / w) * 100}%`, height: `${(100 / h) * 100}%` }}
                >
                  <img className="layer base" src={src} alt="" />
                  <img className="layer daylight" src={src} alt="" style={{ opacity: dayIn }} />
                  <div className="layer night" style={{ opacity: nightOpacity }} />
                </div>
                <span className="gdoor-seal" />
              </div>
            </div>
          </div>
        )
      })}
    </>
  )
}

const TV_W = 1600
const TV_H = 900

/** Places a TV picture onto the real screen in the photo, in perspective, plus the light it throws into the room. */
function TvPlane({ quad, on, since, paused }: { quad: [Pt, Pt, Pt, Pt]; on: boolean; since: number; paused: boolean }) {
  const ref = useRef<HTMLDivElement>(null)
  const [size, setSize] = useState({ w: 0, h: 0 })
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const ro = new ResizeObserver(([entry]) => setSize({ w: entry.contentRect.width, h: entry.contentRect.height }))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  const px = quad.map(([x, y]) => [(x / 100) * size.w, (y / 100) * size.h] as Pt) as [Pt, Pt, Pt, Pt]
  const cx = quad.reduce((s, p) => s + p[0], 0) / 4
  const cy = quad.reduce((s, p) => s + p[1], 0) / 4
  const width = Math.max(...quad.map((p) => p[0])) - Math.min(...quad.map((p) => p[0]))
  return (
    <div className="tv-plane" ref={ref}>
      {size.w > 0 && (
        <TvScreen
          variant="room" on={on} since={since} paused={paused}
          style={{ width: TV_W, height: TV_H, transform: quadMatrix(TV_W, TV_H, px) }}
          spillStyle={{ left: `${cx}%`, top: `${cy + 4}%`, width: `${Math.max(width, 10) * 5.5}%` }}
        />
      )}
    </div>
  )
}

/** Renders flat content of size w×h and warps it onto a quad in the photo (TL, TR, BR, BL in photo %). */
function QuadPlane({ quad, w, h, className, children }: { quad: [Pt, Pt, Pt, Pt]; w: number; h: number; className?: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  const [size, setSize] = useState({ w: 0, h: 0 })
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const ro = new ResizeObserver(([entry]) => setSize({ w: entry.contentRect.width, h: entry.contentRect.height }))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  const px = quad.map(([x, y]) => [(x / 100) * size.w, (y / 100) * size.h] as Pt) as [Pt, Pt, Pt, Pt]
  return (
    <div className="quad-plane" ref={ref}>
      {size.w > 0 && (
        <div className={className} style={{ position: 'absolute', left: 0, top: 0, width: w, height: h, transformOrigin: '0 0', transform: quadMatrix(w, h, px) }}>
          {children}
        </div>
      )}
    </div>
  )
}

/** Wall-mounted split AC: louver swings open, display wakes up, then conditioned air rolls down into the room. */
/** Four-way ceiling cassette: square panel, centre intake grille, a louver on every side that opens to blow air down and outward. */
function CassetteAc({ quad, on, mode }: { quad: [Pt, Pt, Pt, Pt]; on: boolean; mode: Mode }) {
  const [tl, tr, br, bl] = quad
  const left = Math.min(tl[0], bl[0])
  const right = Math.max(tr[0], br[0])
  const bottom = Math.max(bl[1], br[1])
  const top = Math.min(tl[1], tr[1])
  const drop = (right - left) * 2.4
  const air: [Pt, Pt, Pt, Pt] = [[left, top + 0.6], [right, top + 0.6], [right + drop * 0.45, bottom + drop], [left - drop * 0.45, bottom + drop]]
  return (
    <>
      <QuadPlane quad={air} w={900} h={700} className={`ac-air cassette-air mode-${mode} ${on && mode !== 'dry' ? 'on' : ''}`}>
        {Array.from({ length: 12 }, (_, i) => (
          <span key={i} style={{ '--i': i, left: `${i < 6 ? 2 + i * 7 : 56 + (i - 6) * 7}%` } as CSSProperties} />
        ))}
      </QuadPlane>
      <QuadPlane quad={quad} w={600} h={600} className={`cassette ${on ? 'on' : ''} mode-${mode}`}>
        <span className="cas-frame" />
        {(['n', 'e', 's', 'w'] as const).map((side) => (
          <span key={side} className={`cas-slot cas-${side}`}><i /></span>
        ))}
        <span className="cas-grille" />
        <span className="cas-badge"><i className="cas-led" /></span>
      </QuadPlane>
    </>
  )
}

function AcUnit({ unit, on, mode, target }: { unit: NonNullable<Room['acUnit']>; on: boolean; mode: Mode; target: number }) {
  const { quad, facing } = unit
  if (unit.kind === 'cassette') return <CassetteAc quad={quad} on={on} mode={mode} />
  const [, , br, bl] = quad
  const span = br[0] - bl[0]
  // The air leaves the underside outlet and falls away from the wall into the room, spreading as it goes.
  const air: [Pt, Pt, Pt, Pt] =
    facing === 'right' ? [[bl[0] + 0.2, bl[1] - 0.6], [br[0] - 0.2, br[1] - 0.4], [br[0] + 3.5, br[1] + 13], [bl[0] + 4.5, bl[1] + 17]]
    : facing === 'left' ? [[bl[0] + 0.2, bl[1] - 0.4], [br[0] - 0.2, br[1] - 0.6], [br[0] - 4.5, br[1] + 17], [bl[0] - 3.5, bl[1] + 13]]
    : [[bl[0] + 0.2, bl[1] - 0.5], [br[0] - 0.2, br[1] - 0.5], [br[0] + span * 0.3, br[1] + span * 1.5], [bl[0] - span * 0.3, bl[1] + span * 1.5]]
  return (
    <>
      <QuadPlane quad={air} w={800} h={600} className={`ac-air mode-${mode} ${on && mode !== 'dry' ? 'on' : ''}`}>
        {Array.from({ length: 9 }, (_, i) => <span key={i} style={{ '--i': i, left: `${6 + i * 10.5}%` } as CSSProperties} />)}
      </QuadPlane>
      <QuadPlane quad={quad} w={800} h={260} className={`ac-unit ${on ? 'on' : ''} mode-${mode}`}>
        <div className="ac-front">
          <span className="ac-sheen" />
          <span className="ac-seam" />
          <span className="ac-display">
            <i className="ac-led" />
            <b>{target}</b><small>°</small>
          </span>
        </div>
        <div className="ac-under">
          <span className="ac-outlet"><i /></span>
          <span className="ac-flap" />
        </div>
      </QuadPlane>
    </>
  )
}

/** Pleated curtain panels that travel from both sides of each window; the pleat count stays fixed, so fabric bunches when open. */
function Curtains({ windows, open, swaying }: { windows: NonNullable<Room['curtains']>; open: number; swaying: boolean }) {
  const closed = 1 - open / 100
  return (
    <>
      {windows.map((w, i) => {
        const half = (w.x2 - w.x1) / 2 + 0.25
        const left = w.gather[0] + closed * (half - w.gather[0])
        const right = w.gather[1] + closed * (half - w.gather[1])
        const visible = closed > 0.001
        // rod and hem follow the wall's perspective between the two outer edges
        const along = (x: number, l: number, r: number) => l + (r - l) * ((x - w.x1) / (w.x2 - w.x1))
        const rodAt = (x: number) => along(x, w.y1, w.y1r ?? w.y1)
        const hemAt = (x: number) => along(x, w.y2, w.y2r ?? w.y2)
        const panel = (from: number, to: number): CSSProperties => {
          const ta = rodAt(from), tb = rodAt(to), a = hemAt(from), b = hemAt(to)
          const top = Math.min(ta, tb)
          const h = Math.max(a, b) - top
          const pct = (y: number) => `${((y - top) / h) * 100}%`
          return {
            left: `${from}%`, width: `${to - from}%`, top: `${top}%`, height: `${h}%`,
            clipPath: `polygon(0 ${pct(ta)}, 100% ${pct(tb)}, 100% ${pct(b)}, 0 ${pct(a)})`,
          }
        }
        // Everything except the outlines of objects in front: an even-odd path punches them out of the curtain layer.
        let mask: CSSProperties = {}
        if (w.behind?.length) {
          const holes = w.behind.map((poly) => `M${poly.map(([x, y]) => `${x} ${y}`).join('L')}Z`).join('')
          const svg = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100' preserveAspectRatio='none'><path fill-rule='evenodd' d='M0 0H100V100H0Z${holes}'/></svg>`
          const url = `url("data:image/svg+xml,${encodeURIComponent(svg)}")`
          mask = { maskImage: url, WebkitMaskImage: url, maskSize: '100% 100%', WebkitMaskSize: '100% 100%' }
        }
        return (
          <div key={i} className={`curtains ${visible ? 'shown' : ''} ${swaying ? 'sway' : ''} ${w.fabric ?? ''}`} style={mask}>
            <span className="curtain left" style={{ ...panel(w.x1, w.x1 + left), '--n': 9 } as CSSProperties} />
            <span className="curtain right" style={{ ...panel(w.x2 - right, w.x2), '--n': 8 } as CSSProperties} />
          </div>
        )
      })}
    </>
  )
}

/** Horizontal slat blinds: they lower from the head rail and the slats tilt shut as they reach the sill. */
function Blinds({ windows, open }: { windows: NonNullable<Room['blinds']>; open: number }) {
  const closed = 1 - open / 100
  return (
    <>
      {windows.map((quad, i) => (
        <QuadPlane key={i} quad={quad} w={800} h={1000} className="blinds-plane">
          <div className="blind-head" />
          <div className="blind-panel" style={{ height: `${4 + closed * 96}%`, '--tilt': closed } as CSSProperties}>
            <span className="blind-cords" />
            <span className="blind-rail" />
          </div>
        </QuadPlane>
      ))}
    </>
  )
}

function TvScreen({ on, since, paused, variant, style, spillStyle }: {
  on: boolean; since: number; paused: boolean; variant: 'room' | 'preview'; style?: CSSProperties; spillStyle?: CSSProperties
}) {
  const [closing, setClosing] = useState(false)
  const [wasOn, setWasOn] = useState(on)
  if (on !== wasOn) {
    setWasOn(on)
    setClosing(!on)
  }
  useEffect(() => {
    if (!closing) return
    const t = window.setTimeout(() => setClosing(false), 600)
    return () => window.clearTimeout(t)
  }, [closing])

  // Negative offset lets a TV that was already on continue where it is instead of replaying the intro.
  const [offset] = useState(() => (since ? Math.max(0, (Date.now() - since) / 1000) : 0))
  const live = on || closing
  const state = on ? 'is-on' : closing ? 'is-closing' : 'is-off'

  const t0 = { '--t0': `${-offset}s` } as CSSProperties
  return (
    <>
    {spillStyle && live && <span className={`tv-spill ${state} ${paused ? 'is-paused' : ''}`} style={{ ...spillStyle, ...t0 }} />}
    <div className={`tv tv-${variant} ${state} ${paused ? 'is-paused' : ''}`} style={{ ...style, ...t0 }}>
      <div className="tv-display">
        {live && (
          <div className="tv-power">
            <div className="tv-intro">
              <span className="tv-burst" />
              <b className="tv-n">N</b>
            </div>

            <div className="tv-browse">
              <img className="nf-hero-img" src={photoUrl(show.hero, 900)} alt="" />
              <div className="nf-shade" />
              <div className="nf-top">
                <b className="nf-logo">NETFLIX</b>
                <span>Home</span><span>Series</span><span>Films</span><span>My List</span>
              </div>
              <div className="nf-hero-text">
                <small><b>N</b> SERIES</small>
                <strong>{show.title.toUpperCase()}</strong>
                <em>New episode · 98% match · 2026</em>
                <span className="nf-btns"><i className="play">▶ Play</i><i>ⓘ More info</i></span>
              </div>
              <div className="nf-row">
                <small>Trending now</small>
                <div className="nf-track">
                  {show.row.map((id, i) => (
                    <span key={id} className={i === 0 ? 'focus' : ''}><img src={photoUrl(id, 240)} alt="" /></span>
                  ))}
                </div>
              </div>
            </div>

            <div className="tv-play">
              {show.scenes.map((id, i) => (
                <div key={id} className="tv-scene" style={{ '--i': i } as CSSProperties}>
                  <img src={photoUrl(id, 1000)} alt="" />
                  <p className="tv-sub">{show.subtitles[i]}</p>
                </div>
              ))}
              <div className="tv-grain" />
              <div className="tv-osd">
                <span><b>{show.title}</b> {show.episode}</span>
                <div className="tv-progress"><i /></div>
              </div>
              <div className="tv-paused-badge">❚❚</div>
            </div>
          </div>
        )}
        {!live && variant === 'preview' && <span className="tv-standby">Standby</span>}
        <span className="tv-glass" />
      </div>
    </div>
    </>
  )
}



function Toggle({ on, onChange, label }: { on: boolean; onChange: () => void; label: string }) {
  return (
    <button className={`toggle ${on ? 'on' : ''}`} role="switch" aria-checked={on} aria-label={label} onClick={onChange}>
      <span />
    </button>
  )
}

function Slider({ value, onChange, label, variant = '', min = 0, max = 100 }: {
  value: number; onChange: (v: number) => void; label: string; variant?: string; min?: number; max?: number
}) {
  const pct = ((value - min) / (max - min)) * 100
  return (
    <input
      type="range" min={min} max={max} value={value} aria-label={label}
      className={`slider ${variant}`}
      style={{ '--val': `${pct}%` } as CSSProperties}
      onChange={(e) => onChange(Number(e.target.value))}
    />
  )
}

function polar(cx: number, cy: number, r: number, deg: number) {
  const rad = ((deg - 90) * Math.PI) / 180
  return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) }
}

function arc(cx: number, cy: number, r: number, start: number, end: number) {
  const s = polar(cx, cy, r, end)
  const e = polar(cx, cy, r, start)
  const large = end - start <= 180 ? 0 : 1
  return `M ${s.x} ${s.y} A ${r} ${r} 0 ${large} 0 ${e.x} ${e.y}`
}

function Thermostat({ target, current, on, mode }: { target: number; current: number; on: boolean; mode: Mode }) {
  const start = -135
  const sweep = 270
  const progress = (target - 16) / 14
  const end = start + sweep * progress
  const knob = polar(100, 100, 82, end)
  const ticks = Array.from({ length: 41 }, (_, i) => start + (sweep / 40) * i)
  return (
    <div className={`thermostat ${on ? 'on' : 'off'}`}>
      <svg viewBox="0 0 200 200" aria-hidden="true">
        <defs>
          <linearGradient id="dialGrad" x1="0" y1="1" x2="1" y2="0">
            <stop offset="0%" stopColor="#5fb3ff" />
            <stop offset="100%" stopColor="#9be7ff" />
          </linearGradient>
        </defs>
        {ticks.map((deg) => {
          const a = polar(100, 100, 96, deg)
          const b = polar(100, 100, 91, deg)
          return <line key={deg} x1={a.x} y1={a.y} x2={b.x} y2={b.y} className={deg <= end && on ? 'tick lit' : 'tick'} />
        })}
        <path d={arc(100, 100, 82, start, start + sweep)} className="dial-track" />
        {on && progress > 0 && <path d={arc(100, 100, 82, start, end)} className="dial-fill" />}
        <circle cx={knob.x} cy={knob.y} r="7" className="dial-knob" />
      </svg>
      <div className="thermo-readout">
        <small>{on ? (mode === 'cool' ? 'Cooling to' : mode === 'auto' ? 'Auto · target' : mode === 'dry' ? 'Dry · target' : 'Fan only') : 'Climate off'}</small>
        <strong>{target}<sup>°C</sup></strong>
        <span><Icon name="thermo" size={13} /> Indoor {current}°</span>
      </div>
    </div>
  )
}


const params = new URLSearchParams(window.location.search)
const startRoom = rooms.find((r) => r.name.toLowerCase() === params.get('room')?.toLowerCase()) ?? rooms[0]
type Page = 'home' | 'energy' | 'cameras'
const startPage: Page = (['energy', 'cameras'] as Page[]).find((p) => p === params.get('page')) ?? 'home'
const startSky =(['day', 'evening', 'night'] as Sky[]).find((s) => s === params.get('sky')) ?? 'evening'
if (params.has('shade')) initialStates[startRoom.name] = { ...initialStates[startRoom.name], shade: Number(params.get('shade')) || 0 }
params.get('on')?.split(',').forEach((id) => { initialExtras[`${startRoom.name}:${id}`] = true })
if (params.get('tv') === '1' && startRoom.tv) {
  const secondsAgo = Number(params.get('tvt') ?? 0) || 0
  initialStates[startRoom.name] = { ...initialStates[startRoom.name], tv: true, tvSince: Date.now() - secondsAgo * 1000 }
}

/** Where the light from a lamp lands, as a mask ellipse on the "lit" copy of the photo. */
function lampMask(l: Lamp, aspect: number) {
  const ry = l.r * aspect
  const shift: Record<LampKind, number> = { pendant: 0.75, spot: 0.85, shade: 0.25, bulb: 0.2, uplight: -0.8, window: 0, pool: 0, wall: 0.1, strip: 0.15 }
  const stretch: Record<LampKind, number> = { pendant: 1.35, spot: 1.4, shade: 1.05, bulb: 1, uplight: 1.5, window: 0.75, pool: 0.45, wall: 1.3, strip: 0.22 }
  const cy = l.y + shift[l.kind] * ry
  return `radial-gradient(ellipse ${l.r}% ${ry * stretch[l.kind]}% at ${l.x}% ${cy}%, #000 0%, rgba(0,0,0,.72) 30%, rgba(0,0,0,.28) 62%, transparent 100%)`
}

const defaultFx: Record<LampKind, number> = { shade: 5.5, bulb: 2.2, spot: 1.3, pendant: 2.4, window: 9, uplight: 2, pool: 16, wall: 1.6, strip: 0 }

function App({ onExit }: { onExit?: () => void }) {
  const now = useNow()
  const home = useHome()
  const {
    states, extras, ev, evOn, evCharging, evKw, loads, energy, activeScene, getLight, roomLightsOn,
    lightsOnTotal, lightGroupsTotal, garageOpen, secured, update, setLight, setRoomLights, setTv, toggleExtra, setEvLimit,
  } = home
  const [floor, setFloor] = useState(startRoom.floor)
  const [selected, setSelected] = useState(startRoom.name)
  const [sky, setSky] = useState<Sky>(startSky)
  const [aspects, setAspects] = useState<Record<string, number>>({})
  const [page, setPage] = useState<Page>(startPage)
  const [doorStatus, setDoorStatus] = useState<Record<string, DoorStatus>>({})
  const extraText = (roomName: string, x: Extra, on: boolean) => {
    const st = doorStatus[`${roomName}:${x.id}`]
    if (st === 'opening') return 'Opening…'
    if (st === 'closing') return 'Closing…'
    return home.extraText(roomName, x, on)
  }

  const room = rooms.find((r) => r.name === selected) ?? rooms[0]
  const s = states[room.name]
  const floorRooms = rooms.filter((r) => r.floor === floor)
  const aspect = aspects[room.photo] ?? 1.5

  const hour = now.getHours()
  const daylight = sky === 'day' ? 1 : sky === 'evening' ? 0.14 : 0
  const timeLabel = now.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })
  const dateLabel = now.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })
  const greeting = greetingFor(hour)

  const selectRoom = (name: string) => {
    const target = rooms.find((r) => r.name === name)
    if (!target) return
    setSelected(name)
    setFloor(target.floor)
  }

  const applyScene = (name: string) => selectRoom(home.applyScene(name))

  // Lighting model: dark base photo, daylight copy through the blinds, and a lit copy revealed around each lamp.
  const ambient = Math.min(1, room.lights.reduce((sum, g) => {
    const l = getLight(room.name, g.id)
    return sum + (l.on ? g.weight * (l.level / 100) : 0)
  }, 0))
  const dayIn = room.outdoor ? daylight : room.shade ? (0.3 + 0.7 * (s.shade / 100)) * daylight : daylight * 0.7
  const color = lightColor(s.warmth)
  // Objects drawn into the photo (AC, curtains) follow the same exposure as the photo underneath them.
  const fixtureExposure = Math.min(1, 0.3 + 0.7 * dayIn + (1 - dayIn) * ambient * 0.62)
  const anyOn = room.lights.some((g) => getLight(room.name, g.id).on)

  const devicesOn = home.devicesOn(room)

  const roomSummary = (r: Room) => {
    const st = states[r.name]
    const on = roomLightsOn(r).length
    const parts = [on ? `${on}/${r.lights.length} lights on` : 'Lights off']
    if (r.ac && st.ac) parts.push(`${st.target}°`)
    return parts.join(' · ')
  }


  const src = photoUrl(room.photo, 2000)

  return (
    <div className="app">
      <aside className="sidebar">
        <div className="brand" aria-label="Villa Magnolia">
          <svg viewBox="0 0 32 32" width="26" height="26" aria-hidden="true"><path d="M4 15 16 5l12 10" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" /><path d="M9 14v12h14V14" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinejoin="round" /><circle cx="16" cy="19.5" r="2.6" fill="currentColor" /></svg>
        </div>
        <nav className="nav" aria-label="Main navigation">
          {([['home', 'home', 'Home'], ['energy', 'energy', 'Energy'], ['cameras', 'camera', 'Cameras']] as [Page, string, string][]).map(([id, icon, label]) => (
            <button
              key={id}
              className={`nav-item ${page === id ? 'active' : ''}`}
              aria-label={label}
              aria-current={page === id ? 'page' : undefined}
              onClick={() => setPage(id)}
            >
              <Icon name={icon} size={21} />
              <span>{label}</span>
            </button>
          ))}
          {onExit && (
            <button className="nav-item" aria-label="Choose another dashboard" onClick={onExit}>
              <Icon name="rooms" size={21} />
              <span>Layouts</span>
            </button>
          )}
        </nav>
        <button className="nav-item settings" aria-label="Settings"><Icon name="settings" size={21} /><span>Settings</span></button>
      </aside>

      {page === 'energy' && (
        <EnergyPage
          now={now}
          loads={loads}
          ev={ev}
          evOn={evOn}
          evKw={evKw}
          onEvToggle={() => toggleExtra('Garage:ev')}
          onEvLimit={setEvLimit}
        />
      )}

      {page === 'cameras' && <CamerasPage />}

      {page === 'home' && <>
      <main className="main">
        <header className="topbar">
          <div className="greeting">
            <p>{dateLabel} · {timeLabel}</p>
            <h1>{greeting}, Jonathan</h1>
          </div>
          <div className="status-row">
            <div className={`chip ${secured ? 'good' : 'warn'}`}>
              <Icon name="shield" size={17} />
              <span><strong>{secured ? 'Secured' : 'Unsecured'}</strong><small>{secured ? 'All doors locked' : garageOpen ? 'Garage door open' : 'Front door unlocked'}</small></span>
            </div>
            <div className="chip energy-chip">
              <Icon name="energy" size={17} />
              <span><strong>{(energy / 1000).toFixed(2)} kW</strong><small>Live usage</small></span>
            </div>
            <div className="chip weather">
              <Icon name={sky === 'day' ? 'sun' : 'moon'} size={17} />
              <span><strong>27° · Jakarta</strong><small>{sky === 'day' ? 'Partly cloudy' : 'Clear sky'}</small></span>
            </div>
            <button className="round-btn" aria-label="Notifications"><Icon name="bell" size={19} /><i className="badge">2</i></button>
            <button className="avatar" aria-label="Profile">JM</button>
          </div>
        </header>

        <section className="hero">
          <div className={`hero-photo sky-${sky}`} style={{ '--ar': aspect, '--ay': room.alignY ?? 0.5, '--ax': room.alignX ?? 0.5, '--zoom': room.zoom ?? 1 } as CSSProperties}>
            <div className="stage" key={room.name}>
              <img
                className="layer base"
                src={src}
                alt={`${room.name} view`}
                onLoad={(e) => {
                  const img = e.currentTarget
                  if (img.naturalWidth) setAspects((cur) => ({ ...cur, [room.photo]: img.naturalWidth / img.naturalHeight }))
                }}
              />
              <img className="layer daylight" src={src} alt="" style={{ opacity: dayIn }} />
              <div className="layer night" style={{ opacity: (1 - dayIn) * 0.55 }} />

              <div className="layer lit ambient" style={{ opacity: ambient * 0.42 }}>
                <img src={src} alt="" />
                <span className="tint" style={{ background: `rgb(${color})` }} />
              </div>

              {room.lights.map((g) => {
                const l = getLight(room.name, g.id)
                const mask = g.lamps.map((lamp) => lampMask(lamp, aspect)).join(', ')
                return (
                  <div
                    key={g.id}
                    className="layer lit"
                    style={{ opacity: l.on ? 0.35 + 0.65 * (l.level / 100) : 0, maskImage: mask, WebkitMaskImage: mask }}
                  >
                    <img src={src} alt="" />
                    <span className="tint" style={{ background: `rgb(${g.color ?? color})` }} />
                  </div>
                )
              })}

              {(room.acUnit || room.curtains || room.blinds) && (
                <div className="room-fixtures" style={{ '--exp': fixtureExposure, '--warm': ambient, '--day': dayIn } as CSSProperties}>
                  {room.curtains && <Curtains windows={room.curtains} open={s.shade} swaying={!!room.acUnit && s.ac && s.mode !== 'dry'} />}
                  {room.blinds && <Blinds windows={room.blinds} open={s.shade} />}
                  {room.acUnit && <AcUnit unit={room.acUnit} on={s.ac} mode={s.mode} target={s.target} />}
                </div>
              )}

              {room.sprinklers && <Sprinklers heads={room.sprinklers} on={!!extras[`${room.name}:sprinkler`]} />}

              {room.garage && (
                <GarageDoors
                  photo={room.photo}
                  garage={room.garage}
                  open={Object.fromEntries(room.garage.doors.map((d) => [d.id, !!extras[`${room.name}:${d.id}`]]))}
                  dayIn={dayIn}
                  evCharging={evCharging}
                  nightOpacity={(1 - dayIn) * 0.55}
                  onStatus={(id, st) => setDoorStatus((cur) => ({ ...cur, [`${room.name}:${id}`]: st }))}
                />
              )}

              {room.tv?.screen && (
                <TvPlane key={s.tvSince} quad={room.tv.screen} on={s.tv} since={s.tvSince} paused={s.paused} />
              )}

              {room.lights.map((g) => {
                const l = getLight(room.name, g.id)
                return g.lamps.map((lamp, i) => {
                  const size = lamp.s ?? defaultFx[lamp.kind]
                  const style = {
                    left: `${lamp.x}%`, top: `${lamp.y}%`,
                    '--c': g.color ?? color,
                    '--size': `${size}%`,
                    '--beam': `${((lamp.r * 1.25) / Math.max(size, 0.5)) * 100}%`,
                    '--strip': `${lamp.r * 2}%`,
                    opacity: l.on ? 0.45 + 0.55 * (l.level / 100) : 0,
                  } as CSSProperties
                  return <span key={`${g.id}-${i}`} className={`fx fx-${lamp.kind}`} style={style}><i /></span>
                })
              })}

              {room.lights.map((g) => {
                const l = getLight(room.name, g.id)
                return g.lamps.map((lamp, i) => (
                  <button
                    key={`hit-${g.id}-${i}`}
                    className={`lamp-hit ${l.on ? 'on' : ''} ${lamp.x > 70 ? 'flip' : ''}`}
                    style={{ left: `${lamp.x}%`, top: `${lamp.y}%`, '--size': `${Math.max(lamp.s ?? defaultFx[lamp.kind], 2.4) * 1.3}%` } as CSSProperties}
                    onClick={() => setLight(room.name, g.id, { on: !l.on })}
                    aria-pressed={l.on}
                    aria-label={`${g.label}: ${l.on ? 'on' : 'off'}`}
                  >
                    <span className="lamp-tip"><strong>{g.label}</strong><small>{l.on ? `On · ${l.level}% — tap to turn off` : 'Off — tap to turn on'}</small></span>
                  </button>
                ))
              })}
            </div>

            <div className="pins">
              {room.name === 'Garage' && evOn && (
                <div className="ev-hud" style={{ '--x': 0.275, '--y': 0.455 } as CSSProperties}>
                  <EvBattery soc={ev.soc} limit={ev.limit} charging={evCharging} compact />
                  <span className="ev-hud-text">
                    <strong>{Math.floor(ev.soc)}%{evCharging && <i className="ev-dot" />}</strong>
                    <small>{evCharging ? `${evKw.toFixed(1)} kW · ${fmtHours(evHoursLeft(ev.soc, ev.limit))} left` : `Charged to ${ev.limit}%`}</small>
                  </span>
                </div>
              )}
              {room.ac && <Pin at={room.ac} icon="snow" label="Air conditioner" value={s.ac ? `${s.target}°C` : 'Off'} on={s.ac} tone="cool" onClick={() => update(room.name, { ac: !s.ac })} />}
              {room.tv && <Pin at={room.tv.pin} icon="tv" label="Smart TV" value={s.tv ? 'Netflix' : 'Off'} on={s.tv} tone="cool" onClick={() => setTv(room.name, !s.tv)} />}
              {room.shade && <Pin at={room.shade} icon="blinds" label={room.curtains ? 'Curtains' : 'Blinds'} value={s.shade === 0 ? 'Closed' : `${s.shade}% open`} on={s.shade > 0} tone="neutral" onClick={() => update(room.name, { shade: s.shade > 0 ? 0 : 100 })} />}
              {room.extras?.filter((x) => x.pin).map((x) => {
                const on = !!extras[`${room.name}:${x.id}`]
                return <Pin key={x.id} at={x.pin!} icon={x.icon} label={x.label} value={extraText(room.name, x, on)} on={on} tone="neutral" onClick={() => toggleExtra(`${room.name}:${x.id}`)} />
              })}
            </div>

            <div className="vignette" />

            <div className="hero-head">
              <span className="floor-label">{floors[room.floor].code} · {floors[room.floor].label}</span>
              <h2>{room.name}</h2>
              <div className="hero-stats">
                <span><Icon name="thermo" size={14} />{room.temp}°C</span>
                <span><Icon name="humidity" size={14} />{room.humidity}%</span>
                <span><Icon name="power" size={14} />{devicesOn} {devicesOn === 1 ? 'device' : 'devices'} on</span>
              </div>
            </div>

            <div className="sky-switch" role="radiogroup" aria-label="Time of day preview">
              {([['day', 'sun', 'Day'], ['evening', 'sunset', 'Evening'], ['night', 'moon', 'Night']] as [Sky, string, string][]).map(([id, icon, label]) => (
                <button key={id} role="radio" aria-checked={sky === id} className={sky === id ? 'active' : ''} onClick={() => setSky(id)}>
                  <Icon name={icon} size={15} /><span>{label}</span>
                </button>
              ))}
            </div>
            <div className="hero-hint"><Icon name="bulb" size={14} /> Tap a lamp in the photo to switch it</div>
          </div>
        </section>

        <section className="rooms">
          <div className="section-head">
            <h3>Rooms</h3>
            <div className="segmented" role="tablist" aria-label="Floors">
              {floors.map((f, i) => (
                <button
                  key={f.code}
                  role="tab"
                  aria-selected={floor === i}
                  className={floor === i ? 'active' : ''}
                  onClick={() => { setFloor(i); setSelected(rooms.find((r) => r.floor === i)!.name) }}
                >
                  <strong>{f.code}</strong> <span>{f.label}</span>
                </button>
              ))}
            </div>
          </div>
          <div className="room-strip">
            {floorRooms.map((r) => {
              const lit = roomLightsOn(r).length > 0
              return (
                <button key={r.name} className={`room-card ${selected === r.name ? 'active' : ''} ${lit ? 'lit' : ''}`} onClick={() => selectRoom(r.name)}>
                  <img src={photoUrl(r.photo, 360)} alt="" loading="lazy" style={{ filter: lit ? 'none' : 'brightness(.5) saturate(.6)' }} />
                  <span className="room-card-text">
                    <strong>{r.name}</strong>
                    <small>{roomSummary(r)}</small>
                  </span>
                  <i className="room-dot" />
                </button>
              )
            })}
          </div>
        </section>

        <section className="scenes">
          {scenes.map((sc) => (
            <button key={sc.name} className={`scene ${activeScene === sc.name ? 'active' : ''}`} onClick={() => applyScene(sc.name)}>
              <span className="scene-icon"><Icon name={sc.icon} size={19} /></span>
              <span><strong>{sc.name}</strong><small>{sc.desc}</small></span>
            </button>
          ))}
        </section>
      </main>

      <aside className="panel">
        <div className="panel-head">
          <div>
            <p className="eyebrow">Controlling</p>
            <h2>{room.name}</h2>
          </div>
          <button
            className={`master ${devicesOn > 0 ? 'on' : ''}`}
            aria-label={devicesOn > 0 ? 'Turn everything off' : 'Turn lights on'}
            onClick={() => {
              if (devicesOn > 0) home.roomOff(room.name)
              else setRoomLights(room.name, true)
            }}
          >
            <Icon name="power" size={20} />
          </button>
        </div>

        <div className={`card light-card ${anyOn ? 'on' : ''}`} style={{ '--c': color } as CSSProperties}>
          <div className="card-row">
            <span className="card-icon warm"><Icon name="bulb" size={19} /></span>
            <span className="card-title"><strong>Lighting</strong><small>{roomLightsOn(room).length} of {room.lights.length} on · {kelvin(s.warmth)}K</small></span>
            <Toggle on={anyOn} label="All lights" onChange={() => setRoomLights(room.name, !anyOn)} />
          </div>

          <div className="light-groups">
            {room.lights.map((g) => {
              const l = getLight(room.name, g.id)
              return (
                <div key={g.id} className={`light-group ${l.on ? 'on' : ''}`}>
                  <div className="lg-row">
                    <button className="lg-bulb" onClick={() => setLight(room.name, g.id, { on: !l.on })} aria-label={`Toggle ${g.label}`} style={g.color ? { '--c': g.color } as CSSProperties : undefined}>
                      <Icon name="bulb" size={16} />
                    </button>
                    <span className="lg-name"><strong>{g.label}</strong><small>{l.on ? `${l.level}%` : 'Off'} · {g.lamps.length} {g.lamps.length === 1 ? 'fixture' : 'fixtures'}</small></span>
                    <Toggle on={l.on} label={`${g.label} power`} onChange={() => setLight(room.name, g.id, { on: !l.on })} />
                  </div>
                  <Slider
                    label={`${g.label} brightness`} variant="bright" value={l.on ? l.level : 0}
                    onChange={(v) => setLight(room.name, g.id, { level: Math.max(v, 1), on: v > 0 })}
                  />
                </div>
              )
            })}
          </div>

          <div className="field">
            <div className="field-label"><span>Colour temperature</span><strong>{kelvin(s.warmth)}K</strong></div>
            <Slider label="Colour temperature" variant="kelvin" value={s.warmth} onChange={(v) => update(room.name, { warmth: v })} />
            <div className="field-scale"><span>Warm</span><span>Daylight</span></div>
          </div>
        </div>

        {room.ac && (
          <div className={`card climate-card ${s.ac ? 'on' : ''}`}>
            <div className="card-row">
              <span className="card-icon cool"><Icon name="snow" size={19} /></span>
              <span className="card-title"><strong>Climate</strong><small>{s.ac ? `${s.mode[0].toUpperCase()}${s.mode.slice(1)} · ${s.target}°C` : 'Off'}</small></span>
              <Toggle on={s.ac} label="Air conditioner power" onChange={() => update(room.name, { ac: !s.ac })} />
            </div>
            <div className="thermo-wrap">
              <button className="step" aria-label="Lower temperature" onClick={() => update(room.name, { target: Math.max(16, s.target - 1), ac: true })}><Icon name="minus" size={18} /></button>
              <Thermostat target={s.target} current={room.temp} on={s.ac} mode={s.mode} />
              <button className="step" aria-label="Raise temperature" onClick={() => update(room.name, { target: Math.min(30, s.target + 1), ac: true })}><Icon name="plus" size={18} /></button>
            </div>
            <div className="modes">
              {(['cool', 'auto', 'dry', 'fan'] as Mode[]).map((m) => (
                <button key={m} className={s.mode === m && s.ac ? 'active' : ''} onClick={() => update(room.name, { mode: m, ac: true })}>
                  <Icon name={m === 'cool' ? 'snow' : m === 'dry' ? 'drop' : m === 'fan' ? 'fan' : 'sun'} size={16} />
                  {m[0].toUpperCase() + m.slice(1)}
                </button>
              ))}
            </div>
          </div>
        )}

        {room.shade && (
          <div className="card">
            <div className="card-row">
              <span className="card-icon"><Icon name="blinds" size={19} /></span>
              <span className="card-title"><strong>{room.curtains ? 'Curtains' : 'Blinds'}</strong><small>{s.shade === 0 ? 'Closed' : s.shade === 100 ? 'Fully open' : `${s.shade}% open`}</small></span>
              <div className="mini-actions">
                <button onClick={() => update(room.name, { shade: 0 })} className={s.shade === 0 ? 'active' : ''}>Close</button>
                <button onClick={() => update(room.name, { shade: 100 })} className={s.shade === 100 ? 'active' : ''}>Open</button>
              </div>
            </div>
            <div className="field tight">
              <Slider label="Blind position" value={s.shade} onChange={(v) => update(room.name, { shade: v })} />
            </div>
          </div>
        )}

        {(room.tv || room.extras?.length) && (
          <div className="card list-card">
            {room.tv && (
              <div className="tv-card">
                <div className="card-row">
                  <span className={`card-icon ${s.tv ? 'netflix' : ''}`}><Icon name="tv" size={19} /></span>
                  <span className="card-title">
                    <strong>Smart TV</strong>
                    <small>{s.tv ? `Netflix · ${s.paused ? 'Paused' : 'Playing'}` : 'Standby'}</small>
                  </span>
                  <Toggle on={s.tv} label="TV power" onChange={() => setTv(room.name, !s.tv)} />
                </div>
                <TvScreen key={`p-${room.name}-${s.tvSince}`} variant="preview" on={s.tv} since={s.tvSince} paused={s.paused} />
                <div className="tv-controls">
                  <button disabled={!s.tv} onClick={() => update(room.name, { paused: !s.paused })} aria-label={s.paused ? 'Play' : 'Pause'}>
                    {s.paused ? '▶' : '❚❚'}
                  </button>
                  <span><b>{show.title}</b><small>{show.episode}</small></span>
                </div>
              </div>
            )}
            {room.extras?.map((x) => {
              const key = `${room.name}:${x.id}`
              const on = !!extras[key]
              if (room.name === 'Garage' && x.id === 'ev') {
                return (
                  <EvCard
                    key={x.id} ev={ev} on={on} power={evKw}
                    onToggle={() => toggleExtra(key)}
                    onLimit={setEvLimit}
                  />
                )
              }
              return (
                <div className="card-row" key={x.id}>
                  <span className={`card-icon ${on ? 'cool' : ''}`}><Icon name={x.icon} size={19} /></span>
                  <span className="card-title"><strong>{x.label}</strong><small>{extraText(room.name, x, on)}{on && x.watts > 0 ? ` · ${x.watts >= 1000 ? `${(x.watts / 1000).toFixed(1)} kW` : `${x.watts} W`}` : ''}</small></span>
                  <Toggle on={on} label={`${x.label} power`} onChange={() => toggleExtra(key)} />
                </div>
              )
            })}
          </div>
        )}

        <div className="summary">
          <div><small>Lights on</small><strong>{lightsOnTotal}<span>/{lightGroupsTotal}</span></strong></div>
          <div><small>Climate zones</small><strong>{rooms.filter((r) => states[r.name].ac).length}<span> active</span></strong></div>
          <div><small>Power now</small><strong>{(energy / 1000).toFixed(1)}<span> kW</span></strong></div>
        </div>
      </aside>
      </>}
    </div>
  )
}

function Pin({ at, icon, label, value, on, tone, onClick }: {
  at: Pt; icon: string; label: string; value: string; on: boolean; tone: 'warm' | 'cool' | 'neutral'; onClick: () => void
}) {
  return (
    <button
      className={`pin ${tone} ${on ? 'on' : ''} ${at[0] > 70 ? 'flip' : ''}`}
      style={{ '--x': at[0] / 100, '--y': at[1] / 100 } as CSSProperties}
      onClick={onClick}
      aria-pressed={on}
      aria-label={`${label}: ${value}`}
    >
      <span className="pin-dot"><Icon name={icon} size={16} /></span>
      <span className="pin-label"><strong>{label}</strong><small>{value}</small></span>
    </button>
  )
}

export default App
