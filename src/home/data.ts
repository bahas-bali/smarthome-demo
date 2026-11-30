/** Villa Magnolia: rooms, devices and the shared rules every dashboard uses. */

export type Pt = [number, number]

export type LampKind = 'shade' | 'bulb' | 'spot' | 'pendant' | 'window' | 'uplight' | 'pool' | 'wall' | 'strip'

/** x / y are percentages of the photo itself (not of the viewport); r is the light-pool radius in % of photo width. */
export type Lamp = { x: number; y: number; r: number; kind: LampKind; s?: number }

export type LightGroup = { id: string; label: string; lamps: Lamp[]; weight: number; color?: string }

export type Extra = {
  id: string
  label: string
  icon: string
  pin?: Pt
  watts: number
  onText?: string
  offText?: string
}

export type Room = {
  name: string
  floor: number
  photo: string
  alignY?: number
  outdoor?: boolean
  temp: number
  humidity: number
  lights: LightGroup[]
  ac?: Pt
  /** screen: the four corners of the real TV screen in the photo — top-left, top-right, bottom-right, bottom-left. */
  tv?: { pin: Pt; screen?: [Pt, Pt, Pt, Pt] }
  shade?: Pt
  extras?: Extra[]
  /** Pop-up sprinkler heads on the lawn (photo %); from/to = sweep angles in degrees on the ground plane, range in photo-width fraction. */
  sprinklers?: { x: number; y: number; from: number; to: number; range: number }[]
  /** Frames the photo tighter: zoom > 1 enlarges it, alignX/alignY pick which part stays in view. */
  zoom?: number
  alignX?: number
  /** Sectional garage doors: rect = [left, top, right, bottom] in photo %; interior = photo of that bay, focus = which part of it to show. */
  garage?: { doors: { id: string; rect: [number, number, number, number]; interior: string; focus: string; ev?: boolean; indoor?: boolean }[] }
  /** Venetian slat blinds lowering over a window's glass: corners TL, TR, BR, BL (photo %). */
  blinds?: [Pt, Pt, Pt, Pt][]
  /** Wall-mounted split AC drawn onto the wall in perspective: corners TL, TR, BR, BL (photo %). */
  acUnit?: { quad: [Pt, Pt, Pt, Pt]; facing: 'left' | 'right' | 'front' | 'ceiling'; kind?: 'split' | 'cassette' }
  /** Motorised curtains per window: outer edges x1/x2, rod y1 to hem y2, and how wide each side sits when gathered. */
  curtains?: {
    x1: number; x2: number; y1: number; y2: number; gather: [number, number]; y1r?: number; y2r?: number; fabric?: 'voile'
    /** Outlines (photo %) of things standing in front of the curtain, cut out of it so it hangs behind them. */    behind?: Pt[][]
  }[]
}

export type Mode = 'cool' | 'auto' | 'dry' | 'fan'
export type Sky = 'day' | 'evening' | 'night'

export type RoomState = { warmth: number; shade: number; ac: boolean; target: number; mode: Mode; tv: boolean; tvSince: number; paused: boolean }
export type LightState = { on: boolean; level: number }

export const photoUrl = (id: string, w: number) =>
  `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=${w}&q=${w > 600 ? 85 : 70}`

export const floors = [
  { code: 'LT1', label: 'Ground floor' },
  { code: 'LT2', label: 'Second floor' },
  { code: 'LT3', label: 'Top floor' },
]

export const POOL_COLOR = '110, 225, 255'

/** Outline of the two sofas (and the plant on the left) in the Living photo, which stand in front of the windows. */
export const LIVING_SOFAS: Pt[] = [
  [0, 54], [15.5, 52.6], [16, 40], [20, 38], [24.5, 44], [25.6, 55.5], [29.3, 55.5], [32, 52.3], [43, 52], [58.5, 52.2], [60, 56.5],
  [60, 100], [0, 100],
]

export const MEDIA_FRONT: Pt[][] = [
  [[64.5, 55], [70, 54.5], [77.5, 54.5], [77.5, 64], [64.5, 64]],
  [[70.5, 62], [72, 58.2], [79, 57.4], [83, 54.6], [90, 54], [93.6, 57.5], [93.6, 80], [70.5, 80]],
  [[72.3, 49], [73.7, 49], [73.8, 57.5], [72.2, 57.5]],
]

export const FAMILY_FRONT: Pt[][] = [
  [[73.5, 64], [78, 62], [83, 61.4], [86, 62.5], [92.5, 64.5], [93.5, 72], [93.5, 95], [73.5, 95]],
]

