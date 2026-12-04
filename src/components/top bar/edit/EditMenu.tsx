import { useEffect } from 'react'
import { createGlassCard, setGlassCardBackground } from '../glass-card.js'
import { getDesktopCanvas } from '../../../desktop-canvas'
import './EditMenu.css'

const CARD_W = 242
const CARD_H = 368
const TOP_OFFSET = 38

function getCardPosition(anchorLeft: number) {
  const left = Math.min(Math.max(12, anchorLeft), window.innerWidth - CARD_W - 12)
  return {
    x: left + CARD_W * 0.5,
    y: TOP_OFFSET + CARD_H * 0.5,
  }
}

interface EditMenuProps {
  anchorLeft: number
}

const SEARCH_ICON = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true">
  <circle cx="11" cy="11" r="7"/>
  <path d="m20 20-3.5-3.5"/>
</svg>`

const AUTOFILL_ICON = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
  <rect x="3" y="8" width="14" height="9" rx="2"/>
  <path d="M6.5 12.5h.01M9.5 12.5h.01M12.5 12.5h.01"/>
  <path d="M16 7l3-3 2 2-3 3-3 1 1-3z"/>
</svg>`

const MIC_ICON = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
  <rect x="9" y="3" width="6" height="11" rx="3"/>
  <path d="M5 11a7 7 0 0 0 14 0"/>
  <path d="M12 18v3M9 21h6"/>
</svg>`

const EMOJI_ICON = `<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
  <path d="M12 2a10 10 0 1 0 10 10A10 10 0 0 0 12 2Zm-3.2 7.2a1.3 1.3 0 1 1-1.3 1.3 1.3 1.3 0 0 1 1.3-1.3Zm6.4 0a1.3 1.3 0 1 1-1.3 1.3 1.3 1.3 0 0 1 1.3-1.3Zm-3.2 8.1a5.6 5.6 0 0 1-4.8-2.7.8.8 0 1 1 1.38-.8 4 4 0 0 0 6.84 0 .8.8 0 1 1 1.38.8A5.6 5.6 0 0 1 12 17.3Z"/>
</svg>`

const GLOBE_ICON = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true">
  <circle cx="12" cy="12" r="9"/>
  <ellipse cx="12" cy="12" rx="4" ry="9"/>
  <path d="M3.5 9h17M3.5 15h17"/>
</svg>`

const CHEVRON_ICON = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
  <path d="m9 6 6 6-6 6"/>
</svg>`

export function EditMenu({ anchorLeft }: EditMenuProps) {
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

    card.element.classList.add('edit-menu-card')
    card.element.innerHTML = ''

    const makeRow = (
      label: string,
      opts?: {
        icon?: string
        shortcut?: string
        rightIcon?: string
        chevron?: boolean
        disabled?: boolean
      },
    ) => {
      const btn = document.createElement('button')
      btn.type = 'button'
      btn.className = 'edit-menu-row'
      if (opts?.disabled) btn.disabled = true

      const left = document.createElement('span')
      left.className = 'edit-menu-left'
      if (opts?.icon) {
        const ic = document.createElement('span')
        ic.className = 'edit-menu-icon'
        ic.innerHTML = opts.icon
        left.appendChild(ic)
      }
      const text = document.createElement('span')
      text.textContent = label
      left.appendChild(text)
      btn.appendChild(left)

      if (opts?.shortcut) {
        const sc = document.createElement('span')
        sc.className = 'edit-menu-shortcut'
        sc.textContent = opts.shortcut
        btn.appendChild(sc)
      } else if (opts?.chevron) {
        const ch = document.createElement('span')
        ch.className = 'edit-menu-right-icon is-bright'
        ch.innerHTML = CHEVRON_ICON
        btn.appendChild(ch)
      } else if (opts?.rightIcon) {
        const ri = document.createElement('span')
        ri.className = 'edit-menu-right-icon'
        ri.innerHTML = opts.rightIcon
        btn.appendChild(ri)
      }

      if (!opts?.disabled) {
        btn.addEventListener('click', () => card.pulse())
      }
      return btn
    }

    const makeDivider = () => {
      const div = document.createElement('div')
      div.className = 'edit-menu-divider'
      return div
    }

    card.element.append(
      makeRow('Undo', { shortcut: '⌘ Z', disabled: true }),
      makeRow('Redo', { shortcut: '⇧ ⌘ Z', disabled: true }),
      makeDivider(),
      makeRow('Cut', { shortcut: '⌘ X', disabled: true }),
      makeRow('Copy', { shortcut: '⌘ C', disabled: true }),
      makeRow('Paste', { shortcut: '⌘ V', disabled: true }),
      makeRow('Select All', { shortcut: '⌘ A' }),
      makeDivider(),
      makeRow('Show Clipboard'),
      makeDivider(),
      makeRow('Search', { icon: SEARCH_ICON, shortcut: '⌘ F' }),
      makeDivider(),
      makeRow('Writing Tools', { chevron: true }),
      makeDivider(),
      makeRow('AutoFill', { icon: AUTOFILL_ICON, chevron: true }),
      makeRow('Start Dictation', { icon: MIC_ICON, rightIcon: MIC_ICON, disabled: true }),
      makeRow('Emoji & Symbols', { icon: EMOJI_ICON, rightIcon: GLOBE_ICON }),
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
