import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import {
  AppWindow,
  ArrowDownToLine,
  ChevronLeft,
  ChevronRight,
  Clock,
  Cloud,
  Columns,
  FileText,
  Folder,
  GalleryHorizontalEnd,
  HardDrive,
  Home,
  LayoutGrid,
  List,
  Monitor,
  MoreHorizontal,
  Plus,
  Search,
  Share,
  Tag,
  Users,
} from 'lucide-react'
import wallpaper from '../../../../wallpaper/wallpaper.png'
import { createGenieAnimator, type GenieAnimator, type GenieRect } from '../../dock/genie.js'
import './FinderApp.css'

type SidebarSection =
  | 'Recents'
  | 'Shared'
  | 'Desktop'
  | 'Applications'
  | 'Downloads'
  | 'Documents'
  | 'iCloud Drive'
  | 'Google Drive'
  | 'apple'
  | 'Macintosh HD'

type FinderItem = {
  id: string
  kind: 'folder' | 'image'
  name: string
  imageSrc?: string
}

const DESKTOP_ITEMS: FinderItem[] = [
  { id: 'mac-dock', kind: 'folder', name: 'mac-dock' },
  { id: 'liquid-glass', kind: 'folder', name: 'Liquid Glass' },
  { id: 'screenshots', kind: 'folder', name: 'Screenshots' },
  { id: 'horizon', kind: 'image', name: 'horizon.png', imageSrc: wallpaper },
]

function MacFolderSvg() {
  return (
    <svg width="64" height="52" viewBox="0 0 64 52" fill="none" aria-hidden="true">
      <defs>
        <linearGradient id="finderBack" x1="0" y1="6.5" x2="0" y2="49.5" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#8f9094" />
          <stop offset="1" stopColor="#6f7075" />
        </linearGradient>
        <linearGradient id="finderFront" x1="0" y1="14.5" x2="0" y2="49" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#a7a8ac" />
          <stop offset="1" stopColor="#8b8c90" />
        </linearGradient>
      </defs>
      <path
        d="M6 6.5H20.2C22.5 6.5 24.4 8.4 25.8 9.7C26.8 10.6 28.3 10.6 57 10.6C62 10.6 62 15.1 62 15.1V44.5C62 49.5 57 49.5 57 49.5H7C2 49.5 2 44.5 2 44.5V11C2 6.5 6 6.5 6 6.5Z"
        fill="url(#finderBack)"
      />
      <rect x="4.5" y="12" width="55" height="9" rx="2.5" fill="#ffffff" />
      <rect x="2" y="14.5" width="60" height="34.5" rx="5" fill="url(#finderFront)" />
      <line x1="7" y1="15" x2="57" y2="15" stroke="rgba(255,255,255,0.32)" strokeWidth="0.9" />
    </svg>
  )
}

function drawSnapshotFolder(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) {
  const sx = w / 64
  const sy = h / 52
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(sx, sy)

  const backGrad = ctx.createLinearGradient(0, 6.5, 0, 49.5)
  backGrad.addColorStop(0, '#8f9094')
  backGrad.addColorStop(1, '#6f7075')
  ctx.fillStyle = backGrad
  ctx.beginPath()
  ctx.moveTo(6, 6.5)
  ctx.lineTo(20.2, 6.5)
  ctx.quadraticCurveTo(22.5, 6.5, 24.4, 8.4)
  ctx.lineTo(25.8, 9.7)
  ctx.quadraticCurveTo(26.8, 10.6, 28.3, 10.6)
  ctx.lineTo(57, 10.6)
  ctx.quadraticCurveTo(62, 10.6, 62, 15.1)
  ctx.lineTo(62, 44.5)
  ctx.quadraticCurveTo(62, 49.5, 57, 49.5)
  ctx.lineTo(7, 49.5)
  ctx.quadraticCurveTo(2, 49.5, 2, 44.5)
  ctx.lineTo(2, 11)
  ctx.quadraticCurveTo(2, 6.5, 6, 6.5)
  ctx.closePath()
  ctx.fill()

  ctx.fillStyle = '#ffffff'
  ctx.beginPath()
  ctx.roundRect(4.5, 12, 55, 9, 2.5)
  ctx.fill()

  const frontGrad = ctx.createLinearGradient(0, 14.5, 0, 49)
  frontGrad.addColorStop(0, '#a7a8ac')
  frontGrad.addColorStop(1, '#8b8c90')
  ctx.fillStyle = frontGrad
  ctx.beginPath()
  ctx.roundRect(2, 14.5, 60, 34.5, 5)
  ctx.fill()

  ctx.restore()
}

