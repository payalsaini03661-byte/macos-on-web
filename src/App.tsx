import { useState } from 'react'
import defaultWallpaper from '../wallpaper.png'
import { CalculatorApp } from './components/apps/calculator/CalculatorApp'
import { MacStartup } from './components/boot/MacStartup'
import { FinderApp } from './components/apps/finder/FinderApp'
import { SettingsApp } from './components/apps/settings/SettingsApp'
import { TerminalApp } from './components/apps/terminal/TerminalApp'
import { DesktopContextMenu } from './components/desktop/DesktopContextMenu'
import { DesktopFolder } from './components/desktop/DesktopFolder'
import { Dock, type MinimizedDockWindow } from './components/dock/Dock'
import { TopBar } from './components/top bar/TopBar'
import { CalendarWidget } from './components/widgets/CalendarWidget'
import { RemindersWidget } from './components/widgets/RemindersWidget'
import './App.css'

type AppId = 'finder' | 'terminal' | 'calculator' | 'settings'
type WindowState = 'closed' | 'open' | 'minimized'
type OpenMode = 'normal' | 'restore'

type AppWindowEntry = {
  state: WindowState
  openMode: OpenMode
  landing: boolean
}

const INITIAL_WINDOWS: Record<AppId, AppWindowEntry> = {
  finder: { state: 'closed', openMode: 'normal', landing: false },
  terminal: { state: 'closed', openMode: 'normal', landing: false },
  calculator: { state: 'closed', openMode: 'normal', landing: false },
  settings: { state: 'closed', openMode: 'normal', landing: false },
}

const APP_LABELS: Record<AppId, string> = {
  finder: 'Finder',
  terminal: 'Terminal',
  calculator: 'Calculator',
  settings: 'System Settings',
}

function isAppId(name: string): name is AppId {
  return name === 'finder' || name === 'terminal' || name === 'calculator' || name === 'settings'
}

function App() {
  const [booted, setBooted] = useState(false)
  const [windows, setWindows] = useState<Record<AppId, AppWindowEntry>>(INITIAL_WINDOWS)
  const [focusedApp, setFocusedApp] = useState<AppId>('finder')
  const [wallpaperSrc, setWallpaperSrc] = useState<string>(defaultWallpaper)
  const [contextMenuPos, setContextMenuPos] = useState<{ x: number; y: number } | null>(null)

  const openApps = (Object.keys(windows) as AppId[]).filter(
    (id) => windows[id].state !== 'closed',
  )

  const minimizedWindows: MinimizedDockWindow[] = (Object.keys(windows) as AppId[])
    .filter((id) => windows[id].state === 'minimized')
    .map((id) => ({
      id,
      label: APP_LABELS[id],
      appIcon: id,
      hidePreview: windows[id].landing,
    }))

  const openOrRestore = (id: AppId, forceRestore = false) => {
    setWindows((prev) => ({
      ...prev,
      [id]: {
        state: 'open',
        openMode: forceRestore || prev[id].state === 'minimized' ? 'restore' : 'normal',
        landing: false,
      },
    }))
    setFocusedApp(id)
  }

  const handleDockAppClick = (appName: string) => {
    if (isAppId(appName)) {
      openOrRestore(appName)
    }
  }

  const handleRestoreWindow = (windowId: string) => {
    if (isAppId(windowId)) {
      openOrRestore(windowId, true)
    }
  }

  const makeHandlers = (id: AppId) => ({
    isOpen: windows[id].state === 'open',
    openMode: windows[id].openMode,
    zIndex: focusedApp === id ? 16 : 15,
    onFocus: () => setFocusedApp(id),
    onClose: () =>
      setWindows((prev) => ({
        ...prev,
        [id]: { ...prev[id], state: 'closed', landing: false },
      })),
    onMinimizeStart: () =>
      setWindows((prev) => ({
        ...prev,
        [id]: { ...prev[id], state: 'minimized', landing: true },
      })),
    onMinimizeEnd: () =>
      setWindows((prev) => ({
        ...prev,
        [id]: { ...prev[id], landing: false },
      })),
  })

  return (
    <main className="macos-desktop">
      <DesktopFolder
        wallpaperSrc={wallpaperSrc}
        onOpenContextMenu={setContextMenuPos}
      />
      {contextMenuPos && (
        <DesktopContextMenu
          position={contextMenuPos}
          onClose={() => setContextMenuPos(null)}
          onChangeWallpaper={() => openOrRestore('settings')}
        />
      )}
      <TopBar onOpenApp={handleDockAppClick} />
      <CalendarWidget />
      <RemindersWidget />
      <FinderApp {...makeHandlers('finder')} />
      <TerminalApp {...makeHandlers('terminal')} />
      <CalculatorApp {...makeHandlers('calculator')} />
      <SettingsApp
        {...makeHandlers('settings')}
        currentWallpaper={wallpaperSrc}
        onChangeWallpaper={setWallpaperSrc}
      />
      <Dock
        onAppClick={handleDockAppClick}
        openApps={openApps}
        minimizedWindows={minimizedWindows}
        onRestoreWindow={handleRestoreWindow}
      />
      {!booted && <MacStartup onComplete={() => setBooted(true)} />}
    </main>
  )
}

export default App
