import { lazy } from 'react'

/** The three sections every dashboard offers, the same ones the Villa sidebar has. */
export type PageId = 'home' | 'energy' | 'cameras'

export const PAGES: { id: PageId; label: string; icon: string }[] = [
  { id: 'home', label: 'Home', icon: 'home' },
  { id: 'energy', label: 'Energy', icon: 'energy' },
  { id: 'cameras', label: 'Cameras', icon: 'camera' },
]

/** Theme the shared Energy and Cameras pages to sit inside a dashboard. */
export type PageTheme = 'light' | 'warm' | 'dark' | 'glass'

// Loaded only when someone opens Energy or Cameras, so each dashboard's own page stays light.
export const EnergyView = lazy(() => import('./HomePages').then((m) => ({ default: m.EnergyView })))
export const CamerasView = lazy(() => import('./HomePages').then((m) => ({ default: m.CamerasView })))

/** Opens straight on Energy or Cameras when the link says so (?page=energy), like the Villa dashboard does. */
export function initialPage(): PageId {
  const p = new URLSearchParams(window.location.search).get('page')
  return p === 'energy' || p === 'cameras' ? p : 'home'
}
