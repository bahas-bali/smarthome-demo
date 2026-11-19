import { useEffect, useMemo, useState } from 'react'
import type { CSSProperties, ReactNode } from 'react'
import './App.css'

type Pt = [number, number]

type LampKind = 'shade' | 'bulb' | 'spot' | 'pendant' | 'window' | 'uplight' | 'pool' | 'wall' | 'strip'

/** x / y are percentages of the photo itself (not of the viewport); r is the light-pool radius in % of photo width. */
type Lamp = { x: number; y: number; r: number; kind: LampKind; s?: number }

type LightGroup = { id: string; label: string; lamps: Lamp[]; weight: number; color?: string }

type Extra = {
  id: string
  label: string
  icon: string
  pin?: Pt
  watts: number
  onText?: string
  offText?: string
}

type Room = {
  name: string
  floor: number
  photo: string
  alignY?: number
  outdoor?: boolean
  temp: number
  humidity: number
  lights: LightGroup[]
  ac?: Pt
  tv?: { pin: Pt; screen?: [number, number, number, number] }
  shade?: Pt
  extras?: Extra[]
}

type Mode = 'cool' | 'auto' | 'dry' | 'fan'
type Sky = 'day' | 'evening' | 'night'

type RoomState = { warmth: number; shade: number; ac: boolean; target: number; mode: Mode; tv: boolean }
type LightState = { on: boolean; level: number }

const photoUrl = (id: string, w: number) =>
  `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=${w}&q=${w > 600 ? 85 : 70}`

const floors = [
  { code: 'LT1', label: 'Ground floor' },
  { code: 'LT2', label: 'Second floor' },
  { code: 'LT3', label: 'Top floor' },
]

const POOL_COLOR = '110, 225, 255'

