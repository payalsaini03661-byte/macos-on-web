import { useEffect, useId, useState } from 'react'
import {
  History,
  Monitor,
  Search,
  Wifi,
} from 'lucide-react'
import { AppSearch, MacAppsIcon } from './app-search/AppSearch'
import { AppleMenu } from './apple/AppleMenu'
import { BatteryMenu } from './battery/BatteryMenu'
import { ControlCenter } from './control centre/ControlCenter'
import { Spotlight } from './spotlight/Spotlight'
import { EditMenu } from './edit/EditMenu'
import { FileMenu } from './file/FileMenu'
import { FinderMenu } from './finder/FinderMenu'
import { GoMenu } from './go/GoMenu'
import { HelpMenu } from './help/HelpMenu'
import { ViewMenu } from './view/ViewMenu'
import { WifiMenu } from './wifi/WifiMenu'
import { WindowMenu } from './window/WindowMenu'
import './TopBar.css'

type LeftMenu = 'apple' | 'finder' | 'file' | 'edit' | 'view' | 'go' | 'window' | 'help'

type OpenMenu =
  | LeftMenu
  | 'battery'
  | 'wifi'
  | 'spotlight'
  | 'apps'
  | 'controlCenter'
  | null

const LEFT_MENUS = new Set<OpenMenu>([
  'apple',
  'finder',
  'file',
  'edit',
  'view',
  'go',
  'window',
  'help',
])

const MENU_ITEMS = ['File', 'Edit', 'View', 'Go', 'Window', 'Help']

function formatMacDateTime(date: Date): string {
  const weekday = date.toLocaleDateString('en-US', { weekday: 'short' })
  const month = date.toLocaleDateString('en-US', { month: 'short' })
  const day = date.getDate()
  const time = date.toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  })
  return `${weekday} ${month} ${day}  ${time}`
}

interface TopBarProps {
  onOpenApp?: (appId: string) => void
}

