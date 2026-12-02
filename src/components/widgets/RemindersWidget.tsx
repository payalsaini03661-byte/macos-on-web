import { useEffect } from 'react'
import { createGlassCard, setGlassCardBackground } from '../top bar/glass-card.js'
import {
  getDesktopCanvas,
  refreshDesktopBackdrop,
  registerDesktopWidgetDrawer,
  unregisterDesktopWidgetDrawer,
} from '../../desktop-canvas'
import './RemindersWidget.css'

const WIDGET_SIZE = 170
const WIDGET_LEFT = 16
const WIDGET_GAP = 16
const WIDGET_TOP = 46

const INITIAL_REMINDERS = [
  { text: 'Drink coffee', done: false },
  { text: 'Build Liquid Glass', done: false },
]

export function RemindersWidget() {
  useEffect(() => {
    const canvas = getDesktopCanvas()
    if (canvas) setGlassCardBackground(canvas)

    const card = createGlassCard({
      width: WIDGET_SIZE,
      height: WIDGET_SIZE,
      radius: 26,
      x: WIDGET_LEFT + WIDGET_SIZE + WIDGET_GAP + WIDGET_SIZE * 0.5,
      y: WIDGET_TOP + WIDGET_SIZE * 0.5,
      initialAnim: 1,
      darkCard: true,
      layer: 'desktop',
      draggable: true,
      storageKey: 'reminders-widget-pos-left',
    })

    card.element.classList.add('reminders-widget-card')
    card.element.innerHTML = ''

    const items = INITIAL_REMINDERS.map((r) => ({ ...r }))

    const header = document.createElement('div')
    header.className = 'reminders-widget-header'

    const titleEl = document.createElement('span')
    titleEl.className = 'reminders-widget-title'
    titleEl.textContent = 'Reminders'

    const countEl = document.createElement('span')
    countEl.className = 'reminders-widget-count'

    const syncCount = () => {
      countEl.textContent = String(items.filter((item) => !item.done).length)
    }
    syncCount()

    header.append(titleEl, countEl)

    const list = document.createElement('div')
    list.className = 'reminders-widget-list'

    const checkSVG = `<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M3.5 8.5 6.5 11.5 12.5 4.5"/></svg>`

    items.forEach((item) => {
      const row = document.createElement('button')
      row.type = 'button'
      row.className = 'reminders-widget-item'

      const check = document.createElement('span')
      check.className = 'reminders-widget-check'
      check.innerHTML = checkSVG

      const label = document.createElement('span')
      label.className = 'reminders-widget-label'
      label.textContent = item.text

      row.append(check, label)
      row.addEventListener('pointerdown', (e) => e.stopPropagation())
      row.addEventListener('click', () => {
        item.done = !item.done
        row.classList.toggle('is-done', item.done)
        syncCount()
        refreshDesktopBackdrop()
      })

      list.appendChild(row)
    })

    card.element.append(header, list)

    const drawToBackdrop = (ctx: CanvasRenderingContext2D) => {
      const rect = card.element.getBoundingClientRect()
      if (rect.width <= 0 || rect.height <= 0) return

      ctx.save()
      const grad = ctx.createLinearGradient(0, rect.top, 0, rect.bottom)
      grad.addColorStop(0, 'rgba(33, 33, 37, 0.52)')
      grad.addColorStop(1, 'rgba(14, 14, 16, 0.58)')
      ctx.fillStyle = grad
      ctx.beginPath()
      ctx.roundRect(rect.left, rect.top, rect.width, rect.height, 26)
      ctx.fill()

      ctx.strokeStyle = 'rgba(255, 255, 255, 0.34)'
      ctx.lineWidth = 1
      ctx.stroke()

      const padX = 14
      const padTop = 13
      ctx.font = '700 14.5px -apple-system, BlinkMacSystemFont, "SF Pro Text", sans-serif'
      ctx.fillStyle = '#ff9f0a'
      ctx.textAlign = 'left'
      ctx.textBaseline = 'top'
      ctx.fillText('Reminders', rect.left + padX, rect.top + padTop)

      ctx.font = '700 20px -apple-system, BlinkMacSystemFont, "SF Pro Text", sans-serif'
      ctx.fillStyle = '#ffffff'
      ctx.textAlign = 'right'
      ctx.fillText(
        String(items.filter((it) => !it.done).length),
        rect.right - padX,
        rect.top + padTop - 2,
      )

      ctx.textAlign = 'left'
      ctx.textBaseline = 'middle'
      ctx.font = '600 12.5px -apple-system, BlinkMacSystemFont, "SF Pro Text", sans-serif'

      items.forEach((item, idx) => {
        const cy = rect.top + padTop + 34 + idx * 27
        const cx = rect.left + padX + 8.5

        ctx.beginPath()
        ctx.arc(cx, cy, 8, 0, Math.PI * 2)
        if (item.done) {
          ctx.fillStyle = '#ff9f0a'
          ctx.fill()
        } else {
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)'
          ctx.lineWidth = 1.5
          ctx.stroke()
        }

        ctx.fillStyle = item.done ? 'rgba(255, 255, 255, 0.48)' : '#ffffff'
        ctx.fillText(item.text, rect.left + padX + 26, cy)
      })
      ctx.restore()
    }

    registerDesktopWidgetDrawer('reminders-widget', drawToBackdrop)
    const onPointerUp = () => refreshDesktopBackdrop()
    card.element.addEventListener('pointerup', onPointerUp)

    return () => {
      card.element.removeEventListener('pointerup', onPointerUp)
      unregisterDesktopWidgetDrawer('reminders-widget')
      card.destroy()
    }
  }, [])

  return null
}