function captureFinderSnapshot(
  winEl: HTMLElement,
  winRect: DOMRect,
  activeSection: SidebarSection,
  selectedId: string | null,
) {
  const dpr = Math.min(window.devicePixelRatio || 1, 2)
  const w = winRect.width
  const h = winRect.height
  const c = document.createElement('canvas')
  c.width = Math.max(1, Math.round(w * dpr))
  c.height = Math.max(1, Math.round(h * dpr))
  const ctx = c.getContext('2d')
  if (!ctx) return c
  ctx.scale(dpr, dpr)

  // Window background
  ctx.save()
  ctx.beginPath()
  ctx.roundRect(0, 0, w, h, 14)
  ctx.clip()

  ctx.fillStyle = 'rgba(26, 26, 29, 0.94)'
  ctx.fillRect(0, 0, w, h)

  // Sidebar background
  const sidebarEl = winEl.querySelector('.finder-sidebar')
  const sidebarW = sidebarEl ? sidebarEl.getBoundingClientRect().width : 196
  ctx.fillStyle = 'rgba(42, 42, 46, 0.85)'
  ctx.fillRect(0, 0, sidebarW, h)
  ctx.fillStyle = 'rgba(255, 255, 255, 0.08)'
  ctx.fillRect(sidebarW - 1, 0, 1, h)

  // Traffic lights
  const lights = [
    { x: 22, y: 21, color: '#ff5f57' },
    { x: 42, y: 21, color: '#febc2e' },
    { x: 62, y: 21, color: '#28c840' },
  ]
  for (const l of lights) {
    ctx.beginPath()
    ctx.arc(l.x, l.y, 6, 0, Math.PI * 2)
    ctx.fillStyle = l.color
    ctx.fill()
  }

  // Sidebar items
  ctx.textBaseline = 'middle'
  ctx.font = '500 13px -apple-system, BlinkMacSystemFont, "SF Pro Text", sans-serif'
  winEl.querySelectorAll('.finder-sidebar-item').forEach((el) => {
    const r = el.getBoundingClientRect()
    const rx = r.left - winRect.left
    const ry = r.top - winRect.top
    if (el.classList.contains('is-active')) {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.14)'
      ctx.beginPath()
      ctx.roundRect(rx, ry, r.width, r.height, 7)
      ctx.fill()
    }
    ctx.fillStyle = el.classList.contains('is-active') ? '#ffffff' : 'rgba(255, 255, 255, 0.84)'
    ctx.fillText(el.textContent || '', rx + 30, ry + r.height * 0.5)
  })

  // Toolbar title & tab bar
  ctx.font = '600 14px -apple-system, BlinkMacSystemFont, "SF Pro Text", sans-serif'
  ctx.fillStyle = 'rgba(255, 255, 255, 0.94)'
  const titleEl = winEl.querySelector('.finder-title')
  if (titleEl) {
    const tr = titleEl.getBoundingClientRect()
    ctx.fillText(activeSection, tr.left - winRect.left, tr.top - winRect.top + tr.height * 0.5)
  }

  const tabEl = winEl.querySelector('.finder-tab-pill')
  if (tabEl) {
    const tr = tabEl.getBoundingClientRect()
    const tx = tr.left - winRect.left
    const ty = tr.top - winRect.top
    ctx.fillStyle = 'rgba(255, 255, 255, 0.08)'
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)'
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.roundRect(tx, ty, tr.width, tr.height, 13)
    ctx.fill()
    ctx.stroke()
    ctx.font = '500 12px -apple-system, BlinkMacSystemFont, "SF Pro Text", sans-serif'
    ctx.fillStyle = 'rgba(255, 255, 255, 0.88)'
    ctx.textAlign = 'center'
    ctx.fillText(activeSection, tx + tr.width * 0.5, ty + tr.height * 0.5)
    ctx.textAlign = 'left'
  }

  // Visible Finder items (folders & image thumbnails)
  winEl.querySelectorAll('.finder-item').forEach((el) => {
    const r = el.getBoundingClientRect()
    const ix = r.left - winRect.left
    const thumbWrap = el.querySelector('.finder-item-thumb-wrap')
    const imgEl = el.querySelector('.finder-item-img') as HTMLImageElement | null
    const nameEl = el.querySelector('.finder-item-name')
    const itemName = nameEl?.textContent || ''
    const isSel = selectedId !== null && el.classList.contains('is-selected')

    if (thumbWrap) {
      const tr = thumbWrap.getBoundingClientRect()
      const tx = tr.left - winRect.left
      const ty = tr.top - winRect.top
      if (isSel) {
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.36)'
        ctx.lineWidth = 1.5
        ctx.beginPath()
        ctx.roundRect(tx, ty, tr.width, tr.height, 10)
        ctx.stroke()
      }
      if (imgEl && imgEl.complete && imgEl.naturalWidth > 0) {
        const ir = imgEl.getBoundingClientRect()
        const imx = ir.left - winRect.left
        const imy = ir.top - winRect.top
        ctx.save()
        ctx.beginPath()
        ctx.roundRect(imx, imy, ir.width, ir.height, 4)
        ctx.clip()
        ctx.drawImage(imgEl, imx, imy, ir.width, ir.height)
        ctx.restore()
      } else {
        drawSnapshotFolder(ctx, tx + (tr.width - 64) * 0.5, ty + (tr.height - 52) * 0.5, 64, 52)
      }
    }

    if (nameEl) {
      const nr = nameEl.getBoundingClientRect()
      const nx = ix + r.width * 0.5
      const ny = nr.top - winRect.top + nr.height * 0.5
      ctx.font = '500 12px -apple-system, BlinkMacSystemFont, "SF Pro Text", sans-serif'
      if (isSel) {
        ctx.fillStyle = 'rgba(135, 135, 140, 0.68)'
        ctx.beginPath()
        ctx.roundRect(nr.left - winRect.left, nr.top - winRect.top, nr.width, nr.height, 5)
        ctx.fill()
      }
      ctx.fillStyle = 'rgba(255, 255, 255, 0.92)'
      ctx.textAlign = 'center'
      ctx.fillText(itemName, nx, ny)
      ctx.textAlign = 'left'
    }
  })

  ctx.restore()

  // Outer border
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)'
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.roundRect(0.5, 0.5, w - 1, h - 1, 14)
  ctx.stroke()

  return c
}

