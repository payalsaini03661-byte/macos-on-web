import { useEffect } from 'react'
import { createGlassCard, setGlassCardBackground } from '../glass-card.js'
import { getDesktopCanvas } from '../../../desktop-canvas'
import './WindowMenu.css'

const CARD_W = 248
const CARD_H = 418
const TOP_OFFSET = 38

function getCardPosition(anchorLeft: number) {
  const left = Math.min(Math.max(12, anchorLeft), window.innerWidth - CARD_W - 12)
  return {
    x: left + CARD_W * 0.5,
    y: TOP_OFFSET + CARD_H * 0.5,
  }
}

interface WindowMenuProps {
  anchorLeft: number
}

const MOVE_RESIZE_ICON = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
  <rect x="3.5" y="4.5" width="17" height="15" rx="2"/>
  <rect x="6" y="7" width="5.5" height="10" rx="1" fill="currentColor" stroke="none"/>
  <path d="M14 12h4M16 10l2 2-2 2" stroke-linecap="round" stroke-linejoin="round"/>
</svg>`

const TILE_ICON = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
  <rect x="3.5" y="4.5" width="17" height="15" rx="2"/>
  <path d="M12 4.5v15"/>
</svg>`

const CHEVRON_ICON = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
  <path d="m9 6 6 6-6 6"/>
</svg>`

export function WindowMenu({ anchorLeft }: WindowMenuProps) {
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

    card.element.classList.add('window-menu-card')
    card.element.innerHTML = ''

    const makeRow = (
      label: string,
      opts?: { icon?: string; shortcut?: string; chevron?: boolean; disabled?: boolean },
    ) => {
      const btn = document.createElement('button')
      btn.type = 'button'
      btn.className = 'window-menu-row'
      if (opts?.disabled) btn.disabled = true

      const left = document.createElement('span')
      left.className = 'window-menu-left'
      if (opts?.icon) {
        const ic = document.createElement('span')
        ic.className = 'window-menu-icon'
        ic.innerHTML = opts.icon
        left.appendChild(ic)
      }
      const text = document.createElement('span')
      text.textContent = label
      left.appendChild(text)
      btn.appendChild(left)

      if (opts?.shortcut) {
        const sc = document.createElement('span')
        sc.className = 'window-menu-shortcut'
        sc.textContent = opts.shortcut
        btn.appendChild(sc)
      } else if (opts?.chevron) {
        const ch = document.createElement('span')
        ch.className = 'window-menu-chevron'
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
      div.className = 'window-menu-divider'
      return div
    }

    card.element.append(
      makeRow('Minimize', { shortcut: '⌘ M', disabled: true }),
      makeRow('Zoom', { disabled: true }),
      makeRow('Fill', { shortcut: '⌃ 🌐 F', disabled: true }),
      makeRow('Center', { shortcut: '⌃ 🌐 C', disabled: true }),
      makeDivider(),
      makeRow('Move & Resize', { icon: MOVE_RESIZE_ICON, chevron: true }),
      makeRow('Full Screen Tile', { icon: TILE_ICON, chevron: true, disabled: true }),
      makeDivider(),
      makeRow('Bring All to Front'),
      makeRow('Cycle Through Windows', { shortcut: '⌘ `' }),
      makeRow('Remove Window from Set', { disabled: true }),
      makeDivider(),
      makeRow('Show Previous Tab', { shortcut: '⌃ ⇧ ⇥', disabled: true }),
      makeRow('Show Next Tab', { shortcut: '⌃ ⇥', disabled: true }),
      makeRow('Move Tab to New Window', { disabled: true }),
      makeRow('Merge All Windows', { disabled: true }),
      makeDivider(),
      makeRow('Show Progress Window', { disabled: true }),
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
