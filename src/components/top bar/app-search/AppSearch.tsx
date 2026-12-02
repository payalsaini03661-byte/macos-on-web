import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { MoreHorizontal } from 'lucide-react'
import { createGlassCard, setGlassCardBackground, type GlassCardInstance } from '../glass-card.js'
import { getDesktopCanvas, refreshDesktopBackdrop } from '../../../desktop-canvas'
import './AppSearch.css'

type AppCategory =
  | 'Utilities'
  | 'Social'
  | 'Productivity & Finance'
  | 'Creativity'
  | 'Entertainment'
  | 'Travel'
  | 'Information & Reading'
  | 'Other'

interface AppEntry {
  id: string
  name: string
  category: AppCategory
}

const CATEGORIES: AppCategory[] = [
  'Utilities',
  'Social',
  'Productivity & Finance',
  'Creativity',
  'Entertainment',
  'Travel',
  'Information & Reading',
  'Other',
]

const SUGGESTED_IDS = [
  'chrome',
  'whatsapp',
  'settings',
  'quicktime',
  'calendar',
  'terminal',
  'finder',
]

const APPS: AppEntry[] = [
  { id: 'appstore', name: 'App Store', category: 'Utilities' },
  { id: 'calculator', name: 'Calculator', category: 'Utilities' },
  { id: 'calendar', name: 'Calendar', category: 'Productivity & Finance' },
  { id: 'clock', name: 'Clock', category: 'Utilities' },
  { id: 'facetime', name: 'FaceTime', category: 'Social' },
  { id: 'finder', name: 'Finder', category: 'Utilities' },
  { id: 'freeform', name: 'Freeform', category: 'Creativity' },
  { id: 'chrome', name: 'Google Chrome', category: 'Information & Reading' },
  { id: 'mirroring', name: 'iPhone Mirroring', category: 'Utilities' },
  { id: 'mail', name: 'Mail', category: 'Productivity & Finance' },
  { id: 'maps', name: 'Maps', category: 'Travel' },
  { id: 'messages', name: 'Messages', category: 'Social' },
  { id: 'music', name: 'Music', category: 'Entertainment' },
  { id: 'notes', name: 'Notes', category: 'Productivity & Finance' },
  { id: 'passwords', name: 'Passwords', category: 'Utilities' },
  { id: 'phone', name: 'Phone', category: 'Social' },
  { id: 'photos', name: 'Photos', category: 'Creativity' },
  { id: 'preview', name: 'Preview', category: 'Creativity' },
  { id: 'quicktime', name: 'QuickTime Player', category: 'Entertainment' },
  { id: 'reminders', name: 'Reminders', category: 'Productivity & Finance' },
  { id: 'safari', name: 'Safari', category: 'Information & Reading' },
  { id: 'shortcuts', name: 'Shortcuts', category: 'Utilities' },
  { id: 'settings', name: 'System Settings', category: 'Utilities' },
  { id: 'terminal', name: 'Terminal', category: 'Utilities' },
  { id: 'tv', name: 'TV', category: 'Entertainment' },
  { id: 'voicememos', name: 'Voice Memos', category: 'Utilities' },
  { id: 'weather', name: 'Weather', category: 'Information & Reading' },
  { id: 'whatsapp', name: 'WhatsApp', category: 'Social' },
  { id: 'xcode', name: 'Xcode', category: 'Other' },
]

function getAppIconUrl(id: string): string {
  return new URL(`../../dock/icons/${id}.png`, import.meta.url).href
}

function getCardGeometry() {
  const vw = window.innerWidth
  const vh = window.innerHeight
  const width = Math.min(740, Math.max(300, vw - 32))
  const height = Math.min(520, Math.max(340, vh - 160))
  const top = Math.max(48, Math.round((vh - height) * 0.44))
  return {
    width,
    height,
    x: vw * 0.5,
    y: top + height * 0.5,
  }
}

export function MacAppsIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.15"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M10.7 4.2 18.2 18.8" />
      <path d="M13.3 4.2 7.8 14.9" />
      <path d="M6.4 17.6 5.8 18.8" />
      <path d="M4.2 15.2h10.4" />
      <path d="M17.8 15.2h2" />
    </svg>
  )
}

interface AppSearchProps {
  isOpen: boolean
  onClose: () => void
  onOpenApp?: (appId: string) => void
}

