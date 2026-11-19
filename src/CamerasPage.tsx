import { useEffect, useState } from 'react'
import type { CSSProperties } from 'react'
import { Icon } from './App'
import './CamerasPage.css'

type Cam = {
  id: string
  name: string
  zone: string
  photo: string
  focus: string
  outdoor: boolean
  /** A periodic motion event drawn as a tracking box (photo-relative %). */
  motion?: { label: string; box: [number, number, number, number]; drift: [number, number] }
}

const cams: Cam[] = [
  { id: 'cam1', name: 'Front Gate', zone: 'Outdoor · LT1', photo: '1600585154340-be6161a56a0c', focus: '40% 70%', outdoor: true,
    motion: { label: 'Person', box: [30, 46, 7, 26], drift: [18, 4] } },
  { id: 'cam2', name: 'Driveway', zone: 'Outdoor · LT1', photo: '1605276374104-dee2a0ed3cd6', focus: '30% 72%', outdoor: true,
    motion: { label: 'Vehicle', box: [12, 64, 26, 20], drift: [10, 0] } },
  { id: 'cam3', name: 'Front Door', zone: 'Entryway · LT1', photo: '1513694203232-719a280e022f', focus: '50% 50%', outdoor: false },
  { id: 'cam4', name: 'Pool Deck', zone: 'Outdoor · LT1', photo: '1600596542815-ffad4c1539a9', focus: '50% 75%', outdoor: true },
  { id: 'cam5', name: 'Garage', zone: 'Garage · LT1', photo: '1590362891991-f776e747a588', focus: '50% 60%', outdoor: false },
  { id: 'cam6', name: 'Living Room', zone: 'Living · LT1', photo: '1600121848594-d8644e57abab', focus: '50% 55%', outdoor: false },
  { id: 'cam7', name: 'Stair Hall', zone: 'Hall · LT2', photo: '1600573472550-8090b5e0745e', focus: '50% 60%', outdoor: false },
  { id: 'cam8', name: 'Rooftop', zone: 'Terrace · LT3', photo: '1571003123894-1f0594d2b5d9', focus: '50% 55%', outdoor: true,
    motion: { label: 'Motion', box: [58, 52, 12, 18], drift: [-8, 2] } },
]

const camUrl = (id: string, w: number) => `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=${w}&q=75`

function useClock() {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000)
    return () => window.clearInterval(id)
  }, [])
  return now
}

const stamp = (d: Date) =>
  `${d.toLocaleDateString('en-GB', { day: '2-digit', month: '2-digit', year: 'numeric' })} ${d.toLocaleTimeString('en-GB')}`

