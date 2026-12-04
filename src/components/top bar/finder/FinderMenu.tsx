import { useEffect } from 'react'
import { createGlassCard, setGlassCardBackground } from '../glass-card.js'
import { getDesktopCanvas } from '../../../desktop-canvas'
import './FinderMenu.css'

const CARD_W = 236
const CARD_H = 250
const TOP_OFFSET = 38

function getCardPosition(anchorLeft: number) {
  const left = Math.min(Math.max(12, anchorLeft), window.innerWidth - CARD_W - 12)
  return {
    x: left + CARD_W * 0.5,
    y: TOP_OFFSET + CARD_H * 0.5,
  }
}

interface FinderMenuProps {
  anchorLeft: number
}

const GEAR_ICON = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
  <circle cx="12" cy="12" r="3"/>
  <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.82 1 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>
</svg>`

const TRASH_ICON = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
  <path d="M3 6h18"/>
  <path d="M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2"/>
  <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/>
  <path d="M10 11v6M14 11v6"/>
</svg>`

const CHEVRON_ICON = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
  <path d="m9 6 6 6-6 6"/>
</svg>`

export function FinderMenu({ anchorLeft }: FinderMenuProps) {
  useEffect(() => {
    const canvas = getDesktopCanvas()
    if (canvas) setGlassCardBackground(canvas)

    const pos = getCardPosition(anchorLeft)
    const card = createGlassCard({
      width: CARD_W,
      height: CARD_H,
      radius: 18,
      x: pos.x,
      y: pos.y,
      initialAnim: 0,
      draggable: false,
      tintStrength: 0.9,
    })

    card.element.classList.add('finder-menu-card')
    card.element.innerHTML = ''

    const makeRow = (
      label: string,
      opts?: { icon?: string; shortcut?: string; chevron?: boolean; disabled?: boolean },
    ) => {
      const btn = document.createElement('button')
      btn.type = 'button'
      btn.className = 'finder-menu-row'
      if (opts?.disabled) btn.disabled = true

      const left = document.createElement('span')
      left.className = 'finder-menu-left'
      if (opts?.icon) {
        const ic = document.createElement('span')
        ic.className = 'finder-menu-icon'
        ic.innerHTML = opts.icon
        left.appendChild(ic)
      }
      const text = document.createElement('span')
      text.textContent = label
      left.appendChild(text)
      btn.appendChild(left)

      if (opts?.shortcut) {
        const sc = document.createElement('span')
        sc.className = 'finder-menu-shortcut'
        sc.textContent = opts.shortcut
        btn.appendChild(sc)
      } else if (opts?.chevron) {
        const ch = document.createElement('span')
        ch.className = 'finder-menu-chevron'
        ch.innerHTML = CHEVRON_ICON
        btn.appendChild(ch)
      }

      if (!opts?.disabled) {
        btn.addEventListener('click', () => card.pulse())
      }
      return btn
    }

    const makeDivider = () => {
      const div = document.createElement('div')
      div.className = 'finder-menu-divider'
      return div
    }

    card.element.append(
      makeRow('About Finder'),
      makeDivider(),
      makeRow('Settings...', { icon: GEAR_ICON, shortcut: '⌘ ,' }),
      makeDivider(),
      makeRow('Empty Trash...', { icon: TRASH_ICON, shortcut: '⇧ ⌘ ⌫' }),
      makeDivider(),
      makeRow('Services', { chevron: true }),
      makeDivider(),
      makeRow('Hide Finder', { shortcut: '⌘ H' }),
      makeRow('Hide Others', { shortcut: '⌥ ⌘ H' }),
      makeRow('Show All', { disabled: true }),
    )

    card.play()

    const handleResize = () => {
      const next = getCardPosition(anchorLeft)
      card.setPosition(next.x, next.y)
    }
    window.addEventListener('resize', handleResize)

    return () => {
      window.removeEventListener('resize', handleResize)
      card.destroy()
    }
  }, [anchorLeft])

  return null
}