const rooms: Room[] = [
  {
    name: 'Front Garden', floor: 0, photo: '1600585154340-be6161a56a0c', outdoor: true, temp: 25, humidity: 71,
    lights: [
      {
        id: 'facade', label: 'Facade & interior', weight: 0.6, lamps: [
          { x: 33.5, y: 30.5, r: 6, kind: 'spot' }, { x: 37, y: 30.5, r: 6, kind: 'spot' },
          { x: 59, y: 58, r: 17, kind: 'window', s: 14 }, { x: 29, y: 63, r: 8, kind: 'window', s: 7 },
          { x: 13.5, y: 67, r: 5, kind: 'window', s: 4 },
        ],
      },
      { id: 'tree', label: 'Tree uplight', weight: 0.25, lamps: [{ x: 41, y: 73, r: 11, kind: 'uplight' }] },
      {
        id: 'path', label: 'Path lights', weight: 0.15, lamps: [
          { x: 84, y: 86, r: 5, kind: 'wall' }, { x: 91, y: 80, r: 5, kind: 'wall' }, { x: 77, y: 91, r: 5, kind: 'wall' },
        ],
      },
    ],
    extras: [{ id: 'sprinkler', label: 'Sprinklers', icon: 'drop', pin: [60, 90], watts: 45, onText: 'Watering', offText: 'Idle' }],
  },
  {
    name: 'Garage', floor: 0, photo: '1600047509807-ba8f99d2cdde', outdoor: true, temp: 27, humidity: 64, alignY: 0.6,
    lights: [
      { id: 'porch', label: 'Porch lights', weight: 0.6, lamps: [{ x: 17.2, y: 54.6, r: 8, kind: 'wall' }, { x: 30, y: 49.6, r: 9, kind: 'spot' }] },
      { id: 'hall', label: 'Hallway', weight: 0.4, lamps: [{ x: 42, y: 62, r: 12, kind: 'window', s: 10 }] },
    ],
    extras: [
      { id: 'door', label: 'Garage door', icon: 'garage', pin: [4, 50], watts: 0, onText: 'Open', offText: 'Closed' },
      { id: 'ev', label: 'EV charger', icon: 'bolt', watts: 7400, onText: 'Charging', offText: 'Idle' },
    ],
  },
  {
    name: 'Entryway', floor: 0, photo: '1513694203232-719a280e022f', temp: 24, humidity: 55,
    lights: [{ id: 'floor', label: 'Floor lamp', weight: 1, lamps: [{ x: 82.6, y: 41.5, r: 20, kind: 'pendant', s: 2.8 }] }],
    extras: [{ id: 'lock', label: 'Front door', icon: 'lock', pin: [6, 52], watts: 0, onText: 'Locked', offText: 'Unlocked' }],
  },
  {
    name: 'Living', floor: 0, photo: '1600121848594-d8644e57abab', temp: 24, humidity: 52,
    lights: [{ id: 'pendant', label: 'Drum pendant', weight: 1, lamps: [{ x: 43.7, y: 24.5, r: 30, kind: 'shade', s: 8 }] }],
    ac: [9, 12], shade: [25.5, 36], tv: { pin: [81, 47], screen: [76.2, 43.5, 86.3, 59.5] },
    extras: [{ id: 'audio', label: 'Sonos speakers', icon: 'music', watts: 40, onText: 'Jazz · Playing', offText: 'Off' }],
  },
  {
    name: 'Kitchen', floor: 0, photo: '1600585152220-90363fe7e115', temp: 25, humidity: 50,
    lights: [
      {
        id: 'pendants', label: 'Island pendants', weight: 0.6, lamps: [
          { x: 34.5, y: 32.2, r: 12, kind: 'pendant' }, { x: 48.2, y: 32.2, r: 12, kind: 'pendant' }, { x: 61.8, y: 32.2, r: 12, kind: 'pendant' },
        ],
      },
      { id: 'under', label: 'Under-cabinet strip', weight: 0.2, lamps: [{ x: 44, y: 37.5, r: 21, kind: 'strip' }] },
      { id: 'down', label: 'Downlights', weight: 0.2, lamps: [{ x: 18.6, y: 13, r: 9, kind: 'spot' }, { x: 71, y: 13, r: 9, kind: 'spot' }] },
    ],
    ac: [90, 26],
    extras: [{ id: 'hood', label: 'Range hood', icon: 'fan', watts: 180, onText: 'Running', offText: 'Off' }],
  },
  {
    name: 'Dining', floor: 0, photo: '1617806118233-18e1de247200', temp: 24, humidity: 53,
    lights: [
      {
        id: 'chandelier', label: 'Globe chandelier', weight: 0.6, lamps: [
          { x: 42.5, y: 22.5, r: 10, kind: 'bulb' }, { x: 49.6, y: 21, r: 10, kind: 'bulb' }, { x: 56.5, y: 22.5, r: 10, kind: 'bulb' },
        ],
      },
      { id: 'floor', label: 'Floor lamp', weight: 0.25, lamps: [{ x: 26.3, y: 31, r: 12, kind: 'shade', s: 5 }] },
      { id: 'wall', label: 'Wall pendants', weight: 0.15, lamps: [{ x: 63.4, y: 33.5, r: 7, kind: 'pendant' }] },
    ],
    ac: [82, 10], shade: [4, 42],
  },
  {
    name: 'Pool', floor: 0, photo: '1600596542815-ffad4c1539a9', outdoor: true, temp: 28, humidity: 68, alignY: 0.8,
    lights: [
      { id: 'pool', label: 'Underwater lights', weight: 0.6, color: POOL_COLOR, lamps: [{ x: 40, y: 73, r: 24, kind: 'pool', s: 22 }, { x: 72, y: 79, r: 24, kind: 'pool', s: 22 }] },
      { id: 'wall', label: 'Wall sconces', weight: 0.4, lamps: [{ x: 43.7, y: 50.7, r: 6, kind: 'wall' }, { x: 72.1, y: 49, r: 6, kind: 'wall' }, { x: 33.5, y: 51.5, r: 5, kind: 'wall' }] },
    ],
    extras: [
      { id: 'pump', label: 'Filter pump', icon: 'drop', pin: [12, 60], watts: 750, onText: 'Running', offText: 'Off' },
      { id: 'heater', label: 'Pool heater', icon: 'flame', watts: 3500, onText: '29° target', offText: 'Off' },
    ],
  },
  {
    name: 'Master Bedroom', floor: 0, photo: '1505693416388-ac5ce068fe85', temp: 23, humidity: 50, alignY: 0.3,
    lights: [{ id: 'bedside', label: 'Bedside lamps', weight: 1, lamps: [{ x: 13.4, y: 18, r: 17, kind: 'shade', s: 7 }, { x: 63.8, y: 18.5, r: 17, kind: 'shade', s: 7 }] }],
    ac: [40, 6], shade: [90, 16],
  },
  {
    name: 'Guest Bedroom', floor: 0, photo: '1522771739844-6a9f6d5f14af', temp: 23, humidity: 51,
    lights: [{ id: 'edison', label: 'Edison table lamp', weight: 1, lamps: [{ x: 67.4, y: 39.5, r: 24, kind: 'bulb', s: 2.6 }] }],
    ac: [30, 12],
  },
  {
    name: 'Stair Hall', floor: 1, photo: '1600573472550-8090b5e0745e', temp: 25, humidity: 56, alignY: 0,
    lights: [{
      id: 'globes', label: 'Glass globe pendants', weight: 1, lamps: [
        { x: 45.2, y: 3, r: 13, kind: 'bulb', s: 3.4 }, { x: 60.5, y: 1, r: 11, kind: 'bulb', s: 3 }, { x: 72.6, y: 3, r: 13, kind: 'bulb', s: 3.4 }, { x: 96.5, y: 1.5, r: 10, kind: 'bulb', s: 3 },
      ],
    }],
    shade: [16, 40],
  },
  {
    name: 'Bedroom 3', floor: 1, photo: '1595526114035-0d45ed16cfbf', temp: 23, humidity: 49, alignY: 0.15,
    lights: [
      { id: 'ceiling', label: 'Ceiling light', weight: 0.6, lamps: [{ x: 48.6, y: 4, r: 30, kind: 'shade', s: 9 }] },
      { id: 'lamps', label: 'Bedside lamps', weight: 0.4, lamps: [{ x: 14.8, y: 52, r: 12, kind: 'shade', s: 6 }, { x: 45.3, y: 51.5, r: 10, kind: 'shade', s: 5 }] },
    ],
    ac: [24, 18], shade: [71, 42],
  },
  {
    name: 'Bedroom 4', floor: 1, photo: '1631049307264-da0ec9d70304', temp: 23, humidity: 50,
    lights: [
      { id: 'lamps', label: 'Table lamps', weight: 1, lamps: [{ x: 86.9, y: 45, r: 18, kind: 'shade', s: 9 }, { x: 49.6, y: 48.5, r: 9, kind: 'shade', s: 4 }] },
    ],
    ac: [52, 9], shade: [29, 42], tv: { pin: [6, 33] },
  },
  {
    name: 'Media Room', floor: 1, photo: '1598928506311-c55ded91a20c', temp: 22, humidity: 48,
    lights: [
      {
        id: 'down', label: 'Recessed lights', weight: 0.6, lamps: [
          { x: 31.3, y: 12.7, r: 9, kind: 'spot' }, { x: 48.6, y: 13.3, r: 9, kind: 'spot' }, { x: 72, y: 12.2, r: 9, kind: 'spot' },
          { x: 40, y: 21.7, r: 9, kind: 'spot' }, { x: 57.3, y: 21.7, r: 9, kind: 'spot' },
        ],
      },
      { id: 'lamps', label: 'Table lamps', weight: 0.4, lamps: [{ x: 9.3, y: 49.5, r: 11, kind: 'shade', s: 6 }, { x: 29.3, y: 49.5, r: 8, kind: 'shade', s: 4 }] },
    ],
    ac: [16.5, 23], shade: [91, 38], tv: { pin: [49.3, 34], screen: [42.6, 37.2, 56.2, 47.8] },
  },
  {
    name: 'Family Room', floor: 1, photo: '1618221195710-dd6b41faaea6', temp: 24, humidity: 52,
    lights: [{ id: 'arc', label: 'Arc floor lamp', weight: 1, lamps: [{ x: 62.6, y: 43, r: 20, kind: 'pendant', s: 3 }] }],
    ac: [40, 12], shade: [89, 40],
  },
  {
    name: 'Home Office', floor: 2, photo: '1524758631624-e2822e304c36', temp: 23, humidity: 47,
    lights: [{ id: 'floor', label: 'Floor lamps', weight: 1, lamps: [{ x: 42.4, y: 21, r: 17, kind: 'pendant', s: 3 }, { x: 67.4, y: 33, r: 15, kind: 'pendant', s: 2.6 }] }],
    ac: [9.5, 6], shade: [92, 30],
  },
  {
    name: 'Gym', floor: 2, photo: '1571902943202-507ec2618e8f', temp: 21, humidity: 45, alignY: 0.12,
    lights: [{
      id: 'ceiling', label: 'Track spotlights', weight: 1, lamps: [
        { x: 22, y: 9, r: 12, kind: 'spot' }, { x: 42, y: 8, r: 12, kind: 'spot' }, { x: 57, y: 9.5, r: 12, kind: 'spot' }, { x: 80, y: 10, r: 12, kind: 'spot' },
      ],
    }],
    ac: [68.7, 15.7], shade: [36, 22],
    extras: [{ id: 'audio', label: 'Sound system', icon: 'music', watts: 120, onText: 'Playing', offText: 'Off' }],
  },
  {
    name: 'Rooftop', floor: 2, photo: '1571003123894-1f0594d2b5d9', outdoor: true, temp: 26, humidity: 70, alignY: 0.45,
    lights: [
      { id: 'cabana', label: 'Cabana lights', weight: 0.6, lamps: [{ x: 39.7, y: 45, r: 12, kind: 'bulb', s: 3 }, { x: 64, y: 47, r: 8, kind: 'bulb', s: 2 }] },
      { id: 'palm', label: 'Palm uplights', weight: 0.4, lamps: [{ x: 91.8, y: 30, r: 12, kind: 'uplight' }] },
    ],
    extras: [
      { id: 'audio', label: 'Outdoor speakers', icon: 'music', watts: 90, onText: 'Playing', offText: 'Off' },
      { id: 'fire', label: 'Fire pit', icon: 'flame', watts: 0, onText: 'Burning', offText: 'Off' },
    ],
  },
]

