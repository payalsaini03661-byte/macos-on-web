import { useEffect, useRef } from 'react'
import wallpaper from '../../../wallpaper/wallpaper.png'
import { setDesktopCanvas } from '../../desktop-canvas'

const COL_W = 128
const CELL_H = 142
const COL_GAP = 10
const ROW_GAP = 12
const COL_STEP = COL_W + COL_GAP
const ROW_STEP = CELL_H + ROW_GAP
const RIGHT_MARGIN = 24
const TOP_MARGIN = 36
const BOTTOM_MARGIN = 16
const DRAG_THRESHOLD = 4
const SETTLE_DURATION_MS = 160

type DesktopItem = {
  id: string
  kind: 'folder' | 'image'
  name: string
  meta?: string
  imageIndex?: number
  x: number
  y: number
}

function getRightGridAnchorX(w: number) {
  return Math.max(8, w - RIGHT_MARGIN - COL_W * 2 - COL_GAP)
}

function clampPosition(x: number, y: number, w: number, h: number) {
  const maxX = Math.max(8, w - COL_W - 8)
  const maxY = Math.max(TOP_MARGIN, h - CELL_H - BOTTOM_MARGIN)
  return {
    x: Math.min(Math.max(8, x), maxX),
    y: Math.min(Math.max(TOP_MARGIN, y), maxY),
  }
}

function snapToNearestFreeCell(
  targetX: number,
  targetY: number,
  w: number,
  h: number,
  items: DesktopItem[],
  movingId: string,
) {
  const anchorX = getRightGridAnchorX(w)
  const baseCol = Math.round((targetX - anchorX) / COL_STEP)
  const baseRow = Math.round((targetY - TOP_MARGIN) / ROW_STEP)

  const maxX = Math.max(8, w - COL_W - 8)
  const maxY = Math.max(TOP_MARGIN, h - CELL_H - BOTTOM_MARGIN)

  const isOccupied = (gx: number, gy: number) =>
    items.some(
      (item) =>
        item.id !== movingId &&
        Math.abs(item.x - gx) < COL_W * 0.5 &&
        Math.abs(item.y - gy) < CELL_H * 0.5,
    )

  let best: { x: number; y: number; dist: number } | null = null
  const minCol = Math.ceil((8 - anchorX) / COL_STEP)
  const maxCol = Math.floor((maxX - anchorX) / COL_STEP)
  const minRow = 0
  const maxRow = Math.floor((maxY - TOP_MARGIN) / ROW_STEP)

  for (let col = minCol; col <= maxCol; col++) {
    const gx = anchorX + col * COL_STEP
    for (let row = minRow; row <= maxRow; row++) {
      const gy = TOP_MARGIN + row * ROW_STEP
      if (isOccupied(gx, gy)) continue
      const dx = gx - targetX
      const dy = gy - targetY
      const dist = dx * dx + dy * dy
      if (!best || dist < best.dist) {
        best = { x: gx, y: gy, dist }
      }
    }
  }

  if (!best) {
    return clampPosition(anchorX + baseCol * COL_STEP, TOP_MARGIN + baseRow * ROW_STEP, w, h)
  }

  return { x: best.x, y: best.y }
}

function drawCoverImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  width: number,
  height: number,
) {
  const imgRatio = img.naturalWidth / img.naturalHeight
  const viewRatio = width / height
  let drawW = width
  let drawH = height
  let offsetX = 0
  let offsetY = 0

  if (viewRatio > imgRatio) {
    drawH = width / imgRatio
    offsetY = (height - drawH) * 0.5
  } else {
    drawW = height * imgRatio
    offsetX = (width - drawW) * 0.5
  }

  ctx.clearRect(0, 0, width, height)
  ctx.drawImage(img, offsetX, offsetY, drawW, drawH)
}

function drawMacFolder(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) {
  const sx = w / 64
  const sy = h / 52

  ctx.save()
  ctx.translate(x, y)
  ctx.scale(sx, sy)
  ctx.shadowColor = 'rgba(0, 0, 0, 0.48)'
  ctx.shadowBlur = 8
  ctx.shadowOffsetY = 4

  // Back tab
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

  ctx.shadowColor = 'transparent'

  // White paper sheet
  ctx.fillStyle = '#ffffff'
  ctx.beginPath()
  ctx.roundRect(4.5, 12, 55, 9, 2.5)
  ctx.fill()

  // Front flap
  const frontGrad = ctx.createLinearGradient(0, 14.5, 0, 49)
  frontGrad.addColorStop(0, '#a7a8ac')
  frontGrad.addColorStop(1, '#8b8c90')
  ctx.fillStyle = frontGrad
  ctx.beginPath()
  ctx.roundRect(2, 14.5, 60, 34.5, 5)
  ctx.fill()

  // Top edge highlight
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.32)'
  ctx.lineWidth = 0.9
  ctx.beginPath()
  ctx.moveTo(7, 15)
  ctx.lineTo(57, 15)
  ctx.stroke()

  ctx.restore()
}