export function TopBar({ onOpenApp }: TopBarProps) {
  const [now, setNow] = useState(() => new Date())
  const [openMenu, setOpenMenu] = useState<OpenMenu>(null)
  const [menuLeft, setMenuLeft] = useState(0)
  const controlCenterMaskId = useId()

  const toggleAnchoredMenu = (
    menu: Exclude<OpenMenu, null | 'controlCenter' | 'spotlight' | 'apps'>,
    el: HTMLButtonElement,
  ) => {
    setMenuLeft(el.getBoundingClientRect().left)
    setOpenMenu((prev) => (prev === menu ? null : menu))
  }

  const hoverLeftMenu = (menu: LeftMenu, el: HTMLButtonElement) => {
    if (!LEFT_MENUS.has(openMenu) || openMenu === menu) return
    setMenuLeft(el.getBoundingClientRect().left)
    setOpenMenu(menu)
  }

  const handleToggleControlCenter = () => {
    setOpenMenu((prev) => (prev === 'controlCenter' ? null : 'controlCenter'))
  }

  const handleToggleSpotlight = () => {
    setOpenMenu((prev) => (prev === 'spotlight' ? null : 'spotlight'))
  }

  const handleToggleApps = () => {
    setOpenMenu((prev) => (prev === 'apps' ? null : 'apps'))
  }

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000)
    return () => {
      window.clearInterval(id)
    }
  }, [])

  useEffect(() => {
    if (!openMenu) return

    const handleOutsidePointerDown = (e: PointerEvent) => {
      const target = e.target as Element | null
      if (!target) return
      if (
        target.closest('.macos-topbar') ||
        target.closest('.lg-pill-content') ||
        target.closest('.lg-circle-content') ||
        target.closest('.lg-glass-card')
      ) {
        return
      }
      setOpenMenu(null)
    }

    window.addEventListener('pointerdown', handleOutsidePointerDown)
    return () => window.removeEventListener('pointerdown', handleOutsidePointerDown)
  }, [openMenu])

  return (
    <header className="macos-topbar" role="banner">
      <div className="macos-topbar-left">
        <button
          type="button"
          className={`macos-topbar-item macos-apple-btn${
            openMenu === 'apple' ? ' is-open' : ''
          }`}
          aria-label="Apple menu"
          aria-expanded={openMenu === 'apple'}
          onClick={(e) => toggleAnchoredMenu('apple', e.currentTarget)}
          onMouseEnter={(e) => hoverLeftMenu('apple', e.currentTarget)}
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            fill="currentColor"
            viewBox="0 0 24 24"
            className="macos-apple-icon"
            aria-hidden="true"
            focusable="false"
          >
            <path d="M18.71 19.5C17.88 20.74 17 21.95 15.66 21.97C14.32 22 13.89 21.18 12.37 21.18C10.84 21.18 10.37 21.95 9.09997 22C7.78997 22.05 6.79997 20.68 5.95997 19.47C4.24997 17 2.93997 12.45 4.69997 9.39C5.56997 7.87 7.12997 6.91 8.81997 6.88C10.1 6.86 11.32 7.75 12.11 7.75C12.89 7.75 14.37 6.68 15.92 6.84C16.57 6.87 18.39 7.1 19.56 8.82C19.47 8.88 17.39 10.1 17.41 12.63C17.44 15.65 20.06 16.66 20.09 16.67C20.06 16.74 19.67 18.11 18.71 19.5ZM13 3.5C13.73 2.67 14.94 2.04 15.94 2C16.07 3.17 15.6 4.35 14.9 5.19C14.21 6.04 13.07 6.7 11.95 6.61C11.8 5.46 12.36 4.26 13 3.5Z" />
          </svg>
        </button>

        <button
          type="button"
          className={`macos-topbar-item macos-app-name${openMenu === 'finder' ? ' is-open' : ''}`}
          aria-expanded={openMenu === 'finder'}
          onClick={(e) => toggleAnchoredMenu('finder', e.currentTarget)}
          onMouseEnter={(e) => hoverLeftMenu('finder', e.currentTarget)}
        >
          Finder
        </button>

        {MENU_ITEMS.map((item) => {
          const menuKey = item.toLowerCase() as
            | 'file'
            | 'edit'
            | 'view'
            | 'go'
            | 'window'
            | 'help'
          return (
            <button
              key={item}
              type="button"
              className={`macos-topbar-item${openMenu === menuKey ? ' is-open' : ''}`}
              aria-expanded={openMenu === menuKey}
              onClick={(e) => toggleAnchoredMenu(menuKey, e.currentTarget)}
              onMouseEnter={(e) => hoverLeftMenu(menuKey, e.currentTarget)}
            >
              {item}
            </button>
          )
        })}
      </div>

      <div className="macos-topbar-right">
        <button
          type="button"
          className={`macos-topbar-icon-btn${openMenu === 'apps' ? ' is-open' : ''}`}
          aria-label="App Search"
          aria-expanded={openMenu === 'apps'}
          onClick={handleToggleApps}
        >
          <MacAppsIcon className="macos-status-icon macos-apps-icon" />
        </button>

        <button type="button" className="macos-topbar-icon-btn" aria-label="Display">
          <Monitor className="macos-status-icon" strokeWidth={1.8} aria-hidden="true" />
        </button>

        <button
          type="button"
          className={`macos-topbar-icon-btn${openMenu === 'battery' ? ' is-open' : ''}`}
          aria-label="Battery"
          aria-expanded={openMenu === 'battery'}
          onClick={(e) => toggleAnchoredMenu('battery', e.currentTarget)}
        >
          <svg
            viewBox="0 0 28 14"
            className="macos-battery-icon"
            aria-hidden="true"
          >
            <rect
              x="1"
              y="1.5"
              width="22"
              height="11"
              rx="3.2"
              fill="rgba(255, 255, 255, 0.35)"
            />
            <rect x="1" y="1.5" width="12" height="11" rx="3.2" fill="#ffffff" />
            <path d="M24.2 4.8v4.4a1.6 1.6 0 0 0 0-4.4z" fill="rgba(255, 255, 255, 0.45)" />
          </svg>
        </button>

        <button
          type="button"
          className={`macos-topbar-icon-btn${openMenu === 'wifi' ? ' is-open' : ''}`}
          aria-label="Wi-Fi"
          aria-expanded={openMenu === 'wifi'}
          onClick={(e) => toggleAnchoredMenu('wifi', e.currentTarget)}
        >
          <Wifi className="macos-status-icon" strokeWidth={2} aria-hidden="true" />
        </button>

        <button type="button" className="macos-topbar-icon-btn" aria-label="Time Machine">
          <History className="macos-status-icon" strokeWidth={1.85} aria-hidden="true" />
        </button>

        <button
          type="button"
          className={`macos-topbar-icon-btn${openMenu === 'spotlight' ? ' is-open' : ''}`}
          aria-label="Spotlight"
          aria-expanded={openMenu === 'spotlight'}
          onClick={handleToggleSpotlight}
        >
          <Search className="macos-status-icon" strokeWidth={2} aria-hidden="true" />
        </button>

        <button
          type="button"
          className={`macos-topbar-icon-btn${openMenu === 'controlCenter' ? ' is-open' : ''}`}
          aria-label="Control Center"
          aria-expanded={openMenu === 'controlCenter'}
          onClick={handleToggleControlCenter}
        >
          <svg
            viewBox="0 0 24 24"
            className="macos-status-icon"
            aria-hidden="true"
          >
            <defs>
              <mask id={controlCenterMaskId}>
                <rect x="0" y="0" width="24" height="24" fill="white" />
                <rect x="12.5" y="15.3" width="6.8" height="4.2" rx="2.1" fill="black" />
              </mask>
            </defs>
            <rect
              x="2"
              y="2.5"
              width="20"
              height="8.2"
              rx="4.1"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.9"
            />
            <rect x="4.7" y="4.5" width="6.8" height="4.2" rx="2.1" fill="currentColor" />
            <rect
              x="2"
              y="13.3"
              width="20"
              height="8.2"
              rx="4.1"
              fill="currentColor"
              mask={`url(#${controlCenterMaskId})`}
            />
          </svg>
        </button>

        <button type="button" className="macos-topbar-item macos-datetime">
          {formatMacDateTime(now)}
        </button>
      </div>
      {openMenu === 'controlCenter' && <ControlCenter isOpen />}
      {openMenu === 'spotlight' && (
        <Spotlight isOpen onClose={() => setOpenMenu(null)} />
      )}
      <AppSearch
        isOpen={openMenu === 'apps'}
        onClose={() => setOpenMenu(null)}
        onOpenApp={onOpenApp}
      />
      {openMenu === 'apple' && <AppleMenu anchorLeft={menuLeft} />}
      {openMenu === 'battery' && <BatteryMenu anchorLeft={menuLeft} />}
      {openMenu === 'wifi' && <WifiMenu anchorLeft={menuLeft} />}
      {openMenu === 'finder' && <FinderMenu anchorLeft={menuLeft} />}
      {openMenu === 'file' && <FileMenu anchorLeft={menuLeft} />}
      {openMenu === 'edit' && <EditMenu anchorLeft={menuLeft} />}
      {openMenu === 'view' && <ViewMenu anchorLeft={menuLeft} />}
      {openMenu === 'go' && <GoMenu anchorLeft={menuLeft} />}
      {openMenu === 'window' && <WindowMenu anchorLeft={menuLeft} />}
      {openMenu === 'help' && <HelpMenu anchorLeft={menuLeft} />}
    </header>
  )
}