const lightKey = (room: string, id: string) => `${room}:${id}`

const baseState = (overrides: Partial<RoomState> = {}): RoomState => ({
  warmth: 20, shade: 60, ac: false, target: 24, mode: 'cool', tv: false, ...overrides,
})

const initialStates: Record<string, RoomState> = Object.fromEntries(rooms.map((r) => [r.name, baseState()]))
Object.assign(initialStates, {
  Living: baseState({ ac: true, target: 24, shade: 35, warmth: 15 }),
  'Master Bedroom': baseState({ ac: true, target: 23, shade: 0, warmth: 5 }),
  'Media Room': baseState({ tv: true, shade: 0, warmth: 0 }),
})

const initialLights: Record<string, LightState> = Object.fromEntries(
  rooms.flatMap((r) => r.lights.map((g) => [lightKey(r.name, g.id), { on: false, level: 80 }])),
)
Object.assign(initialLights, {
  'Front Garden:facade': { on: true, level: 85 },
  'Front Garden:tree': { on: true, level: 90 },
  'Front Garden:path': { on: true, level: 80 },
  'Living:pendant': { on: true, level: 75 },
  'Kitchen:pendants': { on: true, level: 90 },
  'Kitchen:under': { on: true, level: 60 },
  'Media Room:down': { on: true, level: 15 },
  'Master Bedroom:bedside': { on: true, level: 60 },
  'Entryway:floor': { on: true, level: 80 },
  'Dining:chandelier': { on: true, level: 80 },
  'Dining:floor': { on: true, level: 60 },
  'Pool:pool': { on: true, level: 90 },
  'Stair Hall:globes': { on: true, level: 70 },
  'Bedroom 4:lamps': { on: true, level: 70 },
  'Family Room:arc': { on: true, level: 75 },
  'Home Office:floor': { on: true, level: 85 },
  'Rooftop:cabana': { on: true, level: 85 },
  'Rooftop:palm': { on: true, level: 80 },
})

