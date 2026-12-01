import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Calculator, Delete, PanelLeft } from 'lucide-react'
import { createGenieAnimator, type GenieAnimator, type GenieRect } from '../../dock/genie.js'
import './CalculatorApp.css'

type Op = '+' | '−' | '×' | '÷'

function formatDisplay(raw: string): string {
  if (raw === 'Error') return raw
  const hasTrailingDot = raw.endsWith('.')
  const [intPart, decPart] = raw.split('.')
  const num = Number(intPart)
  if (!Number.isFinite(num)) return raw
  const formattedInt =
    intPart === '-0' ? '-0' : num.toLocaleString('en-US', { maximumFractionDigits: 0 })
  if (hasTrailingDot) return `${formattedInt}.`
  if (decPart !== undefined) return `${formattedInt}.${decPart}`
  return formattedInt
}

function compute(a: number, b: number, op: Op): number {
  if (op === '+') return a + b
  if (op === '−') return a - b
  if (op === '×') return a * b
  if (op === '÷') return b === 0 ? NaN : a / b
  return b
}

function getMinimizeTargetRect() {
  const minEl = document.querySelector('.dock-item[data-minimized-id="calculator"]')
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

function captureCalculatorSnapshot(
  winRect: DOMRect,
  expr: string,
  displayText: string,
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
  ctx.roundRect(0, 0, w, h, 22)
  ctx.clip()

  ctx.fillStyle = 'rgba(28, 28, 30, 0.96)'
  ctx.fillRect(0, 0, w, h)

  // Traffic lights
  const lights = [
    { x: 20, color: '#ff5f57' },
    { x: 40, color: '#febc2e' },
    { x: 60, color: 'rgba(255,255,255,0.16)' },
  ]
  for (const l of lights) {
    ctx.beginPath()
    ctx.arc(l.x, 22, 6, 0, Math.PI * 2)
    ctx.fillStyle = l.color
    ctx.fill()
  }

  // Expression & value
  ctx.textAlign = 'right'
  ctx.textBaseline = 'bottom'
  ctx.font = '400 16px -apple-system, BlinkMacSystemFont, "SF Pro Display", sans-serif'
  ctx.fillStyle = 'rgba(255, 255, 255, 0.46)'
  ctx.fillText(expr, w - 18, 86)

  ctx.font = '400 38px -apple-system, BlinkMacSystemFont, "SF Pro Display", sans-serif'
  ctx.fillStyle = '#ffffff'
  ctx.fillText(displayText, w - 18, 128)

  // Button grid
  const rows = [
    ['⌫', 'AC', '%', '÷'],
    ['7', '8', '9', '×'],
    ['4', '5', '6', '−'],
    ['1', '2', '3', '+'],
    ['⁺⁄₋', '0', '.', '='],
  ]
  const startX = 14
  const startY = 142
  const size = 49
  const gap = 8

  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  rows.forEach((row, r) => {
    row.forEach((label, col) => {
      const cx = startX + col * (size + gap) + size * 0.5
      const cy = startY + r * (size + gap) + size * 0.5
      ctx.beginPath()
      ctx.arc(cx, cy, size * 0.5, 0, Math.PI * 2)
      ctx.fillStyle =
        col === 3
          ? '#ff9500'
          : r === 0
            ? 'rgba(124, 124, 128, 0.72)'
            : 'rgba(84, 84, 88, 0.78)'
      ctx.fill()

      ctx.font = '400 19px -apple-system, BlinkMacSystemFont, "SF Pro Display", sans-serif'
      ctx.fillStyle = '#ffffff'
      ctx.fillText(label, cx, cy + 1)
    })
  })

  ctx.restore()

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)'
  ctx.lineWidth = 0.5
  ctx.beginPath()
  ctx.roundRect(0.25, 0.25, w - 0.5, h - 0.5, 22)
  ctx.stroke()

  return c
}

interface CalculatorAppProps {
  isOpen: boolean
  openMode: 'normal' | 'restore'
  zIndex?: number
  onFocus?: () => void
  onClose: () => void
  onMinimizeStart: () => void
  onMinimizeEnd: () => void
}