export function AppSearch({ isOpen, onClose, onOpenApp }: AppSearchProps) {
  const [cardEl, setCardEl] = useState<HTMLElement | null>(null)
  const [query, setQuery] = useState('')
  const [selectedCategory, setSelectedCategory] = useState<AppCategory | null>(null)
  const inputRef = useRef<HTMLInputElement | null>(null)
  const cardRef = useRef<GlassCardInstance | null>(null)
  const closeTimerRef = useRef<number | null>(null)
  const onCloseRef = useRef(onClose)
  onCloseRef.current = onClose

  useEffect(() => {
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current)
      closeTimerRef.current = null
    }

    if (!isOpen) {
      const activeCard = cardRef.current
      if (!activeCard) {
        setCardEl(null)
        return
      }
      activeCard.element.classList.add('is-closing')
      activeCard.close(() => {
        activeCard.destroy()
        if (cardRef.current === activeCard) {
          cardRef.current = null
          setCardEl(null)
        }
      })
      return
    }

    if (cardRef.current) {
      cardRef.current.destroy()
      cardRef.current = null
    }

    setQuery('')
    setSelectedCategory(null)

    refreshDesktopBackdrop()
    const fresh = getDesktopCanvas()
    if (fresh) setGlassCardBackground(fresh)

    const geo = getCardGeometry()
    const card = createGlassCard({
      width: geo.width,
      height: geo.height,
      radius: 26,
      x: geo.x,
      y: geo.y,
      initialAnim: 0,
      reverseZoom: true,
      draggable: false,
    })

    card.element.classList.add('app-search-card')
    card.element.innerHTML = ''
    cardRef.current = card
    setCardEl(card.element)

    const raf = window.requestAnimationFrame(() => {
      card.play()
      inputRef.current?.focus()
    })

    const handleResize = () => {
      const next = getCardGeometry()
      card.setPosition(next.x, next.y)
    }

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onCloseRef.current()
      }
    }

    window.addEventListener('resize', handleResize)
    window.addEventListener('keydown', handleKeyDown)

    return () => {
      window.cancelAnimationFrame(raf)
      window.removeEventListener('resize', handleResize)
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [isOpen])

  useEffect(() => {
    return () => {
      if (closeTimerRef.current !== null) {
        window.clearTimeout(closeTimerRef.current)
      }
      cardRef.current?.destroy()
      cardRef.current = null
    }
  }, [])

  const suggestedApps = useMemo(
    () =>
      SUGGESTED_IDS.map((id) => APPS.find((app) => app.id === id)).filter(
        (app): app is AppEntry => Boolean(app),
      ),
    [],
  )

  const filteredApps = useMemo(() => {
    const q = query.trim().toLowerCase()
    return APPS.filter((app) => {
      if (selectedCategory && app.category !== selectedCategory) return false
      if (q && !app.name.toLowerCase().includes(q)) return false
      return true
    })
  }, [query, selectedCategory])

  const showSuggested = !query.trim() && !selectedCategory

  const handleLaunch = (appId: string) => {
    onOpenApp?.(appId)
    onClose()
  }

  if (!cardEl) return null

  return createPortal(
    <div className="app-search-shell">
      <div className="app-search-header">
        <span className="app-search-header-icon">
          <MacAppsIcon />
        </span>
        <input
          ref={inputRef}
          type="text"
          className="app-search-input"
          placeholder="App Search"
          aria-label="App Search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && filteredApps.length > 0) {
              handleLaunch(filteredApps[0].id)
            }
          }}
        />
        <button
          type="button"
          className="app-search-more-btn"
          aria-label="Clear search"
          onClick={() => {
            setQuery('')
            setSelectedCategory(null)
            inputRef.current?.focus()
          }}
        >
          <MoreHorizontal size={18} strokeWidth={2} />
        </button>
      </div>

      <div className="app-search-categories" role="tablist" aria-label="App categories">
        {CATEGORIES.map((category) => {
          const active = selectedCategory === category
          return (
            <button
              key={category}
              type="button"
              role="tab"
              aria-selected={active}
              className={`app-search-category-pill${active ? ' is-active' : ''}`}
              onClick={() => setSelectedCategory((prev) => (prev === category ? null : category))}
            >
              {category}
            </button>
          )
        })}
      </div>

      <div className="app-search-scroll">
        {showSuggested && (
          <>
            <div className="app-search-grid">
              {suggestedApps.map((app) => (
                <button
                  key={`suggested-${app.id}`}
                  type="button"
                  className="app-search-item"
                  onClick={() => handleLaunch(app.id)}
                >
                  <img
                    src={getAppIconUrl(app.id)}
                    alt=""
                    className="app-search-item-icon"
                    draggable={false}
                  />
                  <span className="app-search-item-label">{app.name}</span>
                </button>
              ))}
            </div>
            <div className="app-search-divider" />
          </>
        )}

        {filteredApps.length > 0 ? (
          <div className="app-search-grid">
            {filteredApps.map((app) => (
              <button
                key={app.id}
                type="button"
                className="app-search-item"
                onClick={() => handleLaunch(app.id)}
              >
                <img
                  src={getAppIconUrl(app.id)}
                  alt=""
                  className="app-search-item-icon"
                  draggable={false}
                />
                <span className="app-search-item-label">{app.name}</span>
              </button>
            ))}
          </div>
        ) : (
          <div className="app-search-empty">No applications found</div>
        )}
      </div>
    </div>,
    cardEl,
  )
}
