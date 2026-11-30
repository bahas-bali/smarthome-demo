import { useEffect, useMemo, useState, useSyncExternalStore } from 'react'
import {
  BASE_LOAD_W, EV, WATTS_PER_LAMP, evPower, initialExtras, initialLights, initialStates, lightKey, rooms,
} from './data'
import type { EvState, Extra, LightState, Room, RoomState } from './data'

/**
 * One home, many dashboards: device state lives in this module so every dashboard
 * shows (and changes) the same house. Switching dashboards keeps lights, climate and EV as they were.
 */
type HomeData = {
  states: Record<string, RoomState>
  lights: Record<string, LightState>
  extras: Record<string, boolean>
  activeScene: string
  ev: EvState
}

let data: HomeData | null = null
const listeners = new Set<() => void>()
let ticker = 0

const read = (): HomeData =>
  (data ??= {
    states: { ...initialStates },
    lights: { ...initialLights },
    extras: { ...initialExtras },
    activeScene: '',
    ev: { soc: 38, limit: 90, added: 0 },
  })

function write(fn: (d: HomeData) => HomeData) {
  data = fn(read())
  listeners.forEach((l) => l())
}

/** EV charging runs on one shared clock while any dashboard is open. */
function tick() {
  const d = read()
  if (!d.extras['Garage:ev'] || d.ev.soc >= d.ev.limit) return
  const kwh = (evPower(d.ev.soc) * EV.demoSpeed) / 3600
  const soc = Math.min(d.ev.limit, d.ev.soc + (kwh / EV.capacity) * 100)
  write((cur) => ({ ...cur, ev: { ...cur.ev, soc, added: cur.ev.added + kwh } }))
}

function subscribe(l: () => void) {
  listeners.add(l)
  if (!ticker) ticker = window.setInterval(tick, 1000)
  return () => {
    listeners.delete(l)
    if (!listeners.size) { window.clearInterval(ticker); ticker = 0 }
  }
}

export const sceneFocus: Record<string, string> = {
  Arrival: 'Entryway', Relax: 'Living', Cinema: 'Media Room', 'Good Night': 'Front Garden', Away: 'Front Garden',
}

const actions = {
  update(name: string, patch: Partial<RoomState>) {
    write((d) => ({ ...d, activeScene: '', states: { ...d.states, [name]: { ...d.states[name], ...patch } } }))
  },
  setLight(roomName: string, id: string, patch: Partial<LightState>) {
    const k = lightKey(roomName, id)
    write((d) => ({ ...d, activeScene: '', lights: { ...d.lights, [k]: { ...d.lights[k], ...patch } } }))
  },
  setRoomLights(roomName: string, on: boolean) {
    const r = rooms.find((x) => x.name === roomName)
    if (!r) return
    write((d) => {
      const lights = { ...d.lights }
      r.lights.forEach((g) => { const k = lightKey(roomName, g.id); lights[k] = { ...lights[k], on } })
      return { ...d, activeScene: '', lights }
    })
  },
  setTv(name: string, on: boolean) {
    actions.update(name, on ? { tv: true, tvSince: Date.now(), paused: false } : { tv: false, paused: false })
  },
  toggleExtra(key: string) {
    write((d) => ({ ...d, activeScene: '', extras: { ...d.extras, [key]: !d.extras[key] } }))
  },
  setExtras(fn: (cur: Record<string, boolean>) => Record<string, boolean>) {
    write((d) => ({ ...d, activeScene: '', extras: fn(d.extras) }))
  },
  setEvLimit(limit: number) {
    write((d) => ({ ...d, ev: { ...d.ev, limit } }))
  },
  /** Everything in the room off (the front door lock is left as it is). */
  roomOff(roomName: string) {
    const r = rooms.find((x) => x.name === roomName)
    if (!r) return
    actions.setRoomLights(roomName, false)
    actions.update(roomName, { ac: false, tv: false })
    actions.setExtras((cur) => {
      const next = { ...cur }
      r.extras?.forEach((x) => { if (x.id !== 'lock') next[`${roomName}:${x.id}`] = false })
      return next
    })
  },
  /** Applies a scene and returns the room it is centred on. */
  applyScene(name: string): string {
    const lit: Record<string, number> = {}
    const roomPatch: Record<string, Partial<RoomState>> = {}
    let allOff = false
    const d = read()
    if (name === 'Arrival') {
      ;['Front Garden', 'Garage', 'Entryway', 'Living', 'Kitchen'].forEach((r) => { lit[r] = 85 })
      roomPatch.Living = { ac: true, target: 24, shade: 50, warmth: 25 }
    } else if (name === 'Relax') {
      ;['Living', 'Dining', 'Family Room', 'Master Bedroom'].forEach((r) => { lit[r] = 40; roomPatch[r] = { warmth: 0, shade: 25 } })
    } else if (name === 'Cinema') {
      lit['Media Room'] = 8
      lit['Stair Hall'] = 15
      const media = d.states['Media Room']
      roomPatch['Media Room'] = { warmth: 0, tv: true, tvSince: media.tv ? media.tvSince : Date.now(), paused: false, shade: 0, ac: true, target: 22 }
    } else if (name === 'Good Night') {
      allOff = true
      lit['Stair Hall'] = 10
      lit['Front Garden'] = 35
      roomPatch['Master Bedroom'] = { ac: true, target: 25, mode: 'auto' }
    } else if (name === 'Away') {
      allOff = true
    }
    const lights = { ...d.lights }
    rooms.forEach((r) => r.lights.forEach((g) => {
      const k = lightKey(r.name, g.id)
      if (lit[r.name] !== undefined) lights[k] = { on: true, level: lit[r.name] }
      else if (allOff || name === 'Cinema') lights[k] = { ...lights[k], on: false }
    }))
    const states = { ...d.states }
    rooms.forEach((r) => {
      if (allOff) states[r.name] = { ...states[r.name], tv: false, shade: 0, ...(name === 'Away' ? { ac: false } : {}) }
      if (roomPatch[r.name]) states[r.name] = { ...states[r.name], ...roomPatch[r.name] }
    })
    const extras = { ...d.extras }
    if (name === 'Arrival') {
      extras['Entryway:lock'] = false
      extras['Garage:door'] = true
    }
    if (allOff) {
      Object.keys(extras).forEach((k) => { extras[k] = false })
      extras['Entryway:lock'] = true
    }
    write(() => ({ ...d, lights, states, extras, activeScene: name }))
    return sceneFocus[name]
  },
}

