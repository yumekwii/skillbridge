import { useEffect, useRef, useState } from 'react'
import { useLocation } from 'react-router-dom'

type RequestStateDetail = { activeCount?: number }

/**
 * App-wide top progress indicator.
 * - Tracks all API calls made through apiRequest().
 * - Briefly signals client-side route changes, including back/forward navigation.
 * - Lives beside AppProvider in main.tsx so it is visible on login and every role.
 */
export function GlobalTopProgress() {
  const location = useLocation()
  const routeKey = `${location.pathname}${location.search}${location.hash}`
  const previousRoute = useRef(routeKey)
  const navigationTimer = useRef<number | undefined>(undefined)
  const [apiActive, setApiActive] = useState(false)
  const [navigationActive, setNavigationActive] = useState(false)
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    const handleRequestState = (event: Event) => {
      const activeCount = (event as CustomEvent<RequestStateDetail>).detail?.activeCount ?? 0
      setApiActive(activeCount > 0)
    }

    window.addEventListener('skillbridge:request-state', handleRequestState)
    return () => window.removeEventListener('skillbridge:request-state', handleRequestState)
  }, [])

  useEffect(() => {
    if (previousRoute.current === routeKey) return
    previousRoute.current = routeKey
    setNavigationActive(true)

    if (navigationTimer.current !== undefined) {
      window.clearTimeout(navigationTimer.current)
    }
    navigationTimer.current = window.setTimeout(() => {
      setNavigationActive(false)
      navigationTimer.current = undefined
    }, 420)

    return () => {
      if (navigationTimer.current !== undefined) {
        window.clearTimeout(navigationTimer.current)
        navigationTimer.current = undefined
      }
    }
  }, [routeKey])

  const active = apiActive || navigationActive

  useEffect(() => {
    // Ignore ultra-fast requests so the bar does not flicker on every tiny call.
    const timer = window.setTimeout(() => setVisible(active), active ? 90 : (visible ? 180 : 0))
    return () => window.clearTimeout(timer)
  }, [active, visible])

  return (
    <div
      className={`sb-top-progress${visible ? ' is-visible' : ''}`}
      role="progressbar"
      aria-label="Loading SkillBridge"
      aria-valuetext={visible ? 'Content is loading' : 'Content loaded'}
      aria-hidden={!visible}
    >
      <span className="sb-top-progress-track" />
      <span className="sb-top-progress-bar" />
    </div>
  )
}