function drawDesktopLabel(
  ctx: CanvasRenderingContext2D,
  centerX: number,
  topY: number,
  name: string,
  meta?: string,
  selected = false,
) {
  ctx.save()
  ctx.textAlign = 'center'
  ctx.textBaseline = 'top'

  ctx.font = '600 13.5px -apple-system, BlinkMacSystemFont, "SF Pro Text", sans-serif'
  if (selected) {
    const textW = ctx.measureText(name).width
    const pillW = Math.min(COL_W - 4, textW + 14)
    const pillH = 20
    ctx.fillStyle = 'rgba(135, 135, 140, 0.68)'
    ctx.beginPath()
    ctx.roundRect(centerX - pillW * 0.5, topY - 2, pillW, pillH, 5)
    ctx.fill()
    ctx.fillStyle = '#ffffff'
    ctx.fillText(name, centerX, topY)
  } else {
    ctx.shadowColor = 'rgba(0, 0, 0, 0.75)'
    ctx.shadowBlur = 3
    ctx.shadowOffsetY = 1
    ctx.fillStyle = '#ffffff'
    ctx.fillText(name, centerX, topY)
  }

  if (meta) {
    ctx.shadowColor = 'rgba(0, 0, 0, 0.75)'
    ctx.shadowBlur = 3
    ctx.shadowOffsetY = 1
    ctx.font = '600 11.5px -apple-system, BlinkMacSystemFont, "SF Pro Text", sans-serif'
    ctx.fillStyle = 'rgba(255, 255, 255, 0.88)'
    ctx.fillText(meta, centerX, topY + 19)
  }
  ctx.restore()
}

function drawDesktopItem(
  ctx: CanvasRenderingContext2D,
  item: DesktopItem,
  x: number,
  y: number,
  thumbImgs: HTMLImageElement[],
  options: { selected?: boolean; alpha?: number; scale?: number; elevated?: boolean } = {},
) {
  const { selected = false, alpha = 1, scale = 1, elevated = false } = options
  const centerX = x + COL_W * 0.5
  const centerY = y + CELL_H * 0.5

  ctx.save()
  ctx.globalAlpha = alpha
  if (scale !== 1) {
    ctx.translate(centerX, centerY)
    ctx.scale(scale, scale)
    ctx.translate(-centerX, -centerY)
  }

  if (selected) {
    ctx.save()
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.36)'
    ctx.lineWidth = 1.5
    ctx.beginPath()
    ctx.roundRect(x + 12, y + 1, 104, 100, 10)
    ctx.stroke()
    ctx.restore()
  }

  if (item.kind === 'folder') {
    if (elevated) {
      ctx.save()
      ctx.shadowColor = 'rgba(0, 0, 0, 0.38)'
      ctx.shadowBlur = 18
      ctx.shadowOffsetY = 10
      drawMacFolder(ctx, centerX - 45, y + 9, 90, 88)
      ctx.restore()
    } else {
      drawMacFolder(ctx, centerX - 45, y + 9, 90, 88)
    }
  } else if (item.imageIndex !== undefined) {
    const im = thumbImgs[item.imageIndex]
    if (im && im.complete && im.naturalWidth > 0) {
      const ratio = im.naturalWidth / im.naturalHeight
      let dw = 98
      let dh = dw / ratio
      if (dh > 76) {
        dh = 76
        dw = dh * ratio
      }
      const ix = centerX - dw * 0.5
      const iy = y + 6 + (94 - dh) * 0.5
      ctx.save()
      ctx.shadowColor = elevated ? 'rgba(0, 0, 0, 0.45)' : 'rgba(0, 0, 0, 0.5)'
      ctx.shadowBlur = elevated ? 18 : 10
      ctx.shadowOffsetY = elevated ? 10 : 4
      ctx.beginPath()
      ctx.roundRect(ix, iy, dw, dh, 4)
      ctx.clip()
      ctx.drawImage(im, ix, iy, dw, dh)
      ctx.restore()

      ctx.save()
      ctx.strokeStyle = 'rgba(185, 185, 195, 0.42)'
      ctx.lineWidth = 0.75
      ctx.beginPath()
      ctx.roundRect(ix, iy, dw, dh, 4)
      ctx.stroke()
      ctx.restore()
    }
  }

  drawDesktopLabel(ctx, centerX, y + 107, item.name, item.meta, selected)
  ctx.restore()
}

interface DesktopFolderProps {
  wallpaperSrc?: string
  onOpenContextMenu?: (pos: { x: number; y: number }) => void
}

