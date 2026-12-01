import { setCircleButtonBackground } from './components/top bar/control centre/circle-button.js'
import { setPillBackground } from './components/top bar/control centre/pill.js'
import { setGlassCardBackground } from './components/top bar/glass-card.js'
import { setPillBackground as setDockBackground } from './components/dock/mac.js'

type WidgetDrawer = (ctx: CanvasRenderingContext2D, dpr: number) => void

let rawDesktopCanvas: HTMLCanvasElement | null = null
let compositeCanvas: HTMLCanvasElement | null = null
const widgetDrawers = new Map<string, WidgetDrawer>()

function pushBackdrop(canvas: HTMLCanvasElement) {
  setPillBackground(canvas)
  setCircleButtonBackground(canvas)
  setGlassCardBackground(canvas)
  setDockBackground(canvas)
}

export function refreshDesktopBackdrop() {
  if (!rawDesktopCanvas) return

  if (widgetDrawers.size === 0) {
    pushBackdrop(rawDesktopCanvas)
    return
  }

  if (!compositeCanvas) {
    compositeCanvas = document.createElement('canvas')
  }

  if (
    compositeCanvas.width !== rawDesktopCanvas.width ||
    compositeCanvas.height !== rawDesktopCanvas.height
  ) {
    compositeCanvas.width = rawDesktopCanvas.width
    compositeCanvas.height = rawDesktopCanvas.height
  }

  const ctx = compositeCanvas.getContext('2d')
  if (!ctx) {
    pushBackdrop(rawDesktopCanvas)
    return
  }

  ctx.setTransform(1, 0, 0, 1, 0, 0)
  ctx.clearRect(0, 0, compositeCanvas.width, compositeCanvas.height)
  ctx.drawImage(rawDesktopCanvas, 0, 0)

  const cssW = rawDesktopCanvas.clientWidth || window.innerWidth || 1
  const dpr = rawDesktopCanvas.width / cssW

  ctx.save()
  ctx.scale(dpr, dpr)
  for (const draw of widgetDrawers.values()) {
    draw(ctx, dpr)
  }
  ctx.restore()

  pushBackdrop(compositeCanvas)
}

export function registerDesktopWidgetDrawer(id: string, draw: WidgetDrawer) {
  widgetDrawers.set(id, draw)
  refreshDesktopBackdrop()
}

export function unregisterDesktopWidgetDrawer(id: string) {
  if (widgetDrawers.delete(id)) {
    refreshDesktopBackdrop()
  }
}

export function setDesktopCanvas(canvas: HTMLCanvasElement) {
  rawDesktopCanvas = canvas
  refreshDesktopBackdrop()
}

export function getDesktopCanvas(): HTMLCanvasElement | null {
  if (widgetDrawers.size > 0 && compositeCanvas) {
    return compositeCanvas
  }
  return rawDesktopCanvas
}