export const rooms: Room[] = [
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
    extras: [{ id: 'sprinkler', label: 'Sprinklers', icon: 'drop', pin: [51, 71], watts: 45, onText: 'Watering', offText: 'Idle' }],
    sprinklers: [
      { x: 41, y: 84, from: 185, to: 362, range: 0.16 },
      { x: 60, y: 91, from: 175, to: 365, range: 0.2 },
      { x: 79, y: 92, from: 185, to: 330, range: 0.13 },
    ],
  },
  {
    name: 'Garage', floor: 0, photo: '1605276374104-dee2a0ed3cd6', outdoor: true, temp: 27, humidity: 64,
    zoom: 1.85, alignX: 0.21, alignY: 0.73,
    lights: [
      { id: 'coach', label: 'Coach lights', weight: 0.6, lamps: [{ x: 31.3, y: 49, r: 7, kind: 'wall', s: 1.2 }, { x: 41.3, y: 49, r: 7, kind: 'wall', s: 1.2 }] },
      { id: 'entry', label: 'Entry light', weight: 0.4, lamps: [{ x: 54.2, y: 49.5, r: 8, kind: 'spot' }] },
    ],
    garage: {
      doors: [
        { id: 'door', rect: [22.1, 54.4, 33.0, 69.2], interior: '1590362891991-f776e747a588', focus: '50% 58%', ev: true },
        { id: 'door2', rect: [35.5, 54.0, 46.8, 69.1], interior: '1563720223185-11003d516935', focus: '50% 62%', indoor: true },
      ],
    },
    extras: [
      { id: 'door', label: 'Garage door 1', icon: 'garage', pin: [27.5, 74], watts: 0, onText: 'Open', offText: 'Closed' },
      { id: 'door2', label: 'Garage door 2', icon: 'garage', pin: [41.1, 74], watts: 0, onText: 'Open', offText: 'Closed' },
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
    ac: [10, 31], shade: [25.5, 40], tv: { pin: [81.5, 39], screen: [[76.9, 44.4], [86.3, 43.1], [86.3, 61], [77, 58.9]] },
    acUnit: { quad: [[3.5, 12.5], [11.5, 20.2], [11.5, 24.9], [3.5, 19.0]], facing: 'right' },
    curtains: [
      // full-length panels like the real ones, hanging behind the sofas
      { x1: 16.3, x2: 34.5, y1: 24.2, y2: 66, gather: [3, 4.0], behind: [LIVING_SOFAS] },
      { x1: 51.4, x2: 66.8, y1: 24.2, y2: 67, gather: [3, 2.8], behind: [LIVING_SOFAS] },
    ],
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
    ac: [71, 27],
    acUnit: { quad: [[64.5, 17], [77.5, 17], [77.5, 22.5], [64.5, 22.5]], facing: 'front' },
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
    ac: [65, 19], shade: [6, 42],
    acUnit: { quad: [[58, 7], [72, 7], [72, 12.5], [58, 12.5]], facing: 'front' },
    // floor-to-ceiling glass; the floor line drops toward the left edge in perspective
    curtains: [{ x1: 0, x2: 13.8, y1: 0, y2: 88.5, y2r: 83.5, gather: [0.6, 4.4] }],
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
    ac: [40, 20], shade: [88, 30],
    acUnit: { quad: [[33, 8.5], [47, 8.5], [47, 14], [33, 14]], facing: 'front' },
    curtains: [
      // corner window: sits behind the lamp and nightstand, so it starts right of the lamp and stops at the sill
      { x1: 68.6, x2: 81, y1: 0, y2: 33.5, gather: [0.6, 6], fabric: 'voile' },
      // the floor falls away to the right in perspective, so the hem runs from 47.5 % down to 57 %
      { x1: 81, x2: 100.5, y1: 0, y2: 47.5, y2r: 57.5, gather: [0.8, 6.5], fabric: 'voile' },
    ],
  },
  {
    name: 'Guest Bedroom', floor: 0, photo: '1522771739844-6a9f6d5f14af', temp: 23, humidity: 51,
    lights: [{ id: 'edison', label: 'Edison table lamp', weight: 1, lamps: [{ x: 67.4, y: 39.5, r: 24, kind: 'bulb', s: 2.6 }] }],
    ac: [32, 22],
    acUnit: { quad: [[23, 9], [41, 9], [41, 16], [23, 16]], facing: 'front' },
  },
  {
    name: 'Stair Hall', floor: 1, photo: '1600573472550-8090b5e0745e', temp: 25, humidity: 56, alignY: 0,
    lights: [{
      id: 'globes', label: 'Glass globe pendants', weight: 1, lamps: [
        { x: 45.2, y: 3, r: 13, kind: 'bulb', s: 3.4 }, { x: 60.5, y: 1, r: 11, kind: 'bulb', s: 3 }, { x: 72.6, y: 3, r: 13, kind: 'bulb', s: 3.4 }, { x: 96.5, y: 1.5, r: 10, kind: 'bulb', s: 3 },
      ],
    }],
    shade: [16, 40],
    curtains: [
      { x1: 0.5, x2: 51.5, y1: 13, y2: 83, gather: [2.5, 2.5] },
      {
        x1: 52.8, x2: 100.5, y1: 13, y2: 83, gather: [1.6, 1.6],
        behind: [
          // each open tread of the floating staircase (nose top-left), so the curtain shows between them
          ...([[55.6, 75.3, 5.8], [60.1, 71.1, 4.9], [64.5, 66.8, 4.5], [68.8, 62.6, 4.2], [73.6, 58.5, 4], [77.6, 54.2, 3.8],
            [82, 50.1, 3.6], [86.5, 45.5, 3.4], [91.8, 41.4, 3.2], [97, 37, 3.2]] as [number, number, number][]).map(
            ([x, y, t]): Pt[] => [[x, y], [x + 16, y + 2.9], [x + 16, y + 2.9 + t], [x, y + t]]),
          // steel stringer beam carrying the treads
          [[61.5, 84.5], [100, 50.5], [100, 56.5], [61.5, 90]],
          // handrail
          [[52.2, 57.6], [100, 12], [100, 13.8], [52.2, 59.6]],
          // newel posts
          [[54.7, 51.5], [56.3, 51.5], [56.3, 88], [54.7, 88]],
          [[74.5, 33.5], [76, 33.5], [76, 76], [74.5, 76]],
        ],
      },
    ],
  },
  {
    name: 'Bedroom 3', floor: 1, photo: '1595526114035-0d45ed16cfbf', temp: 23, humidity: 49, alignY: 0.15,
    lights: [
      { id: 'ceiling', label: 'Ceiling light', weight: 0.6, lamps: [{ x: 48.6, y: 4, r: 30, kind: 'shade', s: 9 }] },
      { id: 'lamps', label: 'Bedside lamps', weight: 0.4, lamps: [{ x: 14.8, y: 52, r: 12, kind: 'shade', s: 6 }, { x: 45.3, y: 51.5, r: 10, kind: 'shade', s: 5 }] },
    ],
    ac: [14, 28], shade: [67, 46],
    acUnit: { quad: [[8, 15], [19, 19], [19, 24], [8, 21]], facing: 'right' },
    // inner window opening: the top edge drops toward the left in perspective
    blinds: [[[56.8, 33.1], [76.3, 28.8], [76.3, 57.6], [56.8, 56.6]]],
  },
  {
    name: 'Bedroom 4', floor: 1, photo: '1631049307264-da0ec9d70304', temp: 23, humidity: 50,
    lights: [
      { id: 'lamps', label: 'Table lamps', weight: 1, lamps: [{ x: 86.9, y: 45, r: 18, kind: 'shade', s: 9 }, { x: 49.6, y: 48.5, r: 9, kind: 'shade', s: 4 }] },
    ],
    ac: [68, 33], shade: [28, 44], tv: { pin: [6, 33] },
    acUnit: { quad: [[60, 24], [76, 15.5], [76, 22], [60, 29.5]], facing: 'left' },
    // the rod drops to the right under the soffit; the bed stands in front of the window
    curtains: [{
      x1: 10.5, x2: 41.6, y1: 19.6, y1r: 27.2, y2: 73.2, y2r: 70.5, gather: [8, 5.5],
      behind: [[[25.8, 80], [26, 66], [27.5, 62.8], [29, 61.6], [34, 60.6], [41.6, 59.4], [41.6, 80]]],
    }],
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
    acUnit: { quad: [[7, 19], [19, 23.5], [19, 28], [7, 24.5]], facing: 'right' },
    // side wall recedes, so rods slope up to the right; armchairs and the sculpture sit in front
    curtains: [
      { x1: 72, x2: 79.6, y1: 27.5, y1r: 25.6, y2: 58, y2r: 57.2, gather: [1.2, 1.2], behind: MEDIA_FRONT },
      { x1: 83.8, x2: 100.5, y1: 19.5, y1r: 10.5, y2: 69.5, y2r: 72.5, gather: [1.6, 2], behind: MEDIA_FRONT },
    ],
    ac: [13, 33], shade: [91, 38], tv: { pin: [49.3, 32], screen: [[42.6, 37.2], [56.2, 37.2], [56.2, 47.8], [42.6, 47.8]] },
  },
  {
    name: 'Family Room', floor: 1, photo: '1618221195710-dd6b41faaea6', temp: 24, humidity: 52,
    lights: [{ id: 'arc', label: 'Arc floor lamp', weight: 1, lamps: [{ x: 62.6, y: 43, r: 20, kind: 'pendant', s: 3 }] }],
    ac: [44, 18], shade: [85, 45],
    acUnit: { quad: [[36, 7], [52, 7], [52, 13], [36, 13]], facing: 'front' },
    // left glass pane up to the wooden mullion; the pane behind the yucca stays bare, the armchairs stand in front
    curtains: [{ x1: 82.3, x2: 89.6, y1: 29, y1r: 26.2, y2: 76, y2r: 80, gather: [1.4, 1.2], behind: FAMILY_FRONT }],
  },
  {
    name: 'Home Office', floor: 2, photo: '1524758631624-e2822e304c36', temp: 23, humidity: 47,
    lights: [{ id: 'floor', label: 'Floor lamps', weight: 1, lamps: [{ x: 42.4, y: 21, r: 17, kind: 'pendant', s: 3 }, { x: 67.4, y: 33, r: 15, kind: 'pendant', s: 2.6 }] }],
    ac: [9.5, 16], shade: [91, 30],
    acUnit: { quad: [[2.3, 2], [16.8, 1.2], [16.8, 9.8], [2.3, 10.6]], facing: 'front' },
    // down to the sill, above the radiators
    curtains: [{ x1: 82.3, x2: 100.5, y1: 0, y2: 55.5, y2r: 53.5, gather: [1.8, 1.6] }],
  },
  {
    name: 'Gym', floor: 2, photo: '1571902943202-507ec2618e8f', temp: 21, humidity: 45, alignY: 0.12,
    lights: [{
      id: 'ceiling', label: 'Track spotlights', weight: 1, lamps: [
        { x: 22, y: 9, r: 12, kind: 'spot' }, { x: 42, y: 8, r: 12, kind: 'spot' }, { x: 57, y: 9.5, r: 12, kind: 'spot' }, { x: 80, y: 10, r: 12, kind: 'spot' },
      ],
    }],
    ac: [69.2, 32], shade: [36, 22],
    // four-way cassette recessed in the ceiling, seen from below (over the unit already in the photo)
    acUnit: { quad: [[66.8, 25.9], [71.8, 25.9], [73.8, 27.5], [64.7, 27.2]], facing: 'ceiling', kind: 'cassette' },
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

export const lightKey = (room: string, id: string) => `${room}:${id}`

export const baseState = (overrides: Partial<RoomState> = {}): RoomState => ({
  warmth: 20, shade: 60, ac: false, target: 24, mode: 'cool', tv: false, tvSince: 0, paused: false, ...overrides,
})

export const initialStates: Record<string, RoomState> = Object.fromEntries(rooms.map((r) => [r.name, baseState()]))
Object.assign(initialStates, {
  Living: baseState({ ac: true, target: 24, shade: 35, warmth: 15 }),
  'Master Bedroom': baseState({ ac: true, target: 23, shade: 0, warmth: 5 }),
  'Media Room': baseState({ tv: true, tvSince: Date.now() - 95_000, shade: 0, warmth: 0 }),
})

/* ---------- EV charging ---------- */
export const EV = { capacity: 75, maxKw: 7.4, kmPerPct: 4.6, demoSpeed: 60 }
export type EvState = { soc: number; limit: number; added: number }

/** AC wallbox curve: full power to 80 %, then tapering to protect the battery. */
export const evPower = (soc: number) => (soc < 80 ? EV.maxKw : Math.max(1.6, EV.maxKw - ((soc - 80) / 20) * 5.6))

/** Hours (real charging time, not demo time) to go from soc to limit. */
export function evHoursLeft(soc: number, limit: number) {
  let h = 0
  for (let s = soc; s < limit; s += 0.5) h += ((Math.min(0.5, limit - s) / 100) * EV.capacity) / evPower(s)
  return h
}

export const fmtHours = (h: number) => {
  const m = Math.round(h * 60)
  return m >= 60 ? `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')} m` : `${m} min`
}

export const initialLights: Record<string, LightState> = Object.fromEntries(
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

export const initialExtras: Record<string, boolean> = { 'Entryway:lock': true, 'Pool:pump': true }

export const scenes = [
  { name: 'Arrival', icon: 'door', desc: 'Entry, living & kitchen' },
  { name: 'Relax', icon: 'sofa', desc: 'Warm, dimmed living areas' },
  { name: 'Cinema', icon: 'film', desc: 'Media room, blinds down' },
  { name: 'Good Night', icon: 'moon', desc: 'Night path, all locked' },
  { name: 'Away', icon: 'shield', desc: 'Everything off & secured' },
]

export const WATTS_PER_LAMP = 12
export const BASE_LOAD_W = 380

export const kelvin = (warmth: number) => Math.round(2700 + (warmth / 100) * 3800)

export function lightColor(warmth: number) {
  const t = warmth / 100
  const r = Math.round(255 + (228 - 255) * t)
  const g = Math.round(178 + (238 - 178) * t)
  const b = Math.round(102 + (255 - 102) * t)
  return `${r}, ${g}, ${b}`
}
