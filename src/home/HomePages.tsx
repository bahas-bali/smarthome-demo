import './HomePages.css'
import EnergyPage from '../EnergyPage'
import CamerasPage from '../CamerasPage'
import { useHome, useNow } from './useHome'
import type { PageTheme } from './pages'

/** The Villa dashboard's Energy page, fed from the shared home and recoloured to match the dashboard around it. */
export function EnergyView({ theme }: { theme: PageTheme }) {
  const home = useHome()
  const now = useNow()
  return (
    <div className={`hp hp-${theme}`}>
      <EnergyPage
        now={now} loads={home.loads} ev={home.ev} evOn={home.evOn} evKw={home.evKw}
        onEvToggle={() => home.toggleExtra('Garage:ev')} onEvLimit={home.setEvLimit}
      />
    </div>
  )
}

export function CamerasView({ theme }: { theme: PageTheme }) {
  return (
    <div className={`hp hp-${theme}`}>
      <CamerasPage />
    </div>
  )
}