export type Loads = { lighting: number; climate: number; media: number; outdoor: number; ev: number; base: number }

export function useHome() {
  const d = useSyncExternalStore(subscribe, read, read)
  const { states, lights, extras, ev } = d
  const evOn = !!extras['Garage:ev']
  const evCharging = evOn && ev.soc < ev.limit
  const evKw = evCharging ? evPower(ev.soc) : 0

  /** Live load per category, in watts. "Always-on" covers the fridge, network gear and standby loads. */
  const loads = useMemo<Loads>(() => {
    const w = { lighting: 0, climate: 0, media: 0, outdoor: 0, ev: 0, base: BASE_LOAD_W }
    rooms.forEach((r) => {
      const st = states[r.name]
      r.lights.forEach((g) => {
        const l = lights[lightKey(r.name, g.id)]
        if (l.on) w.lighting += g.lamps.length * WATTS_PER_LAMP * (l.level / 100)
      })
      if (st.ac) w.climate += st.mode === 'fan' ? 60 : 850
      if (st.tv) w.media += 140
      r.extras?.forEach((x) => {
        if (!extras[`${r.name}:${x.id}`]) return
        if (r.name === 'Garage' && x.id === 'ev') w.ev += evKw * 1000
        else if (x.id === 'audio') w.media += x.watts
        else if (x.id === 'hood') w.base += x.watts
        else w.outdoor += x.watts
      })
    })
    return w
  }, [states, lights, extras, evKw])
  const energy = loads.lighting + loads.climate + loads.media + loads.outdoor + loads.ev + loads.base

  const getLight = (roomName: string, id: string) => lights[lightKey(roomName, id)]
  const roomLightsOn = (r: Room) => r.lights.filter((g) => lights[lightKey(r.name, g.id)].on)
  const isOn = (roomName: string, id: string) => !!extras[`${roomName}:${id}`]
  /** Lights, climate, TV and extras that are running in the room (the door lock doesn't count). */
  const devicesOn = (r: Room) => {
    const st = states[r.name]
    return roomLightsOn(r).length + (r.ac && st.ac ? 1 : 0) + (r.tv && st.tv ? 1 : 0) +
      (r.extras ?? []).filter((x) => x.id !== 'lock' && extras[`${r.name}:${x.id}`]).length
  }
  /** Room power in watts, matching the categories in `loads`. */
  const roomWatts = (r: Room) => {
    const st = states[r.name]
    let w = 0
    r.lights.forEach((g) => { const l = getLight(r.name, g.id); if (l.on) w += g.lamps.length * WATTS_PER_LAMP * (l.level / 100) })
    if (st.ac) w += st.mode === 'fan' ? 60 : 850
    if (st.tv) w += 140
    r.extras?.forEach((x) => {
      if (!extras[`${r.name}:${x.id}`]) return
      w += r.name === 'Garage' && x.id === 'ev' ? evKw * 1000 : x.watts
    })
    return w
  }
  const extraText = (roomName: string, x: Extra, on: boolean) => {
    if (roomName === 'Garage' && x.id === 'ev' && on) return ev.soc >= ev.limit ? `Charged ${ev.limit}%` : `${Math.floor(ev.soc)}% · ${evPower(ev.soc).toFixed(1)} kW`
    return on ? (x.onText ?? 'On') : (x.offText ?? 'Off')
  }

  const lightsOnTotal = rooms.reduce((n, r) => n + roomLightsOn(r).length, 0)
  const lightGroupsTotal = rooms.reduce((n, r) => n + r.lights.length, 0)
  const garageOpen = !!extras['Garage:door'] || !!extras['Garage:door2']
  const secured = !!extras['Entryway:lock'] && !garageOpen
  const climateOn = rooms.filter((r) => states[r.name].ac).length

  return {
    ...d, ...actions,
    evOn, evCharging, evKw, loads, energy,
    getLight, roomLightsOn, isOn, devicesOn, roomWatts, extraText,
    lightsOnTotal, lightGroupsTotal, garageOpen, secured, climateOn,
  }
}

export type Home = ReturnType<typeof useHome>

export function useNow(ms = 20_000) {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), ms)
    return () => window.clearInterval(id)
  }, [ms])
  return now
}

export const greetingFor = (hour: number) => (hour < 11 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening')
