type RequestStateDetail = {
  activeCount?: number
}

/**
 * Triggers Chrome's native tab loading indicator during SPA/API activity by
 * navigating a tiny, off-screen, same-origin iframe. No in-page bar, custom
 * animated favicon, or document-title change is used.
 *
 * The browser controls the native throbber. Other browsers may display it
 * differently or ignore subframe loads.
 */
export function initializeTabLoadingIndicator() {
  if (typeof window === 'undefined' || typeof document === 'undefined') return

  const existingIcon = document.querySelector<HTMLLinkElement>('link[data-skillbridge-static-icon]')
  const favicon = existingIcon ?? document.createElement('link')
  if (!existingIcon) {
    favicon.rel = 'icon'
    favicon.type = 'image/png'
    favicon.setAttribute('data-skillbridge-static-icon', 'true')
    document.head.appendChild(favicon)
  }

  // Keep the normal SkillBridge favicon static. Chrome will temporarily show
  // its own native tab throbber while the hidden iframe is navigating.
  const canvas = document.createElement('canvas')
  canvas.width = 32
  canvas.height = 32
  const context = canvas.getContext('2d')
  if (context) {
    context.strokeStyle = '#750014'
    context.fillStyle = '#750014'
    context.lineWidth = 2.7
    context.lineCap = 'round'
    context.lineJoin = 'round'
    context.beginPath()
    context.moveTo(4.5, 22.5)
    context.lineTo(11.5, 15.5)
    context.lineTo(18, 21.5)
    context.lineTo(28, 10.5)
    context.stroke()
    context.beginPath()
    context.moveTo(21.5, 10.5)
    context.lineTo(28, 10.5)
    context.lineTo(28, 17)
    context.stroke()
    context.beginPath()
    context.moveTo(4.5, 27)
    context.lineTo(28, 27)
    context.stroke()
    for (const [x, y] of [[4.5, 22.5], [11.5, 15.5], [18, 21.5], [28, 10.5]]) {
      context.beginPath()
      context.arc(x, y, 1.7, 0, Math.PI * 2)
      context.fill()
    }
    favicon.href = canvas.toDataURL('image/png')
  }

  let activeRequestCount = 0
  let startTimer: number | undefined
  let activityFrame: HTMLIFrameElement | null = null
  let frameNavigationPending = false
  let navigationSequence = 0

  const makeActivityUrl = () =>
    `/api/tab-activity?cycle=${Date.now()}-${++navigationSequence}`

  const stopFrame = () => {
    if (startTimer !== undefined) {
      window.clearTimeout(startTimer)
      startTimer = undefined
    }

    const frame = activityFrame
    activityFrame = null
    frameNavigationPending = false
    if (frame) {
      frame.onload = null
      frame.src = 'about:blank'
      frame.remove()
    }
  }

  const navigateFrame = () => {
    if (activeRequestCount <= 0) {
      stopFrame()
      return
    }

    if (!activityFrame) {
      const frame = document.createElement('iframe')
      frame.setAttribute('aria-hidden', 'true')
      frame.tabIndex = -1
      frame.title = ''
      frame.style.cssText = [
        'position:fixed',
        'left:-2px',
        'top:-2px',
        'width:1px',
        'height:1px',
        'border:0',
        'opacity:0',
        'pointer-events:none',
      ].join(';')

      frame.onload = () => {
        frameNavigationPending = false
        if (activityFrame !== frame) return

        // Only renew after our own endpoint returns its expected document.
        // A blocked/rate-limited request must not create a rapid navigation loop.
        const isActivityDocument = frame.contentDocument?.documentElement
          ?.getAttribute('data-skillbridge-tab-activity') === 'ready'
        if (!isActivityDocument) {
          stopFrame()
          return
        }

        if (activeRequestCount > 0) {
          // Keep the browser-native tab throbber active for requests lasting
          // longer than the server's bounded activity response window.
          navigateFrame()
        } else {
          stopFrame()
        }
      }

      activityFrame = frame
      frameNavigationPending = true
      frame.src = makeActivityUrl()
      document.body.appendChild(frame)
      return
    }

    if (frameNavigationPending) return
    frameNavigationPending = true
    activityFrame.src = makeActivityUrl()
  }

  const handleRequestState = (event: Event) => {
    const detail = (event as CustomEvent<RequestStateDetail>).detail
    activeRequestCount = Math.max(0, Number(detail?.activeCount) || 0)

    if (activeRequestCount > 0) {
      if (!activityFrame && startTimer === undefined) {
        // Avoid triggering browser tab activity for very fast API requests.
        startTimer = window.setTimeout(() => {
          startTimer = undefined
          navigateFrame()
        }, 100)
      }
      return
    }

    stopFrame()
  }

  window.addEventListener('skillbridge:request-state', handleRequestState)
}
