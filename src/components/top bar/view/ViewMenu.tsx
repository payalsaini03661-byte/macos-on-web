import { useEffect } from 'react'
import { createGlassCard, setGlassCardBackground } from '../glass-card.js'
import { getDesktopCanvas } from '../../../desktop-canvas'
import './ViewMenu.css'

const CARD_W = 244
const CARD_H = 556
const TOP_OFFSET = 38

function getCardPosition(anchorLeft: number) {
  const left = Math.min(Math.max(12, anchorLeft), window.innerWidth - CARD_W - 12)
  return {
    x: left + CARD_W * 0.5,
    y: TOP_OFFSET + CARD_H * 0.5,
  }
}

interface ViewMenuProps {
  anchorLeft: number
}

const ICONS_GRID = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
  <rect x="4" y="4" width="6.5" height="6.5" rx="1.2"/>
  <rect x="13.5" y="4" width="6.5" height="6.5" rx="1.2"/>
  <rect x="4" y="13.5" width="6.5" height="6.5" rx="1.2"/>
  <rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.2"/>
</svg>`

const LIST_ICON = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true">
  <path d="M4 6h2M9 6h11M4 12h2M9 12h11M4 18h2M9 18h11"/>
</svg>`

const COLUMNS_ICON = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
  <rect x="3.5" y="4.5" width="17" height="15" rx="2"/>
  <path d="M9.5 4.5v15M14.5 4.5v15"/>
</svg>`

const GALLERY_ICON = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
  <rect x="4" y="4" width="16" height="11" rx="2"/>
  <path d="M4 19h2.5M9.5 19h5M17.5 19H20"/>
</svg>`

const CHEVRON_ICON = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
  <path d="m9 6 6 6-6 6"/>
</svg>`

export function ViewMenu({ anchorLeft }: ViewMenuProps) {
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

    card.element.classList.add('view-menu-card')
    card.element.innerHTML = ''

    const makeRow = (
      label: string,
      opts?: { icon?: string; shortcut?: string; chevron?: boolean; disabled?: boolean },
    ) => {
      const btn = document.createElement('button')
      btn.type = 'button'
      btn.className = 'view-menu-row'
      if (opts?.disabled) btn.disabled = true

      const left = document.createElement('span')
      left.className = 'view-menu-left'
      if (opts?.icon) {
        const ic = document.createElement('span')
        ic.className = 'view-menu-icon'
        ic.innerHTML = opts.icon
        left.appendChild(ic)
      }
      const text = document.createElement('span')
      text.textContent = label
      left.appendChild(text)
      btn.appendChild(left)

      if (opts?.shortcut) {
        const sc = document.createElement('span')
        sc.className = 'view-menu-shortcut'
        sc.textContent = opts.shortcut
        btn.appendChild(sc)
      } else if (opts?.chevron) {
        const ch = document.createElement('span')
        ch.className = 'view-menu-chevron'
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
      div.className = 'view-menu-divider'
      return div
    }

    card.element.append(
      makeRow('as Icons', { icon: ICONS_GRID, shortcut: '⌘ 1', disabled: true }),
      makeRow('as List', { icon: LIST_ICON, shortcut: '⌘ 2', disabled: true }),
      makeRow('as Columns', { icon: COLUMNS_ICON, shortcut: '⌘ 3', disabled: true }),
      makeRow('as Gallery', { icon: GALLERY_ICON, shortcut: '⌘ 4', disabled: true }),
      makeDivider(),
      makeRow('Use Stacks', { shortcut: '⌃ ⌘ 0' }),
      makeRow('Sort By', { chevron: true }),
      makeRow('Clean Up'),
      makeRow('Clean Up By', { chevron: true }),
      makeDivider(),
      makeRow('Hide Tab Bar', { shortcut: '⇧ ⌘ T', disabled: true }),
      makeRow('Show All Tabs', { shortcut: '⇧ ⌘ \\', disabled: true }),
      makeDivider(),
      makeRow('Hide Sidebar', { shortcut: '⌃ ⌘ S', disabled: true }),
      makeRow('Hide Preview', { shortcut: '⇧ ⌘ P', disabled: true }),
      makeDivider(),
      makeRow('Hide Toolbar', { shortcut: '⌥ ⌘ T', disabled: true }),
      makeRow('Hide Path Bar', { shortcut: '⌥ ⌘ P', disabled: true }),
      makeRow('Hide Status Bar', { shortcut: '⌘ /', disabled: true }),
      makeDivider(),
      makeRow('Customize Toolbar...', { disabled: true }),
      makeDivider(),
      makeRow('Show View Options', { shortcut: '⌘ J' }),
      makeRow('Show Preview Options', { disabled: true }),
      makeDivider(),
      makeRow('Enter Full Screen', { shortcut: '🌐 F', disabled: true }),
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
