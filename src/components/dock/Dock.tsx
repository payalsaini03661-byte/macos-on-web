import { useEffect, useRef } from 'react'
import { createPill, setPillBackground } from './mac.js'
import { getDesktopCanvas } from '../../desktop-canvas'
import './Dock.css'

const DOCK_HEIGHT = 65
const DOCK_BOTTOM_PAD = 14
const DOCK_REST_MARGIN = 96
const DOCK_MAX_MARGIN = 12

const DOCK_ICONS = [
  'finder',
  'appstore',
  'safari',
  'chrome',
  'whatsapp',
  'mirroring',
  'facetime',
  'settings',
  'notes',
  'calculator',
  'terminal',
  'mail',
  'clock',
  'xcode',
  'messages',
  'phone',
  'music',
  'photos',
  'calendar',
  'maps',
  'preview',
  'reminders',
  'voicememos',
  'weather',
  'freeform',
  'passwords',
  'shortcuts',
  'tv',
  'quicktime',
] as const

const APP_LABELS: Record<string, string> = {
  finder: 'Finder',
  appstore: 'App Store',
  safari: 'Safari',
  chrome: 'Google Chrome',
  whatsapp: 'WhatsApp',
  mirroring: 'iPhone Mirroring',
  facetime: 'FaceTime',
  settings: 'System Settings',
  notes: 'Notes',
  calculator: 'Calculator',
  terminal: 'Terminal',
  mail: 'Mail',
  clock: 'Clock',
  xcode: 'Xcode',
  messages: 'Messages',
  phone: 'Phone',
  music: 'Music',
  photos: 'Photos',
  calendar: 'Calendar',
  maps: 'Maps',
  preview: 'Preview',
  reminders: 'Reminders',
  voicememos: 'Voice Memos',
  weather: 'Weather',
  freeform: 'Freeform',
  passwords: 'Passwords',
  shortcuts: 'Shortcuts',
  tv: 'TV',
  quicktime: 'QuickTime Player',
  trash: 'Trash',
}

const ICON_SIZE = 58
const ICON_GAP = 2
const DIVIDER_SPACE = 9
const DOCK_PAD_X = 6
const MAX_MAG_SCALE = 1.62
const IDEAL_DOCK_WIDTH =
  (DOCK_ICONS.length + 1) * ICON_SIZE +
  DOCK_ICONS.length * ICON_GAP +
  DIVIDER_SPACE +
  DOCK_PAD_X

const TOOLTIP_HEIGHT = 30
const TOOLTIP_GAP = 16

function getRestGeometry() {
  const width = Math.max(240, Math.min(IDEAL_DOCK_WIDTH, window.innerWidth - DOCK_REST_MARGIN))
  const x = window.innerWidth * 0.5
  const y = window.innerHeight - DOCK_HEIGHT * 0.5 - DOCK_BOTTOM_PAD
  return { width, height: DOCK_HEIGHT, x, y }
}

interface DockItemEntry {
  el: HTMLDivElement
  name: string
  label: string
  scale: number
  targetScale: number
  restX: number
  isAfterDivider: boolean
}

export interface MinimizedDockWindow {
  id: string
  label: string
  appIcon: string
  hidePreview?: boolean
}

interface DockProps {
  onAppClick?: (appName: string) => void
  openApps?: string[]
  minimizedWindows?: MinimizedDockWindow[]
  onRestoreWindow?: (windowId: string) => void
}

