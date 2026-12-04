import { useEffect } from 'react'
import { createGlassCard, setGlassCardBackground } from '../glass-card.js'
import { getDesktopCanvas } from '../../../desktop-canvas'
import './FileMenu.css'

const CARD_W = 266
const CARD_H = 606
const TOP_OFFSET = 38

function getCardPosition(anchorLeft: number) {
  const left = Math.min(Math.max(12, anchorLeft), window.innerWidth - CARD_W - 12)
  return {
    x: left + CARD_W * 0.5,
    y: TOP_OFFSET + CARD_H * 0.5,
  }
}

interface FileMenuProps {
  anchorLeft: number
}

const SHARE_ICON = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
  <path d="M4 12v7a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-7"/>
  <path d="M16 6l-4-4-4 4"/>
  <path d="M12 2v13"/>
</svg>`

const PEOPLE_ICON = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
  <circle cx="9" cy="8" r="3.2"/>
  <path d="M3 19c0-3 2.7-5 6-5s6 2 6 5"/>
  <circle cx="17" cy="9" r="2.5"/>
  <path d="M16 14.2c2.6.3 4.8 1.9 4.8 4.8"/>
</svg>`

const TRASH_ICON = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
  <path d="M3 6h18"/>
  <path d="M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2"/>
  <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/>
  <path d="M10 11v6M14 11v6"/>
</svg>`

const EJECT_ICON = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
  <path d="M5 14h14l-7-9-7 9z"/>
  <path d="M5 18h14"/>
</svg>`

const TAG_ICON = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
  <path d="M12 2H4v8l9.3 9.3a2 2 0 0 0 2.8 0l5.2-5.2a2 2 0 0 0 0-2.8L12 2z"/>
  <circle cx="7.5" cy="7.5" r="1" fill="currentColor"/>
</svg>`

const PRINT_ICON = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
  <path d="M6 9V3h12v6"/>
  <rect x="4" y="9" width="16" height="8" rx="2"/>
  <path d="M6 14h12v7H6z"/>
</svg>`

const CHEVRON_ICON = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
  <path d="m9 6 6 6-6 6"/>
</svg>`

const TAG_COLORS = [
  '#e05d56',
  '#c98c4d',
  '#d9b84a',
  '#59a959',
  '#4180c9',
  '#a855c9',
  '#8e8e93',
]

export function FileMenu({ anchorLeft }: FileMenuProps) {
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

    card.element.classList.add('file-menu-card')
    card.element.innerHTML = ''

    const makeRow = (
      label: string,
      opts?: { icon?: string; shortcut?: string; chevron?: boolean; disabled?: boolean },
    ) => {
      const btn = document.createElement('button')
      btn.type = 'button'
      btn.className = 'file-menu-row'
      if (opts?.disabled) btn.disabled = true

      const left = document.createElement('span')
      left.className = 'file-menu-left'
      if (opts?.icon) {
        const ic = document.createElement('span')
        ic.className = 'file-menu-icon'
        ic.innerHTML = opts.icon
        left.appendChild(ic)
      }
      const text = document.createElement('span')
      text.textContent = label
      left.appendChild(text)
      btn.appendChild(left)

      if (opts?.shortcut) {
        const sc = document.createElement('span')
        sc.className = 'file-menu-shortcut'
        sc.textContent = opts.shortcut
        btn.appendChild(sc)
      } else if (opts?.chevron) {
        const ch = document.createElement('span')
        ch.className = 'file-menu-chevron'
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
      div.className = 'file-menu-divider'
      return div
    }

    const tagsRow = document.createElement('div')
    tagsRow.className = 'file-menu-tags'
    TAG_COLORS.forEach((color) => {
      const dot = document.createElement('button')
      dot.type = 'button'
      dot.className = 'file-tag-dot'
      dot.style.background = color
      dot.setAttribute('aria-label', `Tag ${color}`)
      dot.addEventListener('click', () => card.pulse())
      tagsRow.appendChild(dot)
    })

    card.element.append(
      makeRow('New Finder Window', { shortcut: '⌘ N' }),
      makeRow('New Folder', { shortcut: '⇧ ⌘ N' }),
      makeRow('New Folder with Selection', { shortcut: '⌃ ⌘ N', disabled: true }),
      makeRow('New Smart Folder'),
      makeRow('New Tab', { shortcut: '⌘ T' }),
      makeRow('Open', { shortcut: '⌘ O', disabled: true }),
      makeRow('Open With', { chevron: true, disabled: true }),
      makeRow('Close Window', { shortcut: '⌘ W', disabled: true }),
      makeDivider(),
      makeRow('Get Info', { shortcut: '⌘ I' }),
      makeRow('Rename', { disabled: true }),
      makeRow('Compress', { disabled: true }),
      makeRow('Duplicate', { shortcut: '⌘ D', disabled: true }),
      makeRow('Make Alias', { shortcut: '⌃ ⌘ A', disabled: true }),
      makeRow('Quick Look', { shortcut: '⌘ Y', disabled: true }),
      makeDivider(),
      makeRow('Share...', { icon: SHARE_ICON, disabled: true }),
      makeRow('Manage Shared File...', { icon: PEOPLE_ICON, disabled: true }),
      makeDivider(),
      makeRow('Show Original', { shortcut: '⌘ R', disabled: true }),
      makeRow('Add to Dock', { shortcut: '⌃ ⇧ ⌘ T', disabled: true }),
      makeDivider(),
      makeRow('Move to Trash', { icon: TRASH_ICON, shortcut: '⌘ ⌫', disabled: true }),
      makeRow('Eject', { icon: EJECT_ICON, shortcut: '⌘ E', disabled: true }),
      makeDivider(),
      tagsRow,
      makeRow('Tags...', { icon: TAG_ICON, disabled: true }),
      makeDivider(),
      makeRow('Print', { icon: PRINT_ICON, shortcut: '⌘ P', disabled: true }),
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