export function DesktopFolder({
  wallpaperSrc = wallpaper,
  onOpenContextMenu,
}: DesktopFolderProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const changeWallpaperRef = useRef<((nextSrc: string) => void) | null>(null)
  const initialWallpaperRef = useRef(wallpaperSrc)

  useEffect(() => {
    changeWallpaperRef.current?.(wallpaperSrc)
  }, [wallpaperSrc])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const initW = window.innerWidth
    const initGridLeft = getRightGridAnchorX(initW)
    const itemDefs: Omit<DesktopItem, 'x' | 'y'>[] = []
    const items: DesktopItem[] = itemDefs.map((def, i) => ({
      ...def,
      x: initGridLeft + (i % 2) * COL_STEP,
      y: TOP_MARGIN + Math.floor(i / 2) * ROW_STEP,
    }))

    let selectedId: string | null = null
    let dragState: {
      id: string
      pointerId: number
      startX: number
      startY: number
      offsetX: number
      offsetY: number
      dragX: number
      dragY: number
      isDragging: boolean
    } | null = null
    let settleState: {
      id: string
      fromX: number
      fromY: number
      toX: number
      toY: number
      startTime: number
    } | null = null
    let settleRafId: number | null = null

    let wpImg = new Image()
    let prevWpImg: HTMLImageElement | null = null
    let fadeRafId: number | null = null
    let fadeAlpha = 1
    let activeSrc = initialWallpaperRef.current
    const FADE_DURATION_MS = 800

    const thumbImgs = [wallpaper].map((src) => {
      const im = new Image()
      im.onload = () => renderDesktop(true)
      im.src = src
      return im
    })

    const renderDesktop = (syncBackdrop = false) => {
      if (!wpImg.complete || !wpImg.naturalWidth) return
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      const w = window.innerWidth
      const h = window.innerHeight
      const targetW = Math.max(1, Math.round(w * dpr))
      const targetH = Math.max(1, Math.round(h * dpr))
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW
        canvas.height = targetH
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)

      if (prevWpImg && prevWpImg.complete && prevWpImg.naturalWidth && fadeAlpha < 1) {
        drawCoverImage(ctx, prevWpImg, w, h)
        ctx.save()
        ctx.globalAlpha = fadeAlpha
        drawCoverImage(ctx, wpImg, w, h)
        ctx.restore()
      } else {
        drawCoverImage(ctx, wpImg, w, h)
      }

      for (const item of items) {
        if (dragState?.isDragging && dragState.id === item.id) {
          drawDesktopItem(ctx, item, item.x, item.y, thumbImgs, { alpha: 0.35 })
          continue
        }
        drawDesktopItem(ctx, item, item.x, item.y, thumbImgs, {
          selected: selectedId === item.id && !settleState,
        })
      }

      if (dragState?.isDragging) {
        const dragged = items.find((it) => it.id === dragState!.id)
        if (dragged) {
          drawDesktopItem(ctx, dragged, dragState.dragX, dragState.dragY, thumbImgs, {
            alpha: 0.85,
            scale: 1.04,
            elevated: true,
          })
        }
      }

      if (syncBackdrop) {
        setDesktopCanvas(canvas)
      }
    }

    const cancelFade = () => {
      if (fadeRafId !== null) {
        cancelAnimationFrame(fadeRafId)
        fadeRafId = null
      }
    }

    changeWallpaperRef.current = (nextSrc: string) => {
      if (nextSrc === activeSrc) return
      activeSrc = nextSrc
      cancelFade()

      if (wpImg.complete && wpImg.naturalWidth > 0) {
        prevWpImg = wpImg
      }

      const nextImg = new Image()
      wpImg = nextImg
      fadeAlpha = 0

      const startFade = () => {
        if (wpImg !== nextImg) return
        if (!prevWpImg) {
          fadeAlpha = 1
          renderDesktop(true)
          return
        }
        const startTime = performance.now()
        const step = (now: number) => {
          if (wpImg !== nextImg) return
          const t = Math.min(1, (now - startTime) / FADE_DURATION_MS)
          fadeAlpha = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2
          if (t < 1) {
            renderDesktop(false)
            fadeRafId = requestAnimationFrame(step)
          } else {
            prevWpImg = null
            fadeAlpha = 1
            fadeRafId = null
            renderDesktop(true)
          }
        }
        fadeRafId = requestAnimationFrame(step)
      }

      nextImg.onload = startFade
      nextImg.src = nextSrc
      if (nextImg.complete && nextImg.naturalWidth > 0) {
        startFade()
      }
    }

    const hitTestItem = (clientX: number, clientY: number) => {
      for (let i = items.length - 1; i >= 0; i--) {
        const item = items[i]
        if (
          clientX >= item.x &&
          clientX <= item.x + COL_W &&
          clientY >= item.y &&
          clientY <= item.y + CELL_H
        ) {
          return item
        }
      }
      return null
    }

    const cancelSettle = () => {
      if (settleRafId !== null) {
        cancelAnimationFrame(settleRafId)
        settleRafId = null
      }
      settleState = null
    }

    const onPointerDown = (e: PointerEvent) => {
      if (e.button !== 0) return
      e.preventDefault()
      cancelSettle()

      const hit = hitTestItem(e.clientX, e.clientY)
      if (!hit) {
        if (selectedId !== null) {
          selectedId = null
          renderDesktop(false)
        }
        return
      }

      selectedId = hit.id
      dragState = {
        id: hit.id,
        pointerId: e.pointerId,
        startX: e.clientX,
        startY: e.clientY,
        offsetX: e.clientX - hit.x,
        offsetY: e.clientY - hit.y,
        dragX: hit.x,
        dragY: hit.y,
        isDragging: false,
      }
      canvas.style.cursor = 'grabbing'
      renderDesktop(false)
    }

    const onPointerMove = (e: PointerEvent) => {
      if (!dragState) {
        const hit = hitTestItem(e.clientX, e.clientY)
        canvas.style.cursor = hit ? 'grab' : 'default'
        return
      }
      if (e.pointerId !== dragState.pointerId) return

      const dx = e.clientX - dragState.startX
      const dy = e.clientY - dragState.startY
      if (!dragState.isDragging && Math.hypot(dx, dy) >= DRAG_THRESHOLD) {
        dragState.isDragging = true
      }

      if (dragState.isDragging) {
        const clamped = clampPosition(
          e.clientX - dragState.offsetX,
          e.clientY - dragState.offsetY,
          window.innerWidth,
          window.innerHeight,
        )
        dragState.dragX = clamped.x
        dragState.dragY = clamped.y
        renderDesktop(false)
      }
    }

    const finishDrag = (e: PointerEvent) => {
      if (!dragState || e.pointerId !== dragState.pointerId) return
      const active = dragState
      dragState = null

      const hit = hitTestItem(e.clientX, e.clientY)
      canvas.style.cursor = hit ? 'grab' : 'default'

      if (!active.isDragging) return

      const item = items.find((it) => it.id === active.id)
      if (!item) return

      const snapped = snapToNearestFreeCell(
        active.dragX,
        active.dragY,
        window.innerWidth,
        window.innerHeight,
        items,
        item.id,
      )

      settleState = {
        id: item.id,
        fromX: active.dragX,
        fromY: active.dragY,
        toX: snapped.x,
        toY: snapped.y,
        startTime: performance.now(),
      }

      const stepSettle = (now: number) => {
        if (!settleState) return
        const t = Math.min(1, (now - settleState.startTime) / SETTLE_DURATION_MS)
        const ease = 1 - Math.pow(1 - t, 3)
        item.x = settleState.fromX + (settleState.toX - settleState.fromX) * ease
        item.y = settleState.fromY + (settleState.toY - settleState.fromY) * ease

        if (t < 1) {
          renderDesktop(false)
          settleRafId = requestAnimationFrame(stepSettle)
        } else {
          item.x = settleState.toX
          item.y = settleState.toY
          settleState = null
          settleRafId = null
          renderDesktop(true)
        }
      }

      settleRafId = requestAnimationFrame(stepSettle)
    }

    const onResize = () => {
      const w = window.innerWidth
      const h = window.innerHeight
      for (const item of items) {
        const clamped = clampPosition(item.x, item.y, w, h)
        item.x = clamped.x
        item.y = clamped.y
      }
      renderDesktop(true)
    }

    wpImg.onload = () => renderDesktop(true)
    wpImg.src = initialWallpaperRef.current
    if (wpImg.complete && wpImg.naturalWidth) {
      renderDesktop(true)
    }

    canvas.addEventListener('pointerdown', onPointerDown)
    window.addEventListener('pointermove', onPointerMove)
    window.addEventListener('pointerup', finishDrag)
    window.addEventListener('pointercancel', finishDrag)
    window.addEventListener('resize', onResize)

    return () => {
      cancelSettle()
      cancelFade()
      changeWallpaperRef.current = null
      canvas.removeEventListener('pointerdown', onPointerDown)
      window.removeEventListener('pointermove', onPointerMove)
      window.removeEventListener('pointerup', finishDrag)
      window.removeEventListener('pointercancel', finishDrag)
      window.removeEventListener('resize', onResize)
    }
  }, [])

  return (
    <canvas
      ref={canvasRef}
      className="desktop-wallpaper"
      onDoubleClick={(e) => onOpenContextMenu?.({ x: e.clientX, y: e.clientY })}
      onContextMenu={(e) => {
        e.preventDefault()
        onOpenContextMenu?.({ x: e.clientX, y: e.clientY })
      }}
    />
  )
}
