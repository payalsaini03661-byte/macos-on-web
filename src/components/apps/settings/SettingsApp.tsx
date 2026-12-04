import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Image as ImageIcon, Monitor, Palette, Sliders, Upload } from 'lucide-react'
import wallpaper from '../../../../wallpaper/wallpaper.png'
import wallpaper2 from '../../../../wallpaper/wallpaper2.jpg'
import wallpaper3 from '../../../../wallpaper/wallpaper3.png'
import wallpaper4 from '../../../../wallpaper/wallpaper4.jpg'
import wallpaper5 from '../../../../wallpaper/wallpaper5.png'
import { createGenieAnimator, type GenieAnimator, type GenieRect } from '../../dock/genie.js'
import './SettingsApp.css'

type SettingsSection = 'Wallpaper' | 'Appearance' | 'Desktop & Dock' | 'Displays'

type WallpaperItem = {
  id: string
  name: string
  src: string
}

const DEFAULT_WALLPAPERS: WallpaperItem[] = [
  { id: 'wallpaper2', name: 'wallpaper2.jpg', src: wallpaper2 },
  { id: 'horizon', name: 'horizon.png', src: wallpaper },
  { id: 'wallpaper3', name: 'wallpaper3.png', src: wallpaper3 },
  { id: 'wallpaper4', name: 'wallpaper4.jpg', src: wallpaper4 },
  { id: 'wallpaper5', name: 'wallpaper5.png', src: wallpaper5 },
]

