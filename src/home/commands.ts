import { rooms } from './data'
import type { Room } from './data'
import type { Home } from './useHome'

/**
 * A small keyword parser for the Assistant dashboard. It runs entirely in the browser (no AI service):
 * it understands short English and Indonesian requests about lights, AC, curtains, TV, doors, scenes and power.
 */
export type Reply = {
  text: string
  /** Rooms to show as live mini cards under the reply. */
  rooms?: string[]
  /** Follow-up suggestions. */
  chips?: string[]
  ok?: boolean
}

export const TARIFF_IDR = 1444.7
export const rupiah = (n: number) => `Rp ${(Math.round(n / 10) * 10).toLocaleString('id-ID')}`

const ROOM_WORDS: [RegExp, string][] = [
  [/master bed|main bed|kamar utama/, 'Master Bedroom'],
  [/guest|kamar tamu/, 'Guest Bedroom'],
  [/bedroom ?3|kamar ?3/, 'Bedroom 3'],
  [/bedroom ?4|kamar ?4/, 'Bedroom 4'],
  [/media|cinema room|home theat|ruang film|bioskop/, 'Media Room'],
  [/family|ruang keluarga/, 'Family Room'],
  [/living|lounge|ruang tamu/, 'Living'],
  [/kitchen|dapur/, 'Kitchen'],
  [/dining|ruang makan/, 'Dining'],
  [/office|study|ruang kerja/, 'Home Office'],
  [/\bgym\b|fitness/, 'Gym'],
  [/rooftop|roof|atap/, 'Rooftop'],
  [/\bpool\b|kolam/, 'Pool'],
  [/garden|yard|taman|halaman/, 'Front Garden'],
  [/garage|garasi/, 'Garage'],
  [/entry|foyer|hallway|teras/, 'Entryway'],
  [/stair|tangga/, 'Stair Hall'],
  [/bedroom|kamar tidur/, 'Master Bedroom'],
]

const FLOOR_WORDS: [RegExp, number][] = [
  [/ground floor|downstairs|lantai ?1|lantai bawah/, 0],
  [/second floor|upstairs|lantai ?2|lantai atas/, 1],
  [/top floor|third floor|lantai ?3/, 2],
]

const has = (t: string, re: RegExp) => re.test(t)
const ON = /\b(on|nyalakan|hidupkan|nyala|start)\b/
const OFF = /\b(off|matikan|mati|stop)\b/
const OPEN = /\b(open|buka|raise)\b/
const CLOSE = /\b(close|shut|tutup|lower)\b/
const ALL = /\b(all|every|everything|whole|semua|seluruh|house|rumah)\b/

/** Which rooms the sentence is about. Empty means none were named. */
function roomsIn(t: string): Room[] {
  const named = new Set<string>()
  let rest = t
  for (const [re, name] of ROOM_WORDS) {
    if (re.test(rest)) { named.add(name); rest = rest.replace(re, ' ') }
  }
  for (const [re, floor] of FLOOR_WORDS) {
    if (re.test(t)) rooms.filter((r) => r.floor === floor).forEach((r) => named.add(r.name))
  }
  return rooms.filter((r) => named.has(r.name))
}

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`
const list = (names: string[]) => (names.length <= 2 ? names.join(' and ') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`)

