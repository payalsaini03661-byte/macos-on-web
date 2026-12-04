import { useEffect } from 'react'
import { createGlassCard, setGlassCardBackground } from '../glass-card.js'
import { getDesktopCanvas } from '../../../desktop-canvas'
import './AppleMenu.css'

const CARD_W = 248
const CARD_H = 306
const TOP_OFFSET = 38

function getCardPosition(anchorLeft: number) {
  const left = Math.min(Math.max(12, anchorLeft), window.innerWidth - CARD_W - 12)
  return {
    x: left + CARD_W * 0.5,
    y: TOP_OFFSET + CARD_H * 0.5,
  }
}

interface AppleMenuProps {
  anchorLeft: number
}

const MAC_ICON = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
  <rect x="4" y="5" width="16" height="11" rx="1.8"/>
  <path d="M2.5 18.5h19"/>
</svg>`

const GEAR_ICON = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
  <circle cx="12" cy="12" r="3"/>
  <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.82 1 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>
</svg>`

const APPSTORE_ICON = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
  <path d="M12 4.5 6.5 18.5M12 4.5l5.5 14M8.2 14h7.6"/>
</svg>`

const CHEVRON_ICON = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
  <path d="m9 6 6 6-6 6"/>
</svg>`

export function AppleMenu({ anchorLeft }: AppleMenuProps) {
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

    card.element.classList.add('apple-menu-card')
    card.element.innerHTML = ''

    const makeRow = (
      label: string,
      opts?: { icon?: string; badge?: string; shortcut?: string; chevron?: boolean },
    ) => {
      const btn = document.createElement('button')
      btn.type = 'button'
      btn.className = 'apple-menu-row'

      const left = document.createElement('span')
      left.className = 'apple-menu-left'
      if (opts?.icon) {
        const ic = document.createElement('span')
        ic.className = 'apple-menu-icon'
        ic.innerHTML = opts.icon
        left.appendChild(ic)
      }
      const text = document.createElement('span')
      text.textContent = label
      left.appendChild(text)
      btn.appendChild(left)

      if (opts?.badge) {
        const bg = document.createElement('span')
        bg.className = 'apple-menu-badge'
        bg.textContent = opts.badge
        btn.appendChild(bg)
      } else if (opts?.shortcut) {
        const sc = document.createElement('span')
        sc.className = 'apple-menu-shortcut'
        sc.textContent = opts.shortcut
        btn.appendChild(sc)
      } else if (opts?.chevron) {
        const ch = document.createElement('span')
        ch.className = 'apple-menu-chevron'
        ch.innerHTML = CHEVRON_ICON
        btn.appendChild(ch)
      }

      btn.addEventListener('click', () => card.pulse())
      return btn
    }

    const makeDivider = () => {
      const div = document.createElement('div')
      div.className = 'apple-menu-divider'
      return div
    }

    card.element.append(
      makeRow('About This Mac', { icon: MAC_ICON }),
      makeDivider(),
      makeRow('System Settings...', { icon: GEAR_ICON }),
      makeRow('App Store...', { icon: APPSTORE_ICON, badge: '3 updates' }),
      makeDivider(),
      makeRow('Recent Items', { chevron: true }),
      makeDivider(),
      makeRow('Force Quit Finder', { shortcut: '⌥ ⇧ ⌘ ⎋' }),
      makeDivider(),
      makeRow('Sleep'),
      makeRow('Restart...'),
      makeRow('Shut Down...'),
      makeDivider(),
      makeRow('Lock Screen', { shortcut: '⌃ ⌘ Q' }),
      makeRow('Log Out Apple...', { shortcut: '⇧ ⌘ Q' }),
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
