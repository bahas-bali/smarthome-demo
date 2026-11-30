import { lazy, Suspense, useEffect, useState } from 'react'
import Launcher from './Launcher'
import { isDashboard, saveLast } from './dashboards/registry'
import type { DashboardId } from './dashboards/registry'

const Villa = lazy(() => import('./App'))
const Tiles = lazy(() => import('./dashboards/Tiles'))
const Switchplate = lazy(() => import('./dashboards/Switchplate'))
const Overview = lazy(() => import('./dashboards/Overview'))
const Wall = lazy(() => import('./dashboards/Wall'))
const Assistant = lazy(() => import('./dashboards/Assistant'))

function routeFromUrl(): DashboardId | null {
  const raw = window.location.pathname.replace(/^\/+|\/+$/g, '').toLowerCase()
  // Dashboards that were replaced keep their old links working.
  const seg = ({ blueprint: 'tiles', console: 'overview' } as Record<string, string>)[raw] ?? raw
  if (isDashboard(seg)) return seg
  // Older links (/?room=Garage&page=energy…) were made for the Villa dashboard.
  if (!seg && /[?&](room|page|sky|tv|on|shade)=/.test(window.location.search)) return 'villa'
  return null
}

export default function Root() {
  const [route, setRoute] = useState<DashboardId | null>(routeFromUrl)

  useEffect(() => {
    const onPop = () => setRoute(routeFromUrl())
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [])

  useEffect(() => {
    document.title = route ? `Villa Magnolia · ${route[0].toUpperCase()}${route.slice(1)}` : 'Villa Magnolia · Choose a dashboard'
    if (route) saveLast(route)
  }, [route])

  const go = (id: DashboardId | null) => {
    const url = id ? `/${id}${id === 'villa' ? window.location.search : ''}` : '/'
    window.history.pushState(null, '', url)
    setRoute(id)
    window.scrollTo(0, 0)
  }
  const exit = () => go(null)

  return (
    <Suspense fallback={<div className="route-loading" role="status">Opening dashboard…</div>}>
      {route === null && <Launcher onOpen={go} />}
      {route === 'villa' && <Villa onExit={exit} />}
      {route === 'tiles' && <Tiles onExit={exit} />}
      {route === 'switchplate' && <Switchplate onExit={exit} />}
      {route === 'overview' && <Overview onExit={exit} />}
      {route === 'wall' && <Wall onExit={exit} />}
      {route === 'assistant' && <Assistant onExit={exit} />}
    </Suspense>
  )
}
