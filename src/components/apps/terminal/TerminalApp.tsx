import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Folder } from 'lucide-react'
import { createGenieAnimator, type GenieAnimator, type GenieRect } from '../../dock/genie.js'
import './TerminalApp.css'

const FS_DIRS: Record<string, string[]> = {
  '/Users/apple': ['Desktop', 'Documents', 'Downloads', 'Applications', 'Pictures', 'Music'],
  '/Users/apple/Desktop': [
    'mac-dock',
    'Liquid Glass',
    'Screenshots',
    'horizon.png',
    'aurora.png',
    'studio.png',
  ],
  '/Users/apple/Documents': [],
  '/Users/apple/Downloads': [],
  '/Users/apple/Applications': ['Finder.app', 'Terminal.app'],
  '/Users/apple/Pictures': [],
  '/Users/apple/Music': [],
}

function formatCwdShort(cwd: string) {
  if (cwd === '/Users/apple') return '~'
  const parts = cwd.split('/')
  return parts[parts.length - 1] || '/'
}

function formatTitleFolder(cwd: string) {
  if (cwd === '/Users/apple') return 'apple'
  const parts = cwd.split('/')
  return parts[parts.length - 1] || 'apple'
}

function getMinimizeTargetRect() {
  const minEl = document.querySelector('.dock-item[data-minimized-id="terminal"]')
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

function captureTerminalSnapshot(
  winRect: DOMRect,
  cwd: string,
  lines: string[],
  inputValue: string,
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

  ctx.save()
  ctx.beginPath()
  ctx.roundRect(0, 0, w, h, 10)
  ctx.clip()

  ctx.fillStyle = 'rgba(20, 22, 26, 0.92)'
  ctx.fillRect(0, 0, w, h)

  // Titlebar
  ctx.fillStyle = 'rgba(54, 54, 57, 0.96)'
  ctx.fillRect(0, 0, w, 28)
  ctx.fillStyle = 'rgba(255, 255, 255, 0.08)'
  ctx.fillRect(0, 27.5, w, 0.5)

  const lights = [
    { x: 18, color: '#ff5f57' },
    { x: 38, color: '#febc2e' },
    { x: 58, color: '#28c840' },
  ]
  for (const l of lights) {
    ctx.beginPath()
    ctx.arc(l.x, 14, 6, 0, Math.PI * 2)
    ctx.fillStyle = l.color
    ctx.fill()
  }

  ctx.font = '600 12.5px -apple-system, BlinkMacSystemFont, "SF Pro Text", sans-serif'
  ctx.fillStyle = 'rgba(255, 255, 255, 0.86)'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(`${formatTitleFolder(cwd)} — -zsh — 120×30`, w * 0.5, 14)

  ctx.textAlign = 'left'
  ctx.textBaseline = 'top'
  ctx.font = '12.5px "SF Mono", Menlo, Monaco, Consolas, monospace'
  ctx.fillStyle = 'rgba(240, 242, 245, 0.94)'

  const promptPrefix = `apple@Apples-MacBook-Air-2 ${formatCwdShort(cwd)} % `
  const allLines = [...lines, `${promptPrefix}${inputValue}`]
  let y = 36
  for (const line of allLines) {
    if (y > h - 16) break
    ctx.fillText(line, 10, y)
    y += 18
  }

  ctx.restore()

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)'
  ctx.lineWidth = 0.5
  ctx.beginPath()
  ctx.roundRect(0.25, 0.25, w - 0.5, h - 0.5, 10)
  ctx.stroke()

  return c
}

interface TerminalAppProps {
  isOpen: boolean
  openMode: 'normal' | 'restore'
  zIndex: number
  onFocus: () => void
  onClose: () => void
  onMinimizeStart: () => void
  onMinimizeEnd: () => void
}