const initialExtras: Record<string, boolean> = { 'Entryway:lock': true, 'Pool:pump': true }

const scenes = [
  { name: 'Arrival', icon: 'door', desc: 'Entry, living & kitchen' },
  { name: 'Relax', icon: 'sofa', desc: 'Warm, dimmed living areas' },
  { name: 'Cinema', icon: 'film', desc: 'Media room, blinds down' },
  { name: 'Good Night', icon: 'moon', desc: 'Night path, all locked' },
  { name: 'Away', icon: 'shield', desc: 'Everything off & secured' },
]

const WATTS_PER_LAMP = 12

function Icon({ name, size = 20 }: { name: string; size?: number }) {
  const paths: Record<string, ReactNode> = {
    home: <><path d="M3 10.5 12 3l9 7.5" /><path d="M5 9v11h14V9" /><path d="M10 20v-5h4v5" /></>,
    rooms: <><rect x="3" y="3" width="7" height="7" rx="1.5" /><rect x="14" y="3" width="7" height="7" rx="1.5" /><rect x="3" y="14" width="7" height="7" rx="1.5" /><rect x="14" y="14" width="7" height="7" rx="1.5" /></>,
    scenes: <><path d="M12 3v2M12 19v2M5 12H3M21 12h-2M6.3 6.3 4.9 4.9M19.1 19.1l-1.4-1.4M17.7 6.3l1.4-1.4M4.9 19.1l1.4-1.4" /><circle cx="12" cy="12" r="4" /></>,
    energy: <><path d="M13 2 4.5 13.5H11L10 22l8.5-11.5H12z" /></>,
    bolt: <><path d="M13 2 4.5 13.5H11L10 22l8.5-11.5H12z" /></>,
    camera: <><rect x="2" y="6" width="14" height="12" rx="2" /><path d="m16 10 6-3v10l-6-3" /></>,
    settings: <><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" /></>,
    bell: <><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" /><path d="M13.7 21a2 2 0 0 1-3.4 0" /></>,
    bulb: <><path d="M9 18h6M10 21h4" /><path d="M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2V16h5v-.1c0-.8.4-1.5 1-2A6 6 0 0 0 12 3z" /></>,
    snow: <><path d="M12 2v20M4.9 6l14.2 12M4.9 18 19.1 6" /><path d="m9 4 3 2 3-2M9 20l3-2 3 2" /></>,
    tv: <><rect x="2" y="5" width="20" height="13" rx="2" /><path d="M8 21h8" /></>,
    blinds: <><path d="M3 3h18M5 3v12M19 3v12M5 7h14M5 11h14M5 15h14" /><path d="M12 15v4" /><circle cx="12" cy="20" r="1" /></>,
    lock: <><rect x="4" y="11" width="16" height="10" rx="2" /><path d="M8 11V7a4 4 0 0 1 8 0v4" /></>,
    garage: <><path d="M3 21V9l9-6 9 6v12" /><path d="M7 21v-9h10v9M7 15h10M7 18h10" /></>,
    drop: <><path d="M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z" /></>,
    flame: <><path d="M12 22a7 7 0 0 0 7-7c0-5-5-7-5-12-3 2-5 5-5 8-1-1-2-2-2-4-1 2-2 4-2 8a7 7 0 0 0 7 7z" /></>,
    music: <><path d="M9 18V5l12-2v13" /><circle cx="6" cy="18" r="3" /><circle cx="18" cy="16" r="3" /></>,
    fan: <><circle cx="12" cy="12" r="2" /><path d="M12 10c0-4 1-7 4-7 2 0 3 2 2 4l-4 4M14 12c4 0 7 1 7 4 0 2-2 3-4 2l-4-4M12 14c0 4-1 7-4 7-2 0-3-2-2-4l4-4M10 12c-4 0-7-1-7-4 0-2 2-3 4-2l4 4" /></>,
    door: <><path d="M5 21V4a1 1 0 0 1 1-1h12a1 1 0 0 1 1 1v17M3 21h18" /><circle cx="15" cy="12" r="1" /></>,
    sofa: <><path d="M4 11V8a3 3 0 0 1 3-3h10a3 3 0 0 1 3 3v3" /><path d="M2 13a2 2 0 0 1 4 0v2h12v-2a2 2 0 0 1 4 0v5H2zM5 18v2M19 18v2" /></>,
    film: <><rect x="3" y="3" width="18" height="18" rx="2" /><path d="M7 3v18M17 3v18M3 8h4M3 16h4M17 8h4M17 16h4M3 12h18" /></>,
    moon: <><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" /></>,
    sunset: <><path d="M12 10V3M8 6l4-4 4 4" /><path d="M4.2 13.2l1.4 1.4M1 18h2M21 18h2M18.4 14.6l1.4-1.4M23 22H1M16 18a4 4 0 0 0-8 0" /></>,
    shield: <><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" /><path d="m9 12 2 2 4-4" /></>,
    power: <><path d="M12 2v10" /><path d="M18.4 6.6a9 9 0 1 1-12.8 0" /></>,
    thermo: <><path d="M14 14.8V4a2 2 0 0 0-4 0v10.8a4 4 0 1 0 4 0z" /></>,
    humidity: <><path d="M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z" /><path d="M9 15a3 3 0 0 0 3 3" /></>,
    sun: <><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></>,
    minus: <><path d="M5 12h14" /></>,
    plus: <><path d="M12 5v14M5 12h14" /></>,
  }
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {paths[name] ?? paths.home}
    </svg>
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

const kelvin = (warmth: number) => Math.round(2700 + (warmth / 100) * 3800)

function lightColor(warmth: number) {
  const t = warmth / 100
  const r = Math.round(255 + (228 - 255) * t)
  const g = Math.round(178 + (238 - 178) * t)
  const b = Math.round(102 + (255 - 102) * t)
  return `${r}, ${g}, ${b}`
}

const params = new URLSearchParams(window.location.search)
const startRoom = rooms.find((r) => r.name.toLowerCase() === params.get('room')?.toLowerCase()) ?? rooms[0]
const startSky = (['day', 'evening', 'night'] as Sky[]).find((s) => s === params.get('sky')) ?? 'evening'

function useNow() {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 20_000)
    return () => window.clearInterval(id)
  }, [])
  return now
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