function getMinimizeTargetRect() {
  const minEl = document.querySelector('.dock-item[data-minimized-id="finder"]')
  if (minEl) {
    return minEl.getBoundingClientRect()
  }
  const divider = document.querySelector('[data-dock-divider="true"]')
  if (divider) {
    const r = divider.getBoundingClientRect()
    return {
      left: r.right + 4,
      top: r.top - 4,
      right: r.right + 52,
      bottom: r.bottom + 4,
      width: 48,
      height: r.height + 8,
    }
  }
  const cx = window.innerWidth * 0.5
  const bottom = window.innerHeight - 16
  return {
    left: cx - 28,
    top: bottom - 56,
    right: cx + 28,
    bottom,
    width: 56,
    height: 56,
  }
}

interface FinderAppProps {
  isOpen: boolean
  openMode: 'normal' | 'restore'
  zIndex?: number
  onFocus?: () => void
  onClose: () => void
  onMinimizeStart: () => void
  onMinimizeEnd: () => void
}

export function FinderApp({
  isOpen,
  openMode,
  zIndex = 15,
  onFocus,
  onClose,
  onMinimizeStart,
  onMinimizeEnd,
}: FinderAppProps) {
  const windowRef = useRef<HTMLDivElement | null>(null)
  const genieRef = useRef<GenieAnimator | null>(null)
  const lastWinRectRef = useRef<GenieRect | null>(null)
  const lastSnapshotRef = useRef<HTMLCanvasElement | null>(null)
  const prevOpenRef = useRef(false)
  const [activeSection, setActiveSection] = useState<SidebarSection>('Desktop')
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [viewMode, setViewMode] = useState<'grid' | 'list' | 'columns' | 'gallery'>('grid')
  const [isMaximized, setIsMaximized] = useState(false)
  const [isAnimatingGenie, setIsAnimatingGenie] = useState(false)
  const [isClosing, setIsClosing] = useState(false)
  const [pos, setPos] = useState(() => ({
    x: Math.max(24, Math.round((window.innerWidth - 800) * 0.5)),
    y: Math.max(44, Math.round((window.innerHeight - 392) * 0.45)),
  }))

  useEffect(() => {
    genieRef.current = createGenieAnimator()
  }, [])

  useLayoutEffect(() => {
    const wasOpen = prevOpenRef.current
    prevOpenRef.current = isOpen

    if (isOpen && !wasOpen && openMode === 'restore') {
      const genie = genieRef.current
      const winRect = lastWinRectRef.current
      if (!genie || !winRect) return

      if (windowRef.current) {
        windowRef.current.classList.add('is-genie-hidden')
      }
      setIsAnimatingGenie(true)
      genie.animate({
        winRect,
        getTargetRect: getMinimizeTargetRect,
        from: 1,
        to: 0,
        duration: 420,
        snapshotCanvas: lastSnapshotRef.current ?? undefined,
        onComplete: () => {
          if (windowRef.current) {
            windowRef.current.classList.remove('is-genie-hidden')
          }
          setIsAnimatingGenie(false)
        },
      })
    }
  }, [isOpen, openMode])

  const triggerNormalClose = () => {
    setIsClosing(true)
    window.setTimeout(() => {
      setIsClosing(false)
      onClose()
    }, 150)
  }

  const triggerGenieMinimize = () => {
    const winEl = windowRef.current
    const genie = genieRef.current
    if (!winEl || !genie) {
      onMinimizeStart()
      onMinimizeEnd()
      return
    }
    const rect = winEl.getBoundingClientRect()
    const winRect: GenieRect = {
      left: rect.left,
      top: rect.top,
      right: rect.right,
      bottom: rect.bottom,
      width: rect.width,
      height: rect.height,
    }
    const snapshotCanvas = captureFinderSnapshot(winEl, rect, activeSection, selectedId)
    lastWinRectRef.current = winRect
    lastSnapshotRef.current = snapshotCanvas

    setIsAnimatingGenie(true)
    onMinimizeStart()
    genie.animate({
      winRect,
      getTargetRect: getMinimizeTargetRect,
      from: 0,
      to: 1,
      duration: 460,
      snapshotCanvas,
      onComplete: () => {
        setIsAnimatingGenie(false)
        onMinimizeEnd()
      },
    })
  }

  const handleToolbarPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 || isMaximized) return
    if ((e.target as HTMLElement).closest('button')) return
    e.preventDefault()

    const startX = e.clientX
    const startY = e.clientY
    const originX = pos.x
    const originY = pos.y

    const onMove = (ev: PointerEvent) => {
      const nextX = Math.min(Math.max(8, originX + ev.clientX - startX), window.innerWidth - 240)
      const nextY = Math.min(Math.max(30, originY + ev.clientY - startY), window.innerHeight - 120)
      setPos({ x: nextX, y: nextY })
    }

    const onUp = () => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
      window.removeEventListener('pointercancel', onUp)
    }

    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
    window.addEventListener('pointercancel', onUp)
  }

  if (!isOpen) {
    return null
  }

  const items =
    activeSection === 'Desktop' || activeSection === 'Recents'
      ? DESKTOP_ITEMS
      : activeSection === 'Applications'
        ? [{ id: 'finder-app', kind: 'folder' as const, name: 'Finder.app' }]
        : []

  const sidebarItems: {
    group?: string
    items: { id: SidebarSection; Icon: typeof Clock }[]
  }[] = [
    {
      items: [
        { id: 'Recents', Icon: Clock },
        { id: 'Shared', Icon: Users },
      ],
    },
    {
      group: 'Favorites',
      items: [
        { id: 'Desktop', Icon: Monitor },
        { id: 'Applications', Icon: AppWindow },
        { id: 'Downloads', Icon: ArrowDownToLine },
        { id: 'Documents', Icon: FileText },
      ],
    },
    {
      group: 'Locations',
      items: [
        { id: 'iCloud Drive', Icon: Cloud },
        { id: 'Google Drive', Icon: Folder },
        { id: 'apple', Icon: Home },
        { id: 'Macintosh HD', Icon: HardDrive },
      ],
    },
  ]

  return (
    <div
      ref={windowRef}
      className={`finder-window${isAnimatingGenie ? ' is-genie-hidden' : ''}${openMode === 'normal' ? ' is-opening' : ''}${isMaximized ? ' is-maximized' : ''}${isClosing ? ' is-closing' : ''}`}
      style={{ left: `${pos.x}px`, top: `${pos.y}px`, zIndex }}
      onPointerDown={() => {
        onFocus?.()
        setSelectedId(null)
      }}
    >
      <aside className="finder-sidebar">
        <div className="finder-traffic-lights">
          <button
            type="button"
            className="finder-light is-close"
            aria-label="Close Finder"
            onClick={(e) => {
              e.stopPropagation()
              triggerNormalClose()
            }}
          />
          <button
            type="button"
            className="finder-light is-min"
            aria-label="Minimize Finder"
            onClick={(e) => {
              e.stopPropagation()
              triggerGenieMinimize()
            }}
          />
          <button
            type="button"
            className="finder-light is-max"
            aria-label="Maximize Finder"
            onClick={(e) => {
              e.stopPropagation()
              setIsMaximized((prev) => !prev)
            }}
          />
        </div>

        {sidebarItems.map((section, idx) => (
          <div key={section.group ?? `group-${idx}`}>
            {section.group && <div className="finder-sidebar-section">{section.group}</div>}
            {section.items.map(({ id, Icon }) => (
              <button
                key={id}
                type="button"
                className={`finder-sidebar-item${activeSection === id ? ' is-active' : ''}`}
                onClick={(e) => {
                  e.stopPropagation()
                  setActiveSection(id)
                  setSelectedId(null)
                }}
              >
                <Icon className="finder-sidebar-icon" strokeWidth={1.75} />
                <span>{id}</span>
              </button>
            ))}
          </div>
        ))}
      </aside>

      <section className="finder-main">
        <header className="finder-toolbar" onPointerDown={handleToolbarPointerDown}>
          <div className="finder-toolbar-left">
            <div className="finder-nav-pill">
              <button type="button" className="finder-pill-btn" aria-label="Back">
                <ChevronLeft size={15} />
              </button>
              <button type="button" className="finder-pill-btn" aria-label="Forward">
                <ChevronRight size={15} />
              </button>
            </div>
            <span className="finder-title">{activeSection}</span>
          </div>

          <div className="finder-toolbar-right">
            <div className="finder-nav-pill">
              <button
                type="button"
                className={`finder-pill-btn${viewMode === 'grid' ? ' is-active' : ''}`}
                onClick={() => setViewMode('grid')}
                aria-label="Icon view"
              >
                <LayoutGrid size={14} />
              </button>
              <button
                type="button"
                className={`finder-pill-btn${viewMode === 'list' ? ' is-active' : ''}`}
                onClick={() => setViewMode('list')}
                aria-label="List view"
              >
                <List size={14} />
              </button>
              <button
                type="button"
                className={`finder-pill-btn${viewMode === 'columns' ? ' is-active' : ''}`}
                onClick={() => setViewMode('columns')}
                aria-label="Column view"
              >
                <Columns size={14} />
              </button>
              <button
                type="button"
                className={`finder-pill-btn${viewMode === 'gallery' ? ' is-active' : ''}`}
                onClick={() => setViewMode('gallery')}
                aria-label="Gallery view"
              >
                <GalleryHorizontalEnd size={14} />
              </button>
            </div>

            <div className="finder-nav-pill">
              <button type="button" className="finder-pill-btn" aria-label="Share">
                <Share size={14} />
              </button>
              <button type="button" className="finder-pill-btn" aria-label="Tags">
                <Tag size={14} />
              </button>
              <button type="button" className="finder-pill-btn" aria-label="More">
                <MoreHorizontal size={14} />
              </button>
            </div>

            <button type="button" className="finder-icon-circle" aria-label="Search">
              <Search size={14} />
            </button>
          </div>
        </header>

        <div className="finder-tabbar">
          <div className="finder-tab-pill">{activeSection}</div>
          <button type="button" className="finder-icon-circle" aria-label="New tab">
            <Plus size={14} />
          </button>
        </div>

        <div className="finder-content">
          {items.length === 0 ? (
            <div className="finder-empty">No items in {activeSection}</div>
          ) : (
            <div className="finder-grid">
              {items.map((item) => (
                <div
                  key={item.id}
                  className={`finder-item${selectedId === item.id ? ' is-selected' : ''}`}
                  onPointerDown={(e) => {
                    e.stopPropagation()
                    setSelectedId(item.id)
                  }}
                >
                  <div className="finder-item-thumb-wrap">
                    {item.kind === 'folder' ? (
                      <MacFolderSvg />
                    ) : (
                      <img
                        src={item.imageSrc}
                        alt={item.name}
                        className="finder-item-img"
                        draggable={false}
                      />
                    )}
                  </div>
                  <span className="finder-item-name">{item.name}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  )
}