export function Dock({
  onAppClick,
  openApps = [],
  minimizedWindows = [],
  onRestoreWindow,
}: DockProps) {
  const onAppClickRef = useRef(onAppClick)
  const onRestoreWindowRef = useRef(onRestoreWindow)
  const syncMinimizedRef = useRef<((wins: MinimizedDockWindow[]) => void) | null>(null)
  const syncOpenAppsRef = useRef<((apps: string[]) => void) | null>(null)
  useEffect(() => {
    onAppClickRef.current = onAppClick
    onRestoreWindowRef.current = onRestoreWindow
  }, [onAppClick, onRestoreWindow])

  useEffect(() => {
    syncMinimizedRef.current?.(minimizedWindows)
  }, [minimizedWindows])

  useEffect(() => {
    syncOpenAppsRef.current?.(openApps)
  }, [openApps])

  useEffect(() => {
    const desktopCanvas = getDesktopCanvas()
    if (desktopCanvas) setPillBackground(desktopCanvas)

    const initial = getRestGeometry()
    const dockBar = createPill({
      width: initial.width,
      height: initial.height,
      x: initial.x,
      y: initial.y,
      icon: null,
      title: '',
      status: '',
      draggable: false,
    })

    dockBar.element.classList.add('dock-bar')
    dockBar.element.innerHTML = ''

    const itemsEl = document.createElement('div')
    itemsEl.className = 'dock-items'

    const dockItems: DockItemEntry[] = []

    const addDockIcon = (name: string) => {
      const item = document.createElement('div')
      item.className = 'dock-item'
      item.dataset.app = name
      item.addEventListener('click', () => {
        onAppClickRef.current?.(name)
      })
      const img = document.createElement('img')
      img.src = new URL(`./icons/${name}.png`, import.meta.url).href
      img.alt = APP_LABELS[name] || name
      item.appendChild(img)
      const dot = document.createElement('span')
      dot.className = 'dock-open-dot'
      item.appendChild(dot)
      itemsEl.appendChild(item)
      dockItems.push({
        el: item,
        name,
        label: APP_LABELS[name] || name,
        scale: 1,
        targetScale: 1,
        restX: 0,
        isAfterDivider: false,
      })
    }

    for (const name of DOCK_ICONS) {
      addDockIcon(name)
    }

    const divider = document.createElement('div')
    divider.className = 'dock-divider'
    divider.dataset.dockDivider = 'true'
    itemsEl.appendChild(divider)

    addDockIcon('trash')
    dockItems[dockItems.length - 1].isAfterDivider = true
    dockBar.element.appendChild(itemsEl)

    const tooltip = createPill({
      width: 90,
      height: TOOLTIP_HEIGHT,
      x: window.innerWidth * 0.5,
      y: window.innerHeight - DOCK_HEIGHT - DOCK_BOTTOM_PAD - 30,
      icon: null,
      title: '',
      status: '',
      draggable: false,
      visible: false,
      pointer: true,
    })
    tooltip.element.classList.add('dock-tooltip')
    tooltip.element.innerHTML = ''
    const tooltipLabel = document.createElement('span')
    tooltipLabel.className = 'dock-tooltip-label'
    tooltip.element.appendChild(tooltipLabel)

    let activeItem: DockItemEntry | null = null
    let lastTooltipText = ''
    let lastTooltipWidth = 90

    let baseSize = ICON_SIZE
    let targetBaseSize = ICON_SIZE
    let baseGap = ICON_GAP
    let targetBaseGap = ICON_GAP
    let restDockWidth = initial.width
    let isHovering = false
    let pointerClientX = 0
    let rafId: number | null = null
    let lastTime = 0

    const updateTooltip = () => {
      if (!isHovering || !activeItem) {
        tooltip.update({ visible: false })
        return
      }
      if (activeItem.label !== lastTooltipText) {
        lastTooltipText = activeItem.label
        tooltipLabel.textContent = lastTooltipText
        tooltip.element.style.display = 'flex'
        lastTooltipWidth = Math.max(56, Math.ceil(tooltipLabel.getBoundingClientRect().width) + 28)
      }
      const rect = activeItem.el.getBoundingClientRect()
      const tx = Math.min(
        Math.max(rect.left + rect.width * 0.5, lastTooltipWidth * 0.5 + 8),
        window.innerWidth - lastTooltipWidth * 0.5 - 8,
      )
      const ty = rect.top - TOOLTIP_HEIGHT * 0.5 - TOOLTIP_GAP
      tooltip.update({
        visible: true,
        width: lastTooltipWidth,
        height: TOOLTIP_HEIGHT,
        x: tx,
        y: ty,
      })
    }

    const computeRestMetrics = (immediate = false) => {
      const rest = getRestGeometry()
      restDockWidth = rest.width
      const count = dockItems.length
      const available = restDockWidth - DOCK_PAD_X - DIVIDER_SPACE
      const scale = Math.min(1, available / (count * ICON_SIZE + (count - 1) * ICON_GAP))
      targetBaseGap = Math.max(1, ICON_GAP * scale)
      targetBaseSize = Math.min(ICON_SIZE, (available - (count - 1) * targetBaseGap) / count)
      if (immediate) {
        baseGap = targetBaseGap
        baseSize = targetBaseSize
      }

      const bottomPad = Math.max(2, (DOCK_HEIGHT - targetBaseSize) * 0.5)
      itemsEl.style.paddingBottom = `${bottomPad}px`
      itemsEl.style.gap = `${baseGap}px`

      const totalRest = count * targetBaseSize + (count - 1) * targetBaseGap + DIVIDER_SPACE
      let cursor = -totalRest * 0.5
      for (let i = 0; i < count; i++) {
        if (dockItems[i].isAfterDivider) {
          cursor += DIVIDER_SPACE
        }
        dockItems[i].restX = cursor + targetBaseSize * 0.5
        cursor += targetBaseSize + targetBaseGap
      }
    }

    const updateTargets = () => {
      if (!isHovering) {
        activeItem = null
        for (const item of dockItems) {
          item.targetScale = 1
        }
        return
      }

      const dockCenterX = window.innerWidth * 0.5
      const localX = pointerClientX - dockCenterX
      const radius = baseSize * 2.85
      let closest: DockItemEntry | null = null
      let closestDist = Infinity

      for (const item of dockItems) {
        const dist = Math.abs(localX - item.restX)
        if (dist < closestDist) {
          closestDist = dist
          closest = item
        }
        if (dist >= radius) {
          item.targetScale = 1
        } else {
          const t = 1 - dist / radius
          const bell = 0.5 * (1 - Math.cos(Math.PI * t))
          item.targetScale = 1 + (MAX_MAG_SCALE - 1) * bell
        }
      }
      activeItem = closest
    }

    const applyFrameLayout = () => {
      const count = dockItems.length
      let sumWidths = 0
      for (const item of dockItems) {
        sumWidths += baseSize * item.scale
      }
      const extraGap = Math.min(4, baseGap + 1.5)
      let totalGap = 0
      for (let i = 0; i < count - 1; i++) {
        const avgScale = 0.5 * (dockItems[i].scale + dockItems[i + 1].scale)
        totalGap += baseGap + (extraGap - baseGap) * Math.min(1, avgScale - 1)
      }
      const rawDockWidth = sumWidths + totalGap + DIVIDER_SPACE + DOCK_PAD_X
      const maxAllowed = Math.max(restDockWidth, window.innerWidth - DOCK_MAX_MARGIN)
      const clampFactor = rawDockWidth > maxAllowed ? maxAllowed / rawDockWidth : 1
      const nextDockWidth = Math.min(rawDockWidth, maxAllowed)

      itemsEl.style.gap = `${baseGap * clampFactor}px`

      for (const item of dockItems) {
        const s = item.scale
        const size = baseSize * s * clampFactor
        const lift = (s - 1) * 5
        item.el.style.width = `${size}px`
        item.el.style.height = `${size}px`
        item.el.style.transform = lift > 0.05 ? `translateY(${-lift}px)` : ''
      }

      dockBar.update({
        width: nextDockWidth,
        height: DOCK_HEIGHT,
        x: window.innerWidth * 0.5,
        y: window.innerHeight - DOCK_HEIGHT * 0.5 - DOCK_BOTTOM_PAD,
      })

      updateTooltip()
    }

    const tick = (now: number) => {
      const dt = lastTime ? Math.min(0.05, (now - lastTime) / 1000) : 1 / 60
      lastTime = now
      const lerp = 1 - Math.exp(-dt * 18)

      updateTargets()

      let settled = !isHovering
      if (Math.abs(targetBaseSize - baseSize) > 0.05) {
        baseSize += (targetBaseSize - baseSize) * lerp
        settled = false
      } else {
        baseSize = targetBaseSize
      }
      if (Math.abs(targetBaseGap - baseGap) > 0.02) {
        baseGap += (targetBaseGap - baseGap) * lerp
        settled = false
      } else {
        baseGap = targetBaseGap
      }

      for (const item of dockItems) {
        const diff = item.targetScale - item.scale
        if (Math.abs(diff) > 0.0005) {
          item.scale += diff * lerp
          settled = false
        } else {
          item.scale = item.targetScale
        }
      }

      applyFrameLayout()

      if (settled) {
        rafId = null
        lastTime = 0
      } else {
        rafId = requestAnimationFrame(tick)
      }
    }

    const startAnim = () => {
      if (rafId === null) {
        lastTime = 0
        rafId = requestAnimationFrame(tick)
      }
    }

    const isInDockZone = (clientX: number, clientY: number) => {
      const rect = dockBar.element.getBoundingClientRect()
      const topBound = rect.top - baseSize * (MAX_MAG_SCALE - 1) - 14
      return (
        clientX >= rect.left - 16 &&
        clientX <= rect.right + 16 &&
        clientY >= topBound &&
        clientY <= rect.bottom + 12
      )
    }

    const onPointerEnter = (e: PointerEvent) => {
      isHovering = true
      pointerClientX = e.clientX
      startAnim()
    }

    const onWindowPointerMove = (e: PointerEvent) => {
      if (isHovering) {
        if (isInDockZone(e.clientX, e.clientY)) {
          pointerClientX = e.clientX
          startAnim()
        } else {
          isHovering = false
          startAnim()
        }
      }
    }

    const onPointerLeave = (e: PointerEvent) => {
      if (!isInDockZone(e.clientX, e.clientY)) {
        isHovering = false
        startAnim()
      }
    }

    const onResize = () => {
      computeRestMetrics()
      applyFrameLayout()
    }

    dockBar.element.addEventListener('pointerenter', onPointerEnter)
    window.addEventListener('pointermove', onWindowPointerMove)
    dockBar.element.addEventListener('pointerleave', onPointerLeave)
    window.addEventListener('resize', onResize)

    const syncMinimizedWindows = (wins: MinimizedDockWindow[]) => {
      const existingById = new Map<string, DockItemEntry>()
      for (let i = dockItems.length - 1; i >= 0; i--) {
        const entry = dockItems[i]
        const minId = entry.el.dataset.minimizedId
        if (minId) {
          if (wins.some((w) => w.id === minId)) {
            existingById.set(minId, entry)
          } else {
            entry.el.remove()
            dockItems.splice(i, 1)
          }
        }
      }

      const trashIdx = dockItems.findIndex((d) => d.name === 'trash')
      const trashEntry = trashIdx >= 0 ? dockItems[trashIdx] : null
      if (trashEntry) {
        trashEntry.isAfterDivider = wins.length === 0
      }

      wins.forEach((win, idx) => {
        const existing = existingById.get(win.id)
        if (existing) {
          existing.el.classList.toggle('is-landing', Boolean(win.hidePreview))
          existing.isAfterDivider = idx === 0
          return
        }

        const item = document.createElement('div')
        item.className = `dock-item dock-minimized-item${win.hidePreview ? ' is-landing' : ''}`
        item.dataset.minimizedId = win.id

        const preview = document.createElement('div')
        preview.className = 'dock-minimized-preview'
        const badge = document.createElement('img')
        badge.className = 'dock-minimized-badge'
        badge.src = new URL(`./icons/${win.appIcon}.png`, import.meta.url).href
        badge.alt = win.label
        preview.appendChild(badge)
        item.appendChild(preview)

        item.addEventListener('click', () => {
          onRestoreWindowRef.current?.(win.id)
        })

        if (trashEntry) {
          itemsEl.insertBefore(item, trashEntry.el)
        } else {
          itemsEl.appendChild(item)
        }

        const insertIdx = dockItems.findIndex((d) => d.name === 'trash')
        const entry: DockItemEntry = {
          el: item,
          name: `minimized-${win.id}`,
          label: win.label,
          scale: 0.05,
          targetScale: 1,
          restX: 0,
          isAfterDivider: idx === 0,
        }
        if (insertIdx >= 0) {
          dockItems.splice(insertIdx, 0, entry)
        } else {
          dockItems.push(entry)
        }
      })

      computeRestMetrics(false)
      applyFrameLayout()
      startAnim()
    }

    const syncOpenApps = (apps: string[]) => {
      const openSet = new Set(apps)
      for (const entry of dockItems) {
        if (entry.el.dataset.app) {
          entry.el.classList.toggle('is-open', openSet.has(entry.name))
        }
      }
    }

    syncMinimizedRef.current = syncMinimizedWindows
    syncOpenAppsRef.current = syncOpenApps

    computeRestMetrics(true)
    applyFrameLayout()

    return () => {
      syncMinimizedRef.current = null
      syncOpenAppsRef.current = null
      if (rafId !== null) cancelAnimationFrame(rafId)
      dockBar.element.removeEventListener('pointerenter', onPointerEnter)
      window.removeEventListener('pointermove', onWindowPointerMove)
      dockBar.element.removeEventListener('pointerleave', onPointerLeave)
      window.removeEventListener('resize', onResize)
      tooltip.destroy()
      dockBar.destroy()
    }
  }, [])

  return null
}
