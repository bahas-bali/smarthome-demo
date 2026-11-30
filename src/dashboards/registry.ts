export type DashboardId = 'villa' | 'tiles' | 'switchplate' | 'overview' | 'wall' | 'assistant'

export type DashboardInfo = {
  id: DashboardId
  name: string
  /** One line on what the dashboard is good at. */
  pitch: string
  bestFor: string
}

export const dashboards: DashboardInfo[] = [
  { id: 'villa', name: 'Villa', pitch: 'Photos of every room that light up as you switch lamps, curtains and the TV.', bestFor: 'Seeing each room as it really looks' },
  { id: 'tiles', name: 'Tiles', pitch: 'Every light, AC and device is one tile. Tap a tile to switch it on or off.', bestFor: 'Anyone in the family, no learning needed' },
  { id: 'switchplate', name: 'Switchplate', pitch: 'One tidy card per room with switches, dimmer and AC, plus a live power meter.', bestFor: 'Quick, familiar switching' },
  { id: 'overview', name: 'Overview', pitch: 'What is switched on right now, what it costs per hour, and one tap to turn it off.', bestFor: 'Checking the house before you leave' },
  { id: 'wall', name: 'Wall', pitch: 'A big clock, one-tap scenes and every room by floor, sized for a tablet on the wall.', bestFor: 'A panel by the front door' },
  { id: 'assistant', name: 'Assistant', pitch: 'Type or tap what you want, like “turn off the kitchen lights”, and it is done.', bestFor: 'People who would rather ask than look for a switch' },
]

export const isDashboard = (s: string): s is DashboardId => dashboards.some((d) => d.id === s)

const LAST_KEY = 'smarthome:last-dashboard'

export function rememberLast(): DashboardId | null {
  try {
    const v = localStorage.getItem(LAST_KEY)
    return v && isDashboard(v) ? v : null
  } catch {
    return null
  }
}

export function saveLast(id: DashboardId) {
  try { localStorage.setItem(LAST_KEY, id) } catch { /* storage blocked: nothing to remember */ }
}