const SCENES: [RegExp, string][] = [
  [/arriv|i'?m home|home now|pulang|sampai rumah/, 'Arrival'],
  [/relax|chill|santai/, 'Relax'],
  [/movie|cinema(?! room)|film|nonton/, 'Cinema'],
  [/good ?night|sleep|bed ?time|tidur|selamat malam/, 'Good Night'],
  [/\baway\b|leaving|going out|i'?m out|pergi|keluar rumah|berangkat/, 'Away'],
]

export const STARTERS = [
  'What is switched on?',
  'Turn off all the lights',
  'Is the house locked?',
  'How much power are we using?',
  'Set the living room AC to 22°',
  'Movie time',
]

export function respond(input: string, home: Home): Reply {
  const t = ` ${input.toLowerCase().trim()} `
  const named = roomsIn(t)
  const everywhere = has(t, ALL)
  const aboutLights = has(t, /light|lamp|lampu/)
  const aboutAc = has(t, /\bac\b|a\/c|air ?con|aircon|cooling|°|degree|derajat|suhu ke|warmer|cooler|colder|lebih dingin/)
  const aboutShade = has(t, /curtain|blind|shade|tirai|gorden|korden/)
  const aboutTv = has(t, /\btv\b|television|televisi/)

  if (has(t, /help|what can you|bantuan|bisa apa/)) {
    return {
      text: 'I can switch lights, AC, curtains and the TV in any room, lock the front door, open or close the garage, run a scene, and tell you what is on or how much power the house uses. You can write in English or Indonesian.',
      chips: STARTERS.slice(0, 4),
    }
  }

  // Scenes, unless the sentence is clearly about one device
  if (!aboutLights && !aboutAc && !aboutShade && !aboutTv) {
    const scene = SCENES.find(([re]) => re.test(t))
    if (scene) {
      const focus = home.applyScene(scene[1])
      const notes: Record<string, string> = {
        Arrival: 'Welcome home. The entry, living room and kitchen are lit, the front door is unlocked and the garage is open.',
        Relax: 'Relax is on: living areas and the master bedroom are dimmed to a warm 40%.',
        Cinema: 'Cinema is on. The media room is dark with the TV playing, the blinds are down and the AC is at 22°.',
        'Good Night': 'Good night. Everything is off except a low light on the stairs and the garden path, and the front door is locked.',
        Away: 'Everything is off and the house is locked. Have a good trip.',
      }
      return { text: notes[scene[1]], rooms: [focus], chips: ['What is switched on?', 'Is the house locked?'], ok: true }
    }
  }

  // Garage door
  if (has(t, /garage|garasi/) && !aboutLights && (has(t, OPEN) || has(t, CLOSE))) {
    const open = has(t, OPEN) && !has(t, CLOSE)
    home.setExtras((c) => ({ ...c, 'Garage:door': open, ...(open ? {} : { 'Garage:door2': false }) }))
    return { text: open ? 'Opening garage door 1.' : 'Closing the garage doors.', rooms: ['Garage'], ok: true }
  }

  // Front door lock, or a question about it
  if (has(t, /door|pintu|lock|kunci|secure|aman/) && !aboutLights) {
    if (has(t, /unlock|buka kunci|buka pintu/)) {
      if (!home.isOn('Entryway', 'lock')) return { text: 'The front door is already unlocked.', rooms: ['Entryway'] }
      home.toggleExtra('Entryway:lock')
      return { text: 'Front door unlocked.', rooms: ['Entryway'], chips: ['Lock the front door'], ok: true }
    }
    if (has(t, /\block\b|kunci pintu|kunci/) && !has(t, /\?|is |are |sudah|apakah/)) {
      if (home.isOn('Entryway', 'lock')) return { text: 'The front door is already locked.', rooms: ['Entryway'] }
      home.toggleExtra('Entryway:lock')
      return { text: 'Front door locked.', rooms: ['Entryway'], ok: true }
    }
    const locked = home.isOn('Entryway', 'lock')
    const garage = home.garageOpen
    if (locked && !garage) return { text: 'Yes. The front door is locked and both garage doors are closed.' }
    return {
      text: `Not quite: ${[!locked && 'the front door is unlocked', garage && 'a garage door is open'].filter(Boolean).join(' and ')}.`,
      rooms: ['Entryway', 'Garage'],
      chips: [!locked ? 'Lock the front door' : '', garage ? 'Close the garage' : ''].filter(Boolean),
    }
  }

  // Lights
  if (aboutLights) {
    const target = named.length ? named : rooms
    const pct = t.match(/(\d{1,3})\s*(%|percent|persen)/)
    if (pct) {
      const level = Math.max(1, Math.min(100, Number(pct[1])))
      target.forEach((r) => r.lights.forEach((g) => home.setLight(r.name, g.id, { on: true, level })))
      return { text: `Set ${named.length ? `the ${list(target.map((r) => r.name))} lights` : 'every light in the house'} to ${level}%.`, rooms: target.slice(0, 4).map((r) => r.name), ok: true }
    }
    // A question ("which lights are on?") lists them instead of switching anything
    if (has(t, /\?|which|where|what|are the|mana|apakah/)) {
      const lit = (named.length ? named : rooms).filter((r) => home.roomLightsOn(r).length)
      if (!lit.length) return { text: `No lights are on${named.length ? ` in ${list(named.map((r) => r.name))}` : ''}.` }
      return { text: `Lights are on in ${list(lit.map((r) => `${r.name} (${home.roomLightsOn(r).length})`))}.`, rooms: lit.slice(0, 4).map((r) => r.name), chips: ['Turn off all the lights'] }
    }
    const turnOn = has(t, ON) && !has(t, OFF)
    const turnOff = has(t, OFF)
    if (has(t, /dim|redup/) && !turnOn && !turnOff) {
      target.forEach((r) => r.lights.forEach((g) => { if (home.getLight(r.name, g.id).on) home.setLight(r.name, g.id, { level: 30 }) }))
      return { text: `Dimmed the lights that were on${named.length ? ` in ${list(target.map((r) => r.name))}` : ''} to 30%.`, rooms: target.slice(0, 4).map((r) => r.name), ok: true }
    }
    if (turnOn || turnOff) {
      if (!named.length && !everywhere && turnOn) {
        return { text: 'Which room should I light up? You can also say "all".', chips: ['Turn on the living room lights', 'Turn on the kitchen lights', 'Turn on all the lights'] }
      }
      const before = target.reduce((n, r) => n + home.roomLightsOn(r).length, 0)
      target.forEach((r) => home.setRoomLights(r.name, turnOn))
      const where = named.length ? `in ${list(target.map((r) => r.name))}` : 'around the house'
      const n = turnOn ? target.reduce((s, r) => s + r.lights.length, 0) : before
      return {
        text: turnOff && before === 0 ? `The lights ${where} were already off.` : `${turnOn ? 'Turned on' : 'Turned off'} ${plural(n, 'light')} ${where}.`,
        rooms: named.length ? target.slice(0, 4).map((r) => r.name) : undefined,
        ok: true,
      }
    }
  }

  // AC
  if (aboutAc) {
    const withAc = (named.length ? named : rooms).filter((r) => r.ac)
    if (named.length && !withAc.length) return { text: `${list(named.map((r) => r.name))} ${named.length === 1 ? 'has' : 'have'} no air conditioner.` }
    const deg = t.match(/(\d{2})\s*(°|c\b|degree|derajat)?/)
    if (deg && Number(deg[1]) >= 16 && Number(deg[1]) <= 30) {
      if (!named.length) return { text: `Which room should be ${deg[1]}°?`, chips: ['Set the living room AC to ' + deg[1] + '°', 'Set the master bedroom AC to ' + deg[1] + '°'] }
      withAc.forEach((r) => home.update(r.name, { ac: true, target: Number(deg[1]) }))
      return { text: `${list(withAc.map((r) => r.name))} AC set to ${deg[1]}°C.`, rooms: withAc.map((r) => r.name), ok: true }
    }
    if (has(t, /cooler|colder|lebih dingin|turunkan/) || has(t, /warmer|hotter|naikkan|lebih hangat/)) {
      const d = has(t, /cooler|colder|lebih dingin|turunkan/) ? -1 : 1
      const target = named.length ? withAc : withAc.filter((r) => home.states[r.name].ac)
      target.forEach((r) => home.update(r.name, { ac: true, target: Math.min(30, Math.max(16, home.states[r.name].target + d)) }))
      return { text: target.length ? `Made ${list(target.map((r) => r.name))} one degree ${d < 0 ? 'cooler' : 'warmer'}.` : 'No AC is running. Which room should I cool?', rooms: target.map((r) => r.name), ok: !!target.length }
    }
    if (has(t, ON) || has(t, OFF)) {
      const on = has(t, ON) && !has(t, OFF)
      if (on && !named.length) return { text: 'Which room should I cool down?', chips: ['Turn on the living room AC', 'Turn on the master bedroom AC'] }
      withAc.forEach((r) => home.update(r.name, { ac: on }))
      return { text: `AC ${on ? 'on' : 'off'} in ${named.length ? list(withAc.map((r) => r.name)) : 'every room'}.`, rooms: named.length ? withAc.map((r) => r.name) : undefined, ok: true }
    }
  }

  // Curtains & blinds
  if (aboutShade && (has(t, OPEN) || has(t, CLOSE))) {
    const target = (named.length ? named : rooms).filter((r) => r.shade)
    const open = has(t, OPEN) && !has(t, CLOSE)
    target.forEach((r) => home.update(r.name, { shade: open ? 100 : 0 }))
    return { text: `${open ? 'Opening' : 'Closing'} the curtains and blinds in ${named.length ? list(target.map((r) => r.name)) : 'every room'}.`, rooms: named.length ? target.map((r) => r.name) : undefined, ok: true }
  }

  // TV
  if (aboutTv && (has(t, ON) || has(t, OFF))) {
    const target = (named.length ? named : rooms).filter((r) => r.tv)
    const on = has(t, ON) && !has(t, OFF)
    if (on && !named.length) return { text: 'Which TV? There is one in the living room, bedroom 4 and the media room.', chips: ['Turn on the living room TV', 'Turn on the media room TV'] }
    target.forEach((r) => home.setTv(r.name, on))
    return { text: `TV ${on ? 'on' : 'off'} in ${named.length ? list(target.map((r) => r.name)) : 'every room'}.`, rooms: named.length ? target.map((r) => r.name) : undefined, ok: true }
  }

  // Power and cost
  if (has(t, /power|energy|usage|using|\bkw|cost|bill|electric|listrik|daya|biaya|tagihan/)) {
    const kw = home.energy / 1000
    const top = Object.entries(home.loads).sort((a, b) => b[1] - a[1])[0]
    const names: Record<string, string> = { climate: 'air conditioning', ev: 'car charging', outdoor: 'the pool and garden', lighting: 'lighting', media: 'TVs and speakers', base: 'the fridge, wifi and standby devices' }
    return {
      text: `The house is using ${kw.toFixed(2)} kW right now, about ${rupiah(kw * TARIFF_IDR)} per hour. Most of it goes to ${names[top[0]]} (${(top[1] / 1000).toFixed(1)} kW).`,
      chips: ['Turn off all the AC', 'What is switched on?'],
    }
  }

  // Temperature question
  if (has(t, /temperature|how (hot|warm|cold)|suhu|panas|dingin/)) {
    const target = named.length ? named : rooms.filter((r) => r.ac)
    return { text: target.map((r) => `${r.name} ${r.temp}°C${home.states[r.name].ac ? ` (AC set to ${home.states[r.name].target}°)` : ''}`).join(', ') + '.', rooms: named.length ? named.map((r) => r.name) : undefined }
  }

  // "What's on?" for the house or for named rooms
  if (has(t, /what'?s on|what is (on|switched)|anything on|still on|status|apa (saja )?yang (menyala|nyala|hidup)|masih nyala/) || named.length) {
    const target = named.length ? named : rooms.filter((r) => home.devicesOn(r) > 0)
    if (!target.length) return { text: 'Nothing is switched on. The house is quiet.' }
    if (!named.length) {
      return {
        text: `${plural(home.lightsOnTotal, 'light')}, ${plural(home.climateOn, 'AC')} and other devices are on in ${plural(target.length, 'room')}. Here are the busiest:`,
        rooms: [...target].sort((a, b) => home.devicesOn(b) - home.devicesOn(a)).slice(0, 4).map((r) => r.name),
        chips: ['Turn off all the lights', 'How much power are we using?'],
      }
    }
    return { text: `Here is ${list(target.map((r) => r.name))}:`, rooms: target.map((r) => r.name) }
  }

  return {
    text: 'Sorry, I did not catch that. Try naming a room and a device, like "turn off the kitchen lights" or "set the bedroom AC to 24°".',
    chips: STARTERS.slice(0, 4),
  }
}
