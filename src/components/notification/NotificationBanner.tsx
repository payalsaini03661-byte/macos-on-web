import { useEffect, useRef } from 'react'
import notificationSound from '../../../notification_o14egLP.mp3'
import { createGlassCard, setGlassCardBackground } from '../top bar/glass-card.js'
import { getDesktopCanvas, refreshDesktopBackdrop } from '../../desktop-canvas'
import './NotificationBanner.css'

const CARD_W = 344
const CARD_H = 66
const RIGHT_PAD = 14
const TOP_OFFSET = 40
const AUTO_DISMISS_MS = 4500
const SLIDE_IN_MS = 340
const SLIDE_OUT_MS = 280

function getBannerPosition() {
  const width = Math.min(CARD_W, Math.max(260, window.innerWidth - RIGHT_PAD * 2))
  return {
    width,
    x: window.innerWidth - RIGHT_PAD - width * 0.5,
    offscreenX: window.innerWidth + width * 0.5 + 24,
    y: TOP_OFFSET + CARD_H * 0.5,
  }
}

function getAppIconUrl(id: string): string {
  return new URL(`../dock/icons/${id}.png`, import.meta.url).href
}

export interface NotificationData {
  id: number
  appId: string
  title: string
  message: string
}

interface NotificationBannerProps {
  notification: NotificationData | null
  onDismiss: () => void
}

export function NotificationBanner({ notification, onDismiss }: NotificationBannerProps) {
  const onDismissRef = useRef(onDismiss)
  onDismissRef.current = onDismiss

  useEffect(() => {
    if (!notification) return

    refreshDesktopBackdrop()
    const canvas = getDesktopCanvas()
    if (canvas) setGlassCardBackground(canvas)

    const pos = getBannerPosition()
    const card = createGlassCard({
      width: pos.width,
      height: CARD_H,
      radius: 24,
      x: pos.offscreenX,
      y: pos.y,
      initialAnim: 1,
      tintStrength: 0.35,
      borderBoost: 1.12,
      glowBoost: 1.1,
      blurMix: 0.8,
      clamp: false,
      draggable: false,
      onClick: () => dismiss(),
    })

    card.element.classList.add('notification-banner-card')
    card.element.innerHTML = ''

    const iconEl = document.createElement('img')
    iconEl.className = 'notification-banner-icon'
    iconEl.src = getAppIconUrl(notification.appId)
    iconEl.alt = ''
    iconEl.draggable = false

    const bodyEl = document.createElement('div')
    bodyEl.className = 'notification-banner-body'

    const titleEl = document.createElement('div')
    titleEl.className = 'notification-banner-title'
    titleEl.textContent = notification.title

    const msgEl = document.createElement('div')
    msgEl.className = 'notification-banner-message'
    msgEl.textContent = notification.message

    bodyEl.append(titleEl, msgEl)
    card.element.append(iconEl, bodyEl)

    const audio = new Audio(notificationSound)
    audio.volume = 0.7
    void audio.play().catch(() => {})

    let closed = false
    let timerId: number | null = null
    let animRafId: number | null = null
    let currentX = pos.offscreenX

    const animateSlide = (
      fromX: number,
      toX: number,
      duration: number,
      ease: (t: number) => number,
      onDone?: () => void,
    ) => {
      if (animRafId !== null) {
        window.cancelAnimationFrame(animRafId)
        animRafId = null
      }
      const start = performance.now()
      const tick = (now: number) => {
        const t = Math.min((now - start) / duration, 1)
        const p = ease(t)
        const latest = getBannerPosition()
        const targetTo = toX === pos.x ? latest.x : latest.offscreenX
        currentX = fromX + (targetTo - fromX) * p
        card.setPosition(currentX, latest.y)
        if (t < 1) {
          animRafId = window.requestAnimationFrame(tick)
        } else {
          animRafId = null
          onDone?.()
        }
      }
      animRafId = window.requestAnimationFrame(tick)
    }

    animateSlide(pos.offscreenX, pos.x, SLIDE_IN_MS, (t) => 1 - Math.pow(1 - t, 3))

    const dismiss = () => {
      if (closed) return
      closed = true
      if (timerId !== null) {
        window.clearTimeout(timerId)
        timerId = null
      }
      const latest = getBannerPosition()
      animateSlide(
        currentX,
        latest.offscreenX,
        SLIDE_OUT_MS,
        (t) => t * t * t,
        () => onDismissRef.current(),
      )
    }

    timerId = window.setTimeout(dismiss, AUTO_DISMISS_MS)

    const handleResize = () => {
      if (closed) return
      const next = getBannerPosition()
      currentX = next.x
      card.setPosition(next.x, next.y)
    }
    window.addEventListener('resize', handleResize)

    return () => {
      closed = true
      if (timerId !== null) window.clearTimeout(timerId)
      if (animRafId !== null) window.cancelAnimationFrame(animRafId)
      window.removeEventListener('resize', handleResize)
      audio.pause()
      card.destroy()
    }
  }, [notification])

  return null
}
