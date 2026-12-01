import { useEffect, useRef } from 'react'
import { createPill, setPillBackground, type PillInstance } from '../control centre/pill.js'
import { getDesktopCanvas, refreshDesktopBackdrop } from '../../../desktop-canvas'
import './Spotlight.css'

const CIRCLE_SIZE = 54
const PILL_H = 54
const MAX_PILL_W = 430
const PILL_CIRCLE_GAP = 10
const CIRCLE_GAP = 8

const ICONS = {
  search: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round">
    <circle cx="10.8" cy="10.8" r="6.8"/>
    <path d="m15.9 15.9 4.6 4.6"/>
  </svg>`,
  apps: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
    <path d="M12 4.4 6.2 17.8"/>
    <path d="M12 4.4 17.8 17.8"/>
    <path d="M4.8 14.4h14.4"/>
  </svg>`,
  files: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
    <path d="M3.5 7.5a2 2 0 0 1 2-2h4l2 2.2h7a2 2 0 0 1 2 2v7.8a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2V7.5Z"/>
  </svg>`,
  actions: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
    <path d="m12 4.2 7.2 4.4L12 13 4.8 8.6 12 4.2Z"/>
    <path d="m4.8 13.4 7.2 4.4 7.2-4.4"/>
  </svg>`,
  clipboard: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">
    <path d="M9 5.5H7.2a1.7 1.7 0 0 0-1.7 1.7v10.6a1.7 1.7 0 0 0 1.7 1.7h6.6a1.7 1.7 0 0 0 1.7-1.7V16"/>
    <path d="M9.5 4.5h5.2l3.8 3.8v7.5a1.7 1.7 0 0 1-1.7 1.7h-6.6a1.7 1.7 0 0 1-1.7-1.7V6.2a1.7 1.7 0 0 1 1.7-1.7Z"/>
    <path d="M14.5 4.5v3.8h3.8"/>
  </svg>`,
}

function getLayout() {
  const vw = window.innerWidth
  const vh = window.innerHeight
  const circlesW = CIRCLE_SIZE * 4 + CIRCLE_GAP * 3
  const pillW = Math.min(MAX_PILL_W, Math.max(240, vw - 32 - PILL_CIRCLE_GAP - circlesW))
  const totalW = pillW + PILL_CIRCLE_GAP + circlesW
  const startX = (vw - totalW) * 0.5
  const y = Math.round(Math.min(Math.max(vh * 0.24, 110), vh - 90))

  return {
    pillW,
    pillX: startX + pillW * 0.5,
    circleXs: [0, 1, 2, 3].map(
      (i) => startX + pillW + PILL_CIRCLE_GAP + CIRCLE_SIZE * 0.5 + i * (CIRCLE_SIZE + CIRCLE_GAP),
    ),
    y,
  }
}

interface SpotlightProps {
  isOpen: boolean
  onClose?: () => void
}

export function Spotlight({ isOpen, onClose }: SpotlightProps) {
  const componentsRef = useRef<PillInstance[]>([])
  const inputRef = useRef<HTMLInputElement | null>(null)
  const wasOpenRef = useRef(false)
  const springRafRef = useRef<number | null>(null)
  const onCloseRef = useRef(onClose)
  onCloseRef.current = onClose

  useEffect(() => {
    const backdropCanvas = getDesktopCanvas()
    if (backdropCanvas) {
      setPillBackground(backdropCanvas)
    }

    const pos = getLayout()

    const searchPill = createPill({
      title: '',
      status: '',
      size: { width: pos.pillW, height: PILL_H },
      icon: null,
      x: pos.pillX,
      y: pos.y,
      initialAnim: 0,
      visible: false,
      draggable: false,
    })
    searchPill.element.classList.add('spotlight-search-pill')
    searchPill.element.innerHTML = ''

    const iconWrap = document.createElement('span')
    iconWrap.className = 'spotlight-search-icon'
    iconWrap.innerHTML = ICONS.search

    const input = document.createElement('input')
    input.type = 'text'
    input.className = 'spotlight-input'
    input.placeholder = 'Spotlight Search'
    input.setAttribute('aria-label', 'Spotlight Search')
    inputRef.current = input

    searchPill.element.append(iconWrap, input)
    searchPill.element.addEventListener('click', () => {
      input.focus()
    })

    const circleConfigs = [
      { key: 'apps', icon: ICONS.apps, label: 'Applications' },
      { key: 'files', icon: ICONS.files, label: 'Files' },
      { key: 'actions', icon: ICONS.actions, label: 'Actions' },
      { key: 'clipboard', icon: ICONS.clipboard, label: 'Clipboard' },
    ]

    let activeKey: string | null = null
    const circleBtns: PillInstance[] = circleConfigs.map((cfg, idx) => {
      const btn = createPill({
        title: '',
        status: '',
        size: { width: CIRCLE_SIZE, height: CIRCLE_SIZE },
        icon: cfg.icon,
        x: pos.circleXs[idx],
        y: pos.y,
        initialAnim: 0,
        visible: false,
        draggable: false,
        onClick: () => {
          activeKey = activeKey === cfg.key ? null : cfg.key
          circleBtns.forEach((b, j) => {
            b.element.classList.toggle('is-active', circleConfigs[j].key === activeKey)
          })
          input.focus()
        },
      })
      btn.element.classList.add('spotlight-circle')
      btn.element.setAttribute('aria-label', cfg.label)
      return btn
    })

    const allComponents: PillInstance[] = [searchPill, ...circleBtns]
    componentsRef.current = allComponents

    const handleResize = () => {
      const p = getLayout()
      searchPill.setPosition(p.pillX, p.y)
      circleBtns.forEach((btn, idx) => btn.setPosition(p.circleXs[idx], p.y))
    }

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && wasOpenRef.current) {
        onCloseRef.current?.()
      }
    }

    window.addEventListener('resize', handleResize)
    window.addEventListener('keydown', handleKeyDown)

    return () => {
      if (springRafRef.current !== null) {
        cancelAnimationFrame(springRafRef.current)
        springRafRef.current = null
      }
      window.removeEventListener('resize', handleResize)
      window.removeEventListener('keydown', handleKeyDown)
      allComponents.forEach((comp) => comp.destroy())
      componentsRef.current = []
      inputRef.current = null
    }
  }, [])

  useEffect(() => {
    const comps = componentsRef.current
    if (comps.length === 0) return

    if (springRafRef.current !== null) {
      cancelAnimationFrame(springRafRef.current)
      springRafRef.current = null
    }

    if (isOpen) {
      wasOpenRef.current = true
      refreshDesktopBackdrop()
      const [searchPill, ...circleBtns] = comps
      const base = getLayout()

      comps.forEach((comp) => {
        comp.update({ visible: true })
        comp.play()
      })

      // Subtle spring stretch physics: stretch outward first on open, then release to rest
      let stretch = 0
      let velocity = 21
      const stiffness = 380
      const damping = 15.5
      let lastTime = performance.now()

      const tickSpring = (now: number) => {
        const dt = Math.min((now - lastTime) / 1000, 0.032)
        lastTime = now

        const force = -stiffness * stretch - damping * velocity
        velocity += force * dt
        stretch += velocity * dt

        const pillW = Math.max(200, base.pillW + stretch * 22)
        const pillH = Math.max(40, PILL_H - stretch * 2.6)
        const circleW = Math.max(40, CIRCLE_SIZE + stretch * 5)
        const circleH = Math.max(40, CIRCLE_SIZE - stretch * 2.2)

        searchPill.update({
          width: pillW,
          height: pillH,
          x: base.pillX - stretch * 7,
          y: base.y,
        })

        circleBtns.forEach((btn, idx) => {
          btn.update({
            width: circleW,
            height: circleH,
            x: base.circleXs[idx] + stretch * (6 + idx * 4.5),
            y: base.y,
          })
        })

        if (Math.abs(stretch) < 0.004 && Math.abs(velocity) < 0.02) {
          searchPill.update({ width: base.pillW, height: PILL_H, x: base.pillX, y: base.y })
          circleBtns.forEach((btn, idx) => {
            btn.update({ width: CIRCLE_SIZE, height: CIRCLE_SIZE, x: base.circleXs[idx], y: base.y })
          })
          springRafRef.current = null
          return
        }

        springRafRef.current = requestAnimationFrame(tickSpring)
      }

      springRafRef.current = requestAnimationFrame(tickSpring)

      window.setTimeout(() => {
        inputRef.current?.focus()
      }, 60)
    } else if (wasOpenRef.current) {
      wasOpenRef.current = false
      if (inputRef.current) {
        inputRef.current.value = ''
        inputRef.current.blur()
      }
      comps.forEach((comp) => comp.close())
    }
  }, [isOpen])

  return null
}