function getMinimizeTargetRect() {
  const minEl = document.querySelector('.dock-item[data-minimized-id="settings"]')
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

function captureSettingsSnapshot(winRect: DOMRect, activeSection: SettingsSection) {
  const dpr = Math.min(window.devicePixelRatio || 1, 2)
  const w = winRect.width
  const h = winRect.height
  const c = document.createElement('canvas')
  c.width = Math.max(1, Math.round(w * dpr))
  c.height = Math.max(1, Math.round(h * dpr))
  const ctx = c.getContext('2d')
  if (!ctx) return c
  ctx.scale(dpr, dpr)

  ctx.save()
  ctx.beginPath()
  ctx.roundRect(0, 0, w, h, 14)
  ctx.clip()

  ctx.fillStyle = 'rgba(34, 34, 37, 0.96)'
  ctx.fillRect(0, 0, w, h)

  ctx.fillStyle = 'rgba(44, 44, 48, 0.85)'
  ctx.fillRect(0, 0, 204, h)

  const lights = [
    { x: 22, color: '#ff5f57' },
    { x: 42, color: '#febc2e' },
    { x: 62, color: '#28c840' },
  ]
  for (const l of lights) {
    ctx.beginPath()
    ctx.arc(l.x, 21, 6, 0, Math.PI * 2)
    ctx.fillStyle = l.color
    ctx.fill()
  }

  ctx.font = '600 15px -apple-system, BlinkMacSystemFont, "SF Pro Text", sans-serif'
  ctx.fillStyle = '#ffffff'
  ctx.textBaseline = 'middle'
  ctx.fillText(activeSection, 222, 23)
  ctx.restore()

  return c
}

interface SettingsAppProps {
  isOpen: boolean
  openMode: 'normal' | 'restore'
  zIndex?: number
  currentWallpaper: string
  onChangeWallpaper: (src: string) => void
  onFocus?: () => void
  onClose: () => void
  onMinimizeStart: () => void
  onMinimizeEnd: () => void
}

export function SettingsApp({
  isOpen,
  openMode,
  zIndex = 15,
  currentWallpaper,
  onChangeWallpaper,
  onFocus,
  onClose,
  onMinimizeStart,
  onMinimizeEnd,
}: SettingsAppProps) {
  const windowRef = useRef<HTMLDivElement | null>(null)
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const genieRef = useRef<GenieAnimator | null>(null)
  const lastWinRectRef = useRef<GenieRect | null>(null)
  const lastSnapshotRef = useRef<HTMLCanvasElement | null>(null)
  const prevOpenRef = useRef(false)

  const [activeSection, setActiveSection] = useState<SettingsSection>('Wallpaper')
  const [wallpapers, setWallpapers] = useState<WallpaperItem[]>(DEFAULT_WALLPAPERS)
  const [isMaximized, setIsMaximized] = useState(false)
  const [isAnimatingGenie, setIsAnimatingGenie] = useState(false)
  const [isClosing, setIsClosing] = useState(false)
  const [pos, setPos] = useState(() => ({
    x: Math.max(24, Math.round((window.innerWidth - 720) * 0.48)),
    y: Math.max(44, Math.round((window.innerHeight - 460) * 0.42)),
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
    const snapshotCanvas = captureSettingsSnapshot(rect, activeSection)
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

  const handleHeaderPointerDown = (e: React.PointerEvent<HTMLElement>) => {
    if (e.button !== 0 || isMaximized) return
    e.preventDefault()

    const startX = e.clientX
    const startY = e.clientY
    const originX = pos.x
    const originY = pos.y

    const onMove = (ev: PointerEvent) => {
      const nextX = Math.min(Math.max(8, originX + ev.clientX - startX), window.innerWidth - 220)
      const nextY = Math.min(Math.max(30, originY + ev.clientY - startY), window.innerHeight - 100)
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

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        const newItem: WallpaperItem = {
          id: `custom-${Date.now()}`,
          name: file.name,
          src: reader.result,
        }
        setWallpapers((prev) => [newItem, ...prev])
        onChangeWallpaper(reader.result)
      }
    }
    reader.readAsDataURL(file)
    e.target.value = ''
  }

  if (!isOpen) {
    return null
  }

  const activeWallpaper =
    wallpapers.find((w) => w.src === currentWallpaper) ?? {
      id: 'current',
      name: 'Custom Wallpaper',
      src: currentWallpaper,
    }

  const sidebarItems: { id: SettingsSection; Icon: typeof ImageIcon }[] = [
    { id: 'Wallpaper', Icon: ImageIcon },
    { id: 'Appearance', Icon: Palette },
    { id: 'Desktop & Dock', Icon: Sliders },
    { id: 'Displays', Icon: Monitor },
  ]

  return (
    <div
      ref={windowRef}
      className={`settings-window${isAnimatingGenie ? ' is-genie-hidden' : ''}${openMode === 'normal' ? ' is-opening' : ''}${isMaximized ? ' is-maximized' : ''}${isClosing ? ' is-closing' : ''}`}
      style={{ left: `${pos.x}px`, top: `${pos.y}px`, zIndex }}
      onPointerDown={onFocus}
    >
      <aside className="settings-sidebar">
        <div className="settings-traffic-lights">
          <button
            type="button"
            className="settings-light is-close"
            aria-label="Close Settings"
            onClick={(e) => {
              e.stopPropagation()
              triggerNormalClose()
            }}
          />
          <button
            type="button"
            className="settings-light is-min"
            aria-label="Minimize Settings"
            onClick={(e) => {
              e.stopPropagation()
              triggerGenieMinimize()
            }}
          />
          <button
            type="button"
            className="settings-light is-max"
            aria-label="Maximize Settings"
            onClick={(e) => {
              e.stopPropagation()
              setIsMaximized((prev) => !prev)
            }}
          />
        </div>

        {sidebarItems.map(({ id, Icon }) => (
          <button
            key={id}
            type="button"
            className={`settings-sidebar-item${activeSection === id ? ' is-active' : ''}`}
            onClick={() => setActiveSection(id)}
          >
            <Icon size={15} />
            <span>{id}</span>
          </button>
        ))}
      </aside>

      <section className="settings-main">
        <header className="settings-header" onPointerDown={handleHeaderPointerDown}>
          <span className="settings-header-title">{activeSection}</span>
        </header>

        {activeSection === 'Wallpaper' ? (
          <div className="settings-content">
            <div className="settings-preview-card">
              <img
                src={activeWallpaper.src}
                alt={activeWallpaper.name}
                className="settings-preview-thumb"
                draggable={false}
              />
              <div className="settings-preview-info">
                <span className="settings-preview-label">Current Wallpaper</span>
                <span className="settings-preview-name">{activeWallpaper.name}</span>
                <button
                  type="button"
                  className="settings-import-btn"
                  onClick={() => fileInputRef.current?.click()}
                >
                  <Upload size={14} />
                  <span>Import Image from Laptop</span>
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  hidden
                  onChange={handleFileChange}
                />
              </div>
            </div>

            <div>
              <div className="settings-section-title">Wallpapers</div>
              <div className="settings-wallpaper-grid">
                {wallpapers.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    className={`settings-wallpaper-option${currentWallpaper === item.src ? ' is-selected' : ''}`}
                    onClick={() => onChangeWallpaper(item.src)}
                  >
                    <img src={item.src} alt={item.name} draggable={false} />
                    <span>{item.name}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        ) : (
          <div className="settings-placeholder">{activeSection} settings</div>
        )}
      </section>
    </div>
  )
}
