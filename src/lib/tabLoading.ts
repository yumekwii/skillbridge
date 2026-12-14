type RequestStateDetail = {
  activeCount?: number
}

const BRAND_COLOR = '#750014'
const TRACK_COLOR = '#E8DADD'
const LOADING_TITLE = 'Loading… | SkillBridge'

/**
 * Mirrors the browser tab's native loading affordance for SPA/API work.
 * Browsers own their native tab spinner, so this animates the SkillBridge
 * favicon while the app's shared API request tracker reports active requests.
 */
export function initializeTabLoadingIndicator() {
  if (typeof window === 'undefined' || typeof document === 'undefined') return

  const existing = document.querySelector<HTMLLinkElement>('link[data-skillbridge-tab-icon]')
  const favicon = existing ?? document.createElement('link')
  if (!existing) {
    favicon.rel = 'icon'
    favicon.type = 'image/png'
    favicon.setAttribute('data-skillbridge-tab-icon', 'true')
    document.head.appendChild(favicon)
  }

  const canvas = document.createElement('canvas')
  canvas.width = 32
  canvas.height = 32
  const context = canvas.getContext('2d')
  if (!context) return

  const originalTitle = document.title || 'SkillBridge'
  let activeRequestCount = 0
  let startTimer: number | undefined
  let animationFrame = 0
  let lastFrameAt = 0
  let angle = -Math.PI / 2
  let isAnimating = false

  const publishCanvasIcon = () => {
    favicon.href = canvas.toDataURL('image/png')
  }

  const drawBrandIcon = () => {
    context.clearRect(0, 0, 32, 32)
    context.strokeStyle = BRAND_COLOR
    context.fillStyle = BRAND_COLOR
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

    publishCanvasIcon()
  }

  const drawLoadingFrame = (timestamp: number) => {
    if (!isAnimating) return
    animationFrame = window.requestAnimationFrame(drawLoadingFrame)
    if (timestamp - lastFrameAt < 75) return
    lastFrameAt = timestamp
    angle = (angle + 0.28) % (Math.PI * 2)

    context.clearRect(0, 0, 32, 32)
    context.lineWidth = 3
    context.lineCap = 'round'
    context.strokeStyle = TRACK_COLOR
    context.beginPath()
    context.arc(16, 16, 11.2, 0, Math.PI * 2)
    context.stroke()

    context.strokeStyle = BRAND_COLOR
    context.beginPath()
    context.arc(16, 16, 11.2, angle, angle + Math.PI * 1.35)
    context.stroke()

    context.fillStyle = BRAND_COLOR
    context.beginPath()
    context.arc(16, 16, 2, 0, Math.PI * 2)
    context.fill()
    publishCanvasIcon()
  }

  const startAnimation = () => {
    if (isAnimating || activeRequestCount <= 0) return
    isAnimating = true
    document.title = LOADING_TITLE
    lastFrameAt = 0
    animationFrame = window.requestAnimationFrame(drawLoadingFrame)
  }

  const stopAnimation = () => {
    if (startTimer !== undefined) {
      window.clearTimeout(startTimer)
      startTimer = undefined
    }
    if (isAnimating) {
      isAnimating = false
      window.cancelAnimationFrame(animationFrame)
    }
    document.title = originalTitle
    drawBrandIcon()
  }

  const handleRequestState = (event: Event) => {
    const detail = (event as CustomEvent<RequestStateDetail>).detail
    activeRequestCount = Math.max(0, Number(detail?.activeCount) || 0)

    if (activeRequestCount > 0) {
      if (!isAnimating && startTimer === undefined) {
        // Avoid flashing the tab icon for very quick requests.
        startTimer = window.setTimeout(() => {
          startTimer = undefined
          startAnimation()
        }, 100)
      }
      return
    }

    stopAnimation()
  }

  drawBrandIcon()
  window.addEventListener('skillbridge:request-state', handleRequestState)
}