function App() {
  const now = useNow()
  const [floor, setFloor] = useState(startRoom.floor)
  const [selected, setSelected] = useState(startRoom.name)
  const [states, setStates] = useState(initialStates)
  const [lights, setLights] = useState(initialLights)
  const [extras, setExtras] = useState(initialExtras)
  const [activeScene, setActiveScene] = useState('')
  const [sky, setSky] = useState<Sky>(startSky)
  const [aspects, setAspects] = useState<Record<string, number>>({})

  const room = rooms.find((r) => r.name === selected) ?? rooms[0]
  const s = states[room.name]
  const floorRooms = rooms.filter((r) => r.floor === floor)
  const aspect = aspects[room.photo] ?? 1.5

  const hour = now.getHours()
  const daylight = sky === 'day' ? 1 : sky === 'evening' ? 0.14 : 0
  const timeLabel = now.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })
  const dateLabel = now.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })
  const greeting = hour < 11 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening'

  const getLight = (roomName: string, id: string) => lights[lightKey(roomName, id)]

  const update = (name: string, patch: Partial<RoomState>) => {
    setActiveScene('')
    setStates((cur) => ({ ...cur, [name]: { ...cur[name], ...patch } }))
  }
  const setLight = (roomName: string, id: string, patch: Partial<LightState>) => {
    setActiveScene('')
    const key = lightKey(roomName, id)
    setLights((cur) => ({ ...cur, [key]: { ...cur[key], ...patch } }))
  }
  const setRoomLights = (roomName: string, on: boolean) => {
    setActiveScene('')
    const r = rooms.find((x) => x.name === roomName)
    if (!r) return
    setLights((cur) => {
      const next = { ...cur }
      r.lights.forEach((g) => { const k = lightKey(roomName, g.id); next[k] = { ...next[k], on } })
      return next
    })
  }
  const toggleExtra = (key: string) => {
    setActiveScene('')
    setExtras((cur) => ({ ...cur, [key]: !cur[key] }))
  }

  const selectRoom = (name: string) => {
    const target = rooms.find((r) => r.name === name)
    if (!target) return
    setSelected(name)
    setFloor(target.floor)
  }

  const applyScene = (name: string) => {
    const lit: Record<string, number> = {}
    const roomPatch: Record<string, Partial<RoomState>> = {}
    let allOff = false
    if (name === 'Arrival') {
      ;['Front Garden', 'Garage', 'Entryway', 'Living', 'Kitchen'].forEach((r) => { lit[r] = 85 })
      roomPatch.Living = { ac: true, target: 24, shade: 50, warmth: 25 }
    } else if (name === 'Relax') {
      ;['Living', 'Dining', 'Family Room', 'Master Bedroom'].forEach((r) => { lit[r] = 40; roomPatch[r] = { warmth: 0, shade: 25 } })
    } else if (name === 'Cinema') {
      lit['Media Room'] = 8
      lit['Stair Hall'] = 15
      roomPatch['Media Room'] = { warmth: 0, tv: true, shade: 0, ac: true, target: 22 }
    } else if (name === 'Good Night') {
      allOff = true
      lit['Stair Hall'] = 10
      lit['Front Garden'] = 35
      roomPatch['Master Bedroom'] = { ac: true, target: 25, mode: 'auto' }
    } else if (name === 'Away') {
      allOff = true
    }
    setLights((cur) => {
      const next = { ...cur }
      rooms.forEach((r) => r.lights.forEach((g) => {
        const k = lightKey(r.name, g.id)
        if (lit[r.name] !== undefined) next[k] = { on: true, level: lit[r.name] }
        else if (allOff || name === 'Cinema') next[k] = { ...next[k], on: false }
      }))
      return next
    })
    setStates((cur) => {
      const next = { ...cur }
      rooms.forEach((r) => {
        if (allOff) next[r.name] = { ...next[r.name], tv: false, shade: 0, ...(name === 'Away' ? { ac: false } : {}) }
        if (roomPatch[r.name]) next[r.name] = { ...next[r.name], ...roomPatch[r.name] }
      })
      return next
    })
    setExtras((cur) => {
      const next = { ...cur }
      if (name === 'Arrival') next['Entryway:lock'] = false
      if (allOff) {
        Object.keys(next).forEach((k) => { next[k] = false })
        next['Entryway:lock'] = true
      }
      return next
    })
    setActiveScene(name)
    const focus: Record<string, string> = { Arrival: 'Entryway', Relax: 'Living', Cinema: 'Media Room', 'Good Night': 'Front Garden', Away: 'Front Garden' }
    selectRoom(focus[name])
  }

  const energy = useMemo(() => {
    let watts = 0
    rooms.forEach((r) => {
      const st = states[r.name]
      r.lights.forEach((g) => {
        const l = lights[lightKey(r.name, g.id)]
        if (l.on) watts += g.lamps.length * WATTS_PER_LAMP * (l.level / 100)
      })
      if (st.ac) watts += st.mode === 'fan' ? 60 : 850
      if (st.tv) watts += 140
      r.extras?.forEach((x) => { if (extras[`${r.name}:${x.id}`]) watts += x.watts })
    })
    return watts
  }, [states, lights, extras])

  const roomLightsOn = (r: Room) => r.lights.filter((g) => lights[lightKey(r.name, g.id)].on)
  const lightsOnTotal = rooms.reduce((n, r) => n + roomLightsOn(r).length, 0)
  const lightGroupsTotal = rooms.reduce((n, r) => n + r.lights.length, 0)
  const secured = extras['Entryway:lock'] && !extras['Garage:door']

  // Lighting model: dark base photo, daylight copy through the blinds, and a lit copy revealed around each lamp.
  const ambient = Math.min(1, room.lights.reduce((sum, g) => {
    const l = getLight(room.name, g.id)
    return sum + (l.on ? g.weight * (l.level / 100) : 0)
  }, 0))
  const dayIn = room.outdoor ? daylight : room.shade ? (0.3 + 0.7 * (s.shade / 100)) * daylight : daylight * 0.7
  const color = lightColor(s.warmth)
  const anyOn = room.lights.some((g) => getLight(room.name, g.id).on)

  const devicesOn =
    roomLightsOn(room).length + (room.ac && s.ac ? 1 : 0) + (room.tv && s.tv ? 1 : 0) +
    (room.extras ?? []).filter((x) => x.id !== 'lock' && extras[`${room.name}:${x.id}`]).length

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
          {[['home', 'Home'], ['rooms', 'Rooms'], ['scenes', 'Scenes'], ['energy', 'Energy'], ['camera', 'Cameras']].map(([icon, label], i) => (
            <button key={icon} className={`nav-item ${i === 0 ? 'active' : ''}`} aria-label={label}>
              <Icon name={icon} size={21} />
              <span>{label}</span>
            </button>
          ))}
        </nav>
        <button className="nav-item settings" aria-label="Settings"><Icon name="settings" size={21} /><span>Settings</span></button>
      </aside>

      <main className="main">
        <header className="topbar">
          <div className="greeting">
            <p>{dateLabel} · {timeLabel}</p>
            <h1>{greeting}, Jonathan</h1>
          </div>
          <div className="status-row">
            <div className={`chip ${secured ? 'good' : 'warn'}`}>
              <Icon name="shield" size={17} />
              <span><strong>{secured ? 'Secured' : 'Unsecured'}</strong><small>{secured ? 'All doors locked' : extras['Garage:door'] ? 'Garage door open' : 'Front door unlocked'}</small></span>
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
          <div className={`hero-photo sky-${sky}`} style={{ '--ar': aspect, '--ay': room.alignY ?? 0.5 } as CSSProperties}>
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

              {room.tv?.screen && (() => {
                const [x1, y1, x2, y2] = room.tv.screen
                return (
                  <div className={`tv-screen ${s.tv ? 'on' : ''}`} style={{ left: `${x1}%`, top: `${y1}%`, width: `${x2 - x1}%`, height: `${y2 - y1}%` }}>
                    <span className="tv-spill" />
                  </div>
                )
              })()}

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
              {room.ac && <Pin at={room.ac} icon="snow" label="Air conditioner" value={s.ac ? `${s.target}°C` : 'Off'} on={s.ac} tone="cool" onClick={() => update(room.name, { ac: !s.ac })} />}
              {room.tv && <Pin at={room.tv.pin} icon="tv" label="Smart TV" value={s.tv ? 'Playing' : 'Off'} on={s.tv} tone="cool" onClick={() => update(room.name, { tv: !s.tv })} />}
              {room.shade && <Pin at={room.shade} icon="blinds" label="Blinds" value={s.shade === 0 ? 'Closed' : `${s.shade}% open`} on={s.shade > 0} tone="neutral" onClick={() => update(room.name, { shade: s.shade > 0 ? 0 : 100 })} />}
              {room.extras?.filter((x) => x.pin).map((x) => {
                const on = !!extras[`${room.name}:${x.id}`]
                return <Pin key={x.id} at={x.pin!} icon={x.icon} label={x.label} value={on ? (x.onText ?? 'On') : (x.offText ?? 'Off')} on={on} tone="neutral" onClick={() => toggleExtra(`${room.name}:${x.id}`)} />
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
              if (devicesOn > 0) {
                setRoomLights(room.name, false)
                update(room.name, { ac: false, tv: false })
                setExtras((cur) => {
                  const next = { ...cur }
                  room.extras?.forEach((x) => { if (x.id !== 'lock') next[`${room.name}:${x.id}`] = false })
                  return next
                })
              } else setRoomLights(room.name, true)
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
              <span className="card-title"><strong>Blinds</strong><small>{s.shade === 0 ? 'Closed' : s.shade === 100 ? 'Fully open' : `${s.shade}% open`}</small></span>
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
              <div className="card-row">
                <span className={`card-icon ${s.tv ? 'cool' : ''}`}><Icon name="tv" size={19} /></span>
                <span className="card-title"><strong>Smart TV</strong><small>{s.tv ? 'Netflix · Playing' : 'Standby'}</small></span>
                <Toggle on={s.tv} label="TV power" onChange={() => update(room.name, { tv: !s.tv })} />
              </div>
            )}
            {room.extras?.map((x) => {
              const key = `${room.name}:${x.id}`
              const on = !!extras[key]
              return (
                <div className="card-row" key={x.id}>
                  <span className={`card-icon ${on ? 'cool' : ''}`}><Icon name={x.icon} size={19} /></span>
                  <span className="card-title"><strong>{x.label}</strong><small>{on ? (x.onText ?? 'On') : (x.offText ?? 'Off')}{on && x.watts > 0 ? ` · ${x.watts >= 1000 ? `${(x.watts / 1000).toFixed(1)} kW` : `${x.watts} W`}` : ''}</small></span>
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
