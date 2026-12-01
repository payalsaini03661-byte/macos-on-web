import { useEffect } from 'react'
import { createGlassCard, setGlassCardBackground } from '../top bar/glass-card.js'
import {
  getDesktopCanvas,
  refreshDesktopBackdrop,
  registerDesktopWidgetDrawer,
  unregisterDesktopWidgetDrawer,
} from '../../desktop-canvas'
import './CalendarWidget.css'

const WIDGET_SIZE = 170
const WIDGET_RIGHT = 16
const WIDGET_GAP = 16
const WIDGET_TOP = 46
const WEEKDAYS = ['S', 'M', 'T', 'W', 'T', 'F', 'S']

export function CalendarWidget() {
  useEffect(() => {
    const canvas = getDesktopCanvas()
    if (canvas) setGlassCardBackground(canvas)

    const card = createGlassCard({
      width: WIDGET_SIZE,
      height: WIDGET_SIZE,
      radius: 26,
      x: window.innerWidth - WIDGET_RIGHT - WIDGET_SIZE * 2 - WIDGET_GAP + WIDGET_SIZE * 0.5,
      y: WIDGET_TOP + WIDGET_SIZE * 0.5,
      initialAnim: 1,
      darkCard: true,
      draggable: true,
      storageKey: 'calendar-widget-pos',
    })

    card.element.classList.add('calendar-widget-card')
    card.element.innerHTML = ''

    const now = new Date()
    const year = now.getFullYear()
    const month = now.getMonth()
    const today = now.getDate()

    const monthEl = document.createElement('div')
    monthEl.className = 'calendar-widget-month'
    monthEl.textContent = now
      .toLocaleDateString('en-US', { month: 'long' })
      .toUpperCase()

    const grid = document.createElement('div')
    grid.className = 'calendar-widget-grid'

    for (const dayLabel of WEEKDAYS) {
      const wd = document.createElement('span')
      wd.className = 'calendar-widget-weekday'
      wd.textContent = dayLabel
      grid.appendChild(wd)
    }

    const firstDayIndex = new Date(year, month, 1).getDay()
    const daysInMonth = new Date(year, month + 1, 0).getDate()

    for (let i = 0; i < firstDayIndex; i++) {
      grid.appendChild(document.createElement('span'))
    }

    for (let day = 1; day <= daysInMonth; day++) {
      const cell = document.createElement('span')
      cell.className = 'calendar-widget-day'
      const dayOfWeek = (firstDayIndex + day - 1) % 7
      if (dayOfWeek === 0 || dayOfWeek === 6) {
        cell.classList.add('is-weekend')
      }
      if (day === today) {
        cell.classList.add('is-today')
      }
      cell.textContent = String(day)
      grid.appendChild(cell)
    }

    card.element.append(monthEl, grid)

    const drawToBackdrop = (ctx: CanvasRenderingContext2D) => {
      const rect = card.element.getBoundingClientRect()
      if (rect.width <= 0 || rect.height <= 0) return

      ctx.save()
      const grad = ctx.createLinearGradient(0, rect.top, 0, rect.bottom)
      grad.addColorStop(0, 'rgb(33, 33, 37)')
      grad.addColorStop(1, 'rgb(14, 14, 16)')
      ctx.fillStyle = grad
      ctx.beginPath()
      ctx.roundRect(rect.left, rect.top, rect.width, rect.height, 26)
      ctx.fill()

      ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)'
      ctx.lineWidth = 1
      ctx.stroke()

      const padX = 14
      const padTop = 14
      ctx.font = '700 11px -apple-system, BlinkMacSystemFont, "SF Pro Text", sans-serif'
      ctx.fillStyle = '#ff453a'
      ctx.textAlign = 'left'
      ctx.textBaseline = 'top'
      ctx.fillText(monthEl.textContent || '', rect.left + padX + 2, rect.top + padTop)

      const gridLeft = rect.left + padX
      const gridTop = rect.top + padTop + 19
      const colW = (rect.width - padX * 2) / 7
      const rowH = (rect.height - padTop - 12 - 19) / 7

      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'

      ctx.font = '600 10px -apple-system, BlinkMacSystemFont, "SF Pro Text", sans-serif'
      ctx.fillStyle = 'rgba(255, 255, 255, 0.52)'
      WEEKDAYS.forEach((d, c) => {
        ctx.fillText(d, gridLeft + colW * (c + 0.5), gridTop + rowH * 0.5)
      })

      ctx.font = '600 11px -apple-system, BlinkMacSystemFont, "SF Pro Text", sans-serif'
      for (let day = 1; day <= daysInMonth; day++) {
        const slot = firstDayIndex + day - 1
        const c = slot % 7
        const r = Math.floor(slot / 7) + 1
        const cx = gridLeft + colW * (c + 0.5)
        const cy = gridTop + rowH * (r + 0.5)

        if (day === today) {
          ctx.fillStyle = '#ff453a'
          ctx.beginPath()
          ctx.arc(cx, cy, 9.5, 0, Math.PI * 2)
          ctx.fill()
          ctx.fillStyle = '#ffffff'
        } else {
          ctx.fillStyle =
            c === 0 || c === 6 ? 'rgba(255, 255, 255, 0.45)' : 'rgba(255, 255, 255, 0.94)'
        }
        ctx.fillText(String(day), cx, cy + 0.5)
      }
      ctx.restore()
    }

    registerDesktopWidgetDrawer('calendar-widget', drawToBackdrop)
    const onPointerUp = () => refreshDesktopBackdrop()
    card.element.addEventListener('pointerup', onPointerUp)

    return () => {
      card.element.removeEventListener('pointerup', onPointerUp)
      unregisterDesktopWidgetDrawer('calendar-widget')
      card.destroy()
    }
  }, [])

  return null
}