export function CalculatorApp({
  isOpen,
  openMode,
  zIndex = 15,
  onFocus,
  onClose,
  onMinimizeStart,
  onMinimizeEnd,
}: CalculatorAppProps) {
  const windowRef = useRef<HTMLDivElement | null>(null)
  const genieRef = useRef<GenieAnimator | null>(null)
  const lastWinRectRef = useRef<GenieRect | null>(null)
  const lastSnapshotRef = useRef<HTMLCanvasElement | null>(null)
  const prevOpenRef = useRef(false)

  const [display, setDisplay] = useState('0')
  const [expr, setExpr] = useState('')
  const [storedValue, setStoredValue] = useState<number | null>(null)
  const [pendingOp, setPendingOp] = useState<Op | null>(null)
  const [waitingForOperand, setWaitingForOperand] = useState(false)
  const [isAnimatingGenie, setIsAnimatingGenie] = useState(false)
  const [isClosing, setIsClosing] = useState(false)
  const [pos, setPos] = useState(() => ({
    x: Math.max(24, Math.round((window.innerWidth - 248) * 0.65)),
    y: Math.max(44, Math.round((window.innerHeight - 440) * 0.38)),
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
    const snapshotCanvas = captureCalculatorSnapshot(rect, expr, formatDisplay(display))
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
    if (e.button !== 0) return
    if ((e.target as HTMLElement).closest('button')) return
    e.preventDefault()

    const startX = e.clientX
    const startY = e.clientY
    const originX = pos.x
    const originY = pos.y

    const onMove = (ev: PointerEvent) => {
      const nextX = Math.min(Math.max(8, originX + ev.clientX - startX), window.innerWidth - 260)
      const nextY = Math.min(Math.max(30, originY + ev.clientY - startY), window.innerHeight - 140)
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

  const inputDigit = (digit: string) => {
    if (waitingForOperand || display === 'Error') {
      setDisplay(digit)
      setWaitingForOperand(false)
      return
    }
    setDisplay((prev) => (prev === '0' ? digit : prev.length < 12 ? prev + digit : prev))
  }

  const inputDot = () => {
    if (waitingForOperand || display === 'Error') {
      setDisplay('0.')
      setWaitingForOperand(false)
      return
    }
    if (!display.includes('.')) {
      setDisplay((prev) => `${prev}.`)
    }
  }

  const clearAll = () => {
    setDisplay('0')
    setExpr('')
    setStoredValue(null)
    setPendingOp(null)
    setWaitingForOperand(false)
  }

  const backspace = () => {
    if (waitingForOperand || display === 'Error') return
    setDisplay((prev) => {
      if (prev.length <= 1 || (prev.length === 2 && prev.startsWith('-'))) return '0'
      return prev.slice(0, -1)
    })
  }

  const toggleSign = () => {
    if (display === '0' || display === 'Error') return
    setDisplay((prev) => (prev.startsWith('-') ? prev.slice(1) : `-${prev}`))
  }

  const inputPercent = () => {
    const val = Number(display)
    if (!Number.isFinite(val)) return
    setDisplay(String(Number((val / 100).toPrecision(10))))
  }

  const handleOp = (nextOp: Op) => {
    const current = Number(display)
    if (!Number.isFinite(current)) return

    if (storedValue !== null && pendingOp && !waitingForOperand) {
      const result = compute(storedValue, current, pendingOp)
      const resStr = Number.isFinite(result) ? String(Number(result.toPrecision(10))) : 'Error'
      setDisplay(resStr)
      setStoredValue(Number.isFinite(result) ? result : null)
      setExpr(`${formatDisplay(resStr)}${nextOp}`)
    } else {
      setStoredValue(current)
      setExpr(`${formatDisplay(display)}${nextOp}`)
    }

    setPendingOp(nextOp)
    setWaitingForOperand(true)
  }

  const handleEquals = () => {
    if (storedValue === null || !pendingOp) return
    const current = Number(display)
    if (!Number.isFinite(current)) return
    const result = compute(storedValue, current, pendingOp)
    setExpr(`${formatDisplay(String(storedValue))}${pendingOp}${formatDisplay(display)}`)
    setDisplay(Number.isFinite(result) ? String(Number(result.toPrecision(10))) : 'Error')
    setStoredValue(null)
    setPendingOp(null)
    setWaitingForOperand(true)
  }

  if (!isOpen) {
    return null
  }

  const formatted = formatDisplay(display)
  const sizeClass =
    formatted.length > 10 ? ' is-small' : formatted.length > 7 ? ' is-medium' : ''

  return (
    <div
      ref={windowRef}
      className={`calculator-window${isAnimatingGenie ? ' is-genie-hidden' : ''}${openMode === 'normal' ? ' is-opening' : ''}${isClosing ? ' is-closing' : ''}`}
      style={{ left: `${pos.x}px`, top: `${pos.y}px`, zIndex }}
      onPointerDown={onFocus}
    >
      <header className="calculator-header" onPointerDown={handleHeaderPointerDown}>
        <div className="calculator-traffic-lights">
          <button
            type="button"
            className="calculator-light is-close"
            aria-label="Close Calculator"
            onClick={(e) => {
              e.stopPropagation()
              triggerNormalClose()
            }}
          />
          <button
            type="button"
            className="calculator-light is-min"
            aria-label="Minimize Calculator"
            onClick={(e) => {
              e.stopPropagation()
              triggerGenieMinimize()
            }}
          />
          <button type="button" className="calculator-light is-max" aria-label="Zoom" />
        </div>

        <div className="calculator-header-actions">
          <button type="button" className="calculator-header-btn" aria-label="History">
            <PanelLeft size={15} />
          </button>
          <button type="button" className="calculator-header-btn" aria-label="Mode">
            <Calculator size={15} />
          </button>
        </div>
      </header>

      <div className="calculator-display">
        <div className="calculator-expr">{expr}</div>
        <div className={`calculator-value${sizeClass}`}>{formatted}</div>
      </div>

      <div className="calculator-grid">
        <button type="button" className="calculator-btn is-func" onClick={backspace} aria-label="Backspace">
          <Delete size={19} />
        </button>
        <button type="button" className="calculator-btn is-func" onClick={clearAll}>
          AC
        </button>
        <button type="button" className="calculator-btn is-func" onClick={inputPercent}>
          %
        </button>
        <button
          type="button"
          className={`calculator-btn is-op${pendingOp === '÷' && waitingForOperand ? ' is-active' : ''}`}
          onClick={() => handleOp('÷')}
        >
          ÷
        </button>

        <button type="button" className="calculator-btn is-digit" onClick={() => inputDigit('7')}>
          7
        </button>
        <button type="button" className="calculator-btn is-digit" onClick={() => inputDigit('8')}>
          8
        </button>
        <button type="button" className="calculator-btn is-digit" onClick={() => inputDigit('9')}>
          9
        </button>
        <button
          type="button"
          className={`calculator-btn is-op${pendingOp === '×' && waitingForOperand ? ' is-active' : ''}`}
          onClick={() => handleOp('×')}
        >
          ×
        </button>

        <button type="button" className="calculator-btn is-digit" onClick={() => inputDigit('4')}>
          4
        </button>
        <button type="button" className="calculator-btn is-digit" onClick={() => inputDigit('5')}>
          5
        </button>
        <button type="button" className="calculator-btn is-digit" onClick={() => inputDigit('6')}>
          6
        </button>
        <button
          type="button"
          className={`calculator-btn is-op${pendingOp === '−' && waitingForOperand ? ' is-active' : ''}`}
          onClick={() => handleOp('−')}
        >
          −
        </button>

        <button type="button" className="calculator-btn is-digit" onClick={() => inputDigit('1')}>
          1
        </button>
        <button type="button" className="calculator-btn is-digit" onClick={() => inputDigit('2')}>
          2
        </button>
        <button type="button" className="calculator-btn is-digit" onClick={() => inputDigit('3')}>
          3
        </button>
        <button
          type="button"
          className={`calculator-btn is-op${pendingOp === '+' && waitingForOperand ? ' is-active' : ''}`}
          onClick={() => handleOp('+')}
        >
          +
        </button>

        <button type="button" className="calculator-btn is-digit" onClick={toggleSign}>
          ⁺⁄₋
        </button>
        <button type="button" className="calculator-btn is-digit" onClick={() => inputDigit('0')}>
          0
        </button>
        <button type="button" className="calculator-btn is-digit" onClick={inputDot}>
          .
        </button>
        <button type="button" className="calculator-btn is-op" onClick={handleEquals}>
          =
        </button>
      </div>
    </div>
  )
}