export default function CamerasPage() {
  const now = useClock()
  const [open, setOpen] = useState<Cam | null>(null)
  const [night, setNight] = useState(() => { const h = new Date().getHours(); return h >= 18 || h < 6 })
  const [ptz, setPtz] = useState({ x: 0, y: 0, z: 1 })

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(null) }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])

  const events = [
    { cam: 'Front Gate', what: 'Person detected', ago: 2, tone: 'warn' },
    { cam: 'Driveway', what: 'Vehicle arrived', ago: 14, tone: 'info' },
    { cam: 'Rooftop', what: 'Motion', ago: 37, tone: 'info' },
    { cam: 'Front Door', what: 'Door unlocked', ago: 52, tone: 'info' },
    { cam: 'Pool Deck', what: 'Motion', ago: 96, tone: 'info' },
  ]

  return (
    <main className="cams-page">
      <header className="cams-head">
        <div>
          <p>{cams.length} cameras · 4K · H.265 · 30 days on NVR</p>
          <h1>Cameras</h1>
        </div>
        <div className="cams-tools">
          <span className="cams-status"><i /> {cams.length}/{cams.length} online</span>
          <span className="cams-status rec"><i /> Recording</span>
          <div className="segmented" role="radiogroup" aria-label="Image mode">
            <button role="radio" aria-checked={!night} className={!night ? 'active' : ''} onClick={() => setNight(false)}><Icon name="sun" size={14} /> Colour</button>
            <button role="radio" aria-checked={night} className={night ? 'active' : ''} onClick={() => setNight(true)}><Icon name="moon" size={14} /> Night IR</button>
          </div>
        </div>
      </header>

      <section className="cams-grid">
        {cams.map((c, i) => (
          <button key={c.id} className="cam-tile" onClick={() => { setOpen(c); setPtz({ x: 0, y: 0, z: 1 }) }} aria-label={`Open ${c.name} camera`}>
            <Feed cam={c} night={night} now={now} index={i} />
          </button>
        ))}
      </section>

      <section className="cams-events">
        <div className="cams-events-head"><Icon name="bell" size={16} /><strong>Recent events</strong><small>AI detection · last 2 hours</small></div>
        <div className="cams-events-list">
          {events.map((e, i) => {
            const cam = cams.find((c) => c.name === e.cam)!
            return (
              <button key={i} className={`cam-event ${e.tone}`} onClick={() => setOpen(cam)}>
                <span className="ce-thumb"><img src={camUrl(cam.photo, 240)} alt="" style={{ objectPosition: cam.focus }} /></span>
                <span className="ce-text"><strong>{e.what}</strong><small>{e.cam} · {e.ago < 60 ? `${e.ago} min ago` : `${Math.floor(e.ago / 60)} h ${e.ago % 60} min ago`}</small></span>
              </button>
            )
          })}
        </div>
      </section>

      {open && (
        <div className="cam-modal" role="dialog" aria-modal="true" aria-label={`${open.name} live view`} onClick={() => setOpen(null)}>
          <div className="cam-modal-box" onClick={(e) => e.stopPropagation()}>
            <div className="cam-modal-view">
              <Feed cam={open} night={night} now={now} index={0} big ptz={ptz} />
            </div>
            <div className="cam-modal-bar">
              <div className="cmb-title"><strong>{open.name}</strong><small>{open.zone} · 3840×2160 · 30 fps</small></div>
              <div className="ptz" aria-label="Pan and tilt">
                <button aria-label="Pan up" onClick={() => setPtz((p) => ({ ...p, y: Math.max(-1, p.y - 0.25) }))}>▲</button>
                <button aria-label="Pan left" onClick={() => setPtz((p) => ({ ...p, x: Math.max(-1, p.x - 0.25) }))}>◀</button>
                <button aria-label="Centre" onClick={() => setPtz({ x: 0, y: 0, z: 1 })}>●</button>
                <button aria-label="Pan right" onClick={() => setPtz((p) => ({ ...p, x: Math.min(1, p.x + 0.25) }))}>▶</button>
                <button aria-label="Pan down" onClick={() => setPtz((p) => ({ ...p, y: Math.min(1, p.y + 0.25) }))}>▼</button>
              </div>
              <div className="zoom">
                <button aria-label="Zoom out" onClick={() => setPtz((p) => ({ ...p, z: Math.max(1, +(p.z - 0.25).toFixed(2)) }))}><Icon name="minus" size={16} /></button>
                <span>{ptz.z.toFixed(1)}×</span>
                <button aria-label="Zoom in" onClick={() => setPtz((p) => ({ ...p, z: Math.min(3, +(p.z + 0.25).toFixed(2)) }))}><Icon name="plus" size={16} /></button>
              </div>
              <button className="cmb-close" onClick={() => setOpen(null)}>Close <kbd>Esc</kbd></button>
            </div>
          </div>
        </div>
      )}
    </main>
  )
}

function Feed({ cam, night, now, index, big, ptz }: {
  cam: Cam; night: boolean; now: Date; index: number; big?: boolean; ptz?: { x: number; y: number; z: number }
}) {
  const z = ptz?.z ?? 1
  const style = {
    '--i': index,
    objectPosition: cam.focus,
    transform: ptz ? `scale(${z * 1.06}) translate(${(-ptz.x * 12) / z}%, ${(-ptz.y * 12) / z}%)` : undefined,
  } as CSSProperties
  return (
    <div className={`feed ${night ? 'ir' : ''} ${big ? 'big' : ''}`}>
      <img src={camUrl(cam.photo, big ? 1800 : 700)} alt={`${cam.name} live feed`} style={style} className={ptz ? 'ptz' : ''} />
      <span className="feed-noise" />
      <span className="feed-scan" />
      {cam.motion && (
        <span
          className="feed-motion"
          style={{
            left: `${cam.motion.box[0]}%`, top: `${cam.motion.box[1]}%`, width: `${cam.motion.box[2]}%`, height: `${cam.motion.box[3]}%`,
            '--dx': `${cam.motion.drift[0] * 10}%`, '--dy': `${cam.motion.drift[1] * 10}%`, '--d': `${-index * 1.7}s`,
          } as CSSProperties}
        >
          <b>{cam.motion.label} · {88 + index}%</b>
        </span>
      )}
      <span className="feed-top">
        <span className="feed-rec"><i />REC</span>
        <span className="feed-name">{cam.name}</span>
      </span>
      <span className="feed-time">{stamp(now)}</span>
      <span className="feed-meta">{night ? 'IR' : 'COLOR'} · CAM {String(index + 1).padStart(2, '0')}</span>
      {!big && <span className="feed-expand"><Icon name="plus" size={14} /></span>}
    </div>
  )
}