export function TerminalApp({
  isOpen,
  openMode,
  zIndex,
  onFocus,
  onClose,
  onMinimizeStart,
  onMinimizeEnd,
}: TerminalAppProps) {
  const windowRef = useRef<HTMLDivElement | null>(null)
  const inputRef = useRef<HTMLInputElement | null>(null)
  const bodyRef = useRef<HTMLDivElement | null>(null)
  const genieRef = useRef<GenieAnimator | null>(null)
  const lastWinRectRef = useRef<GenieRect | null>(null)
  const lastSnapshotRef = useRef<HTMLCanvasElement | null>(null)
  const prevOpenRef = useRef(false)

  const [cwd, setCwd] = useState('/Users/apple')
  const [lines, setLines] = useState<string[]>([
    'Last login: Tue Dec  1 10:45:41 on ttys001',
  ])
  const [inputValue, setInputValue] = useState('')
  const [history, setHistory] = useState<string[]>([])
  const [historyIdx, setHistoryIdx] = useState(-1)
  const [isMaximized, setIsMaximized] = useState(false)
  const [isAnimatingGenie, setIsAnimatingGenie] = useState(false)
  const [isClosing, setIsClosing] = useState(false)
  const [pos, setPos] = useState(() => ({
    x: Math.max(24, Math.round((window.innerWidth - 740) * 0.42)),
    y: Math.max(44, Math.round((window.innerHeight - 440) * 0.36)),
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
          inputRef.current?.focus()
        },
      })
    } else if (isOpen && !wasOpen && openMode === 'normal') {
      inputRef.current?.focus()
    }
  }, [isOpen, openMode])

  useEffect(() => {
    if (bodyRef.current) {
      bodyRef.current.scrollTop = bodyRef.current.scrollHeight
    }
  }, [lines, inputValue])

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
    const snapshotCanvas = captureTerminalSnapshot(rect, cwd, lines, inputValue)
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

  const handleTitlebarPointerDown = (e: React.PointerEvent<HTMLElement>) => {
    if (e.button !== 0 || isMaximized) return
    if ((e.target as HTMLElement).closest('button')) return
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

  const runCommand = (raw: string) => {
    const promptLine = `apple@Apples-MacBook-Air-2 ${formatCwdShort(cwd)} % ${raw}`
    const trimmed = raw.trim()
    if (!trimmed) {
      setLines((prev) => [...prev, promptLine])
      return
    }

    setHistory((prev) => [trimmed, ...prev])
    setHistoryIdx(-1)

    const [cmd, ...args] = trimmed.split(/\s+/)
    const arg = args.join(' ')
    const out: string[] = []

    if (cmd === 'clear') {
      setLines([])
      return
    } else if (cmd === 'pwd') {
      out.push(cwd)
    } else if (cmd === 'whoami') {
      out.push('apple')
    } else if (cmd === 'date') {
      out.push(new Date().toString())
    } else if (cmd === 'uname') {
      out.push(arg === '-a' ? 'Darwin Apples-MacBook-Air-2.local 24.1.0 arm64' : 'Darwin')
    } else if (cmd === 'echo') {
      out.push(arg)
    } else if (cmd === 'help') {
      out.push('Available commands: ls, cd, pwd, clear, whoami, date, uname, echo, help')
    } else if (cmd === 'ls') {
      const entries = FS_DIRS[cwd] || []
      if (entries.length > 0) {
        out.push(entries.join('   '))
      }
    } else if (cmd === 'cd') {
      if (!arg || arg === '~') {
        setCwd('/Users/apple')
      } else if (arg === '..') {
        if (cwd !== '/Users/apple') {
          setCwd('/Users/apple')
        }
      } else {
        const candidate = arg.startsWith('/') ? arg : `${cwd}/${arg}`
        if (FS_DIRS[candidate]) {
          setCwd(candidate)
        } else {
          out.push(`cd: no such file or directory: ${arg}`)
        }
      }
    } else {
      out.push(`zsh: command not found: ${cmd}`)
    }

    setLines((prev) => [...prev, promptLine, ...out])
  }

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault()
      const val = inputValue
      setInputValue('')
      runCommand(val)
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      if (history.length > 0) {
        const nextIdx = Math.min(historyIdx + 1, history.length - 1)
        setHistoryIdx(nextIdx)
        setInputValue(history[nextIdx])
      }
    } else if (e.key === 'ArrowDown') {
      e.preventDefault()
      if (historyIdx > 0) {
        const nextIdx = historyIdx - 1
        setHistoryIdx(nextIdx)
        setInputValue(history[nextIdx])
      } else {
        setHistoryIdx(-1)
        setInputValue('')
      }
    }
  }

  if (!isOpen) {
    return null
  }

  const promptPrefix = `apple@Apples-MacBook-Air-2 ${formatCwdShort(cwd)} % `

  return (
    <div
      ref={windowRef}
      className={`terminal-window${isAnimatingGenie ? ' is-genie-hidden' : ''}${openMode === 'normal' ? ' is-opening' : ''}${isMaximized ? ' is-maximized' : ''}${isClosing ? ' is-closing' : ''}`}
      style={{ left: `${pos.x}px`, top: `${pos.y}px`, zIndex }}
      onPointerDown={onFocus}
    >
      <header className="terminal-titlebar" onPointerDown={handleTitlebarPointerDown}>
        <div className="terminal-traffic-lights">
          <button
            type="button"
            className="terminal-light is-close"
            aria-label="Close Terminal"
            onClick={(e) => {
              e.stopPropagation()
              triggerNormalClose()
            }}
          />
          <button
            type="button"
            className="terminal-light is-min"
            aria-label="Minimize Terminal"
            onClick={(e) => {
              e.stopPropagation()
              triggerGenieMinimize()
            }}
          />
          <button
            type="button"
            className="terminal-light is-max"
            aria-label="Maximize Terminal"
            onClick={(e) => {
              e.stopPropagation()
              setIsMaximized((prev) => !prev)
            }}
          />
        </div>
        <span className="terminal-title">
          <Folder size={13} fill="rgba(255,255,255,0.75)" stroke="none" />
          <span>{formatTitleFolder(cwd)} — -zsh — 120×30</span>
        </span>
      </header>

      <div
        ref={bodyRef}
        className="terminal-body"
        onClick={() => inputRef.current?.focus()}
      >
        {lines.map((line, idx) => (
          <div key={idx} className="terminal-line">
            {line}
          </div>
        ))}
        <div className="terminal-prompt-row">
          <span className="terminal-prompt-text">{promptPrefix}</span>
          <span className="terminal-input-wrap">
            <span className="terminal-input-mirror">{inputValue}</span>
            <span className="terminal-cursor" />
            <input
              ref={inputRef}
              type="text"
              className="terminal-hidden-input"
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              onKeyDown={handleKeyDown}
              autoFocus
              spellCheck={false}
              autoComplete="off"
            />
          </span>
        </div>
      </div>
    </div>
  )
}
