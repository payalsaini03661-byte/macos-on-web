import { useEffect } from 'react'
import { createGlassCard, setGlassCardBackground } from '../glass-card.js'
import { getDesktopCanvas } from '../../../desktop-canvas'
import './GoMenu.css'

const CARD_W = 248
const CARD_H = 556
const TOP_OFFSET = 38

function getCardPosition(anchorLeft: number) {
  const left = Math.min(Math.max(12, anchorLeft), window.innerWidth - CARD_W - 12)
  return {
    x: left + CARD_W * 0.5,
    y: TOP_OFFSET + CARD_H * 0.5,
  }
}

interface GoMenuProps {
  anchorLeft: number
}

const RECENTS_ICON = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true">
  <circle cx="12" cy="12" r="8.5"/>
  <path d="M12 7.5V12l3 2"/>
</svg>`

const DOC_ICON = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true">
  <path d="M6 3.5h8l4 4V20.5H6z"/>
  <path d="M14 3.5v4h4"/>
</svg>`

const DESKTOP_ICON = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
  <rect x="3.5" y="4.5" width="17" height="15" rx="2"/>
  <path d="M3.5 9h17"/>
</svg>`

const DOWNLOADS_ICON = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
  <circle cx="12" cy="12" r="8.5"/>
  <path d="M12 8v7M9 12.5 12 15.5l3-3"/>
</svg>`

const HOME_ICON = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
  <path d="M3 11.5 12 4l9 7.5"/>
  <path d="M5.5 10v9.5h13V10"/>
  <path d="M10 19.5v-5h4v5"/>
</svg>`

const COMPUTER_ICON = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
  <rect x="4" y="5" width="16" height="11" rx="1.8"/>
  <path d="M2.5 18.5h19"/>
</svg>`

const AIRDROP_ICON = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true">
  <path d="M6.34 17.66 A 8 8 0 1 1 17.66 17.66"/>
  <path d="M8.8 15.2 A 4.5 4.5 0 1 1 15.2 15.2"/>
  <circle cx="12" cy="12" r="1.2" fill="currentColor" stroke="none"/>
</svg>`

const NETWORK_ICON = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true">
  <circle cx="12" cy="12" r="8.5"/>
  <ellipse cx="12" cy="12" rx="3.8" ry="8.5"/>
  <path d="M4 9.2h16M4 14.8h16"/>
</svg>`

const ICLOUD_ICON = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
  <path d="M7 18h10.5a3.5 3.5 0 0 0 .4-6.98A5 5 0 0 0 8.2 9.4 3.8 3.8 0 0 0 7 18Z"/>
</svg>`

const SHARED_ICON = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
  <circle cx="9" cy="8.5" r="3"/>
  <path d="M3.5 19c0-2.8 2.5-4.8 5.5-4.8s5.5 2 5.5 4.8"/>
  <circle cx="16.8" cy="9.5" r="2.4"/>
  <path d="M16 14.5c2.4.3 4.5 1.8 4.5 4.5"/>
</svg>`

const APPS_ICON = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
  <path d="M12 4.5 6.5 18.5M12 4.5l5.5 14M8.2 14h7.6"/>
</svg>`

const UTILITIES_ICON = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
  <path d="M14.7 6.3a4 4 0 0 0-5.4 5.4L4 17l3 3 5.3-5.3a4 4 0 0 0 5.4-5.4l-2.3 2.3-2-2 2.3-2.3Z"/>
  <path d="m14.5 14.5 4.5 4.5M5 5l4.5 4.5"/>
</svg>`

const CHEVRON_ICON = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
  <path d="m9 6 6 6-6 6"/>
</svg>`

export function GoMenu({ anchorLeft }: GoMenuProps) {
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

    card.element.classList.add('go-menu-card')
    card.element.innerHTML = ''

    const makeRow = (
      label: string,
      opts?: {
        icon?: string
        indent?: boolean
        shortcut?: string
        chevron?: boolean
        disabled?: boolean
      },
    ) => {
      const btn = document.createElement('button')
      btn.type = 'button'
      btn.className = 'go-menu-row'
      if (opts?.disabled) btn.disabled = true

      const left = document.createElement('span')
      left.className = 'go-menu-left'
      if (opts?.icon) {
        const ic = document.createElement('span')
        ic.className = 'go-menu-icon'
        ic.innerHTML = opts.icon
        left.appendChild(ic)
      } else if (opts?.indent) {
        const sp = document.createElement('span')
        sp.className = 'go-menu-indent'
        left.appendChild(sp)
      }
      const text = document.createElement('span')
      text.textContent = label
      left.appendChild(text)
      btn.appendChild(left)

      if (opts?.shortcut) {
        const sc = document.createElement('span')
        sc.className = 'go-menu-shortcut'
        sc.textContent = opts.shortcut
        btn.appendChild(sc)
      } else if (opts?.chevron) {
        const ch = document.createElement('span')
        ch.className = 'go-menu-chevron'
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
      div.className = 'go-menu-divider'
      return div
    }

    card.element.append(
      makeRow('Back', { shortcut: '⌘ [', disabled: true }),
      makeRow('Forward', { shortcut: '⌘ ]', disabled: true }),
      makeRow('Select Startup Disk', { shortcut: '⇧ ⌘ ⏏' }),
      makeDivider(),
      makeRow('Recents', { icon: RECENTS_ICON, shortcut: '⇧ ⌘ F' }),
      makeRow('Documents', { icon: DOC_ICON, shortcut: '⇧ ⌘ O' }),
      makeRow('Desktop', { icon: DESKTOP_ICON, shortcut: '⇧ ⌘ D' }),
      makeRow('Downloads', { icon: DOWNLOADS_ICON, shortcut: '⌥ ⌘ L' }),
      makeRow('Home', { icon: HOME_ICON, shortcut: '⇧ ⌘ H' }),
      makeRow('Computer', { icon: COMPUTER_ICON, shortcut: '⇧ ⌘ C' }),
      makeRow('AirDrop', { icon: AIRDROP_ICON, shortcut: '⇧ ⌘ R' }),
      makeRow('Network', { icon: NETWORK_ICON, shortcut: '⇧ ⌘ K' }),
      makeRow('iCloud Drive', { icon: ICLOUD_ICON, shortcut: '⇧ ⌘ I' }),
      makeRow('Shared', { icon: SHARED_ICON, shortcut: '⇧ ⌘ S' }),
      makeRow('Applications', { icon: APPS_ICON, shortcut: '⇧ ⌘ A' }),
      makeRow('Utilities', { icon: UTILITIES_ICON, shortcut: '⇧ ⌘ U' }),
      makeRow('Google Drive', { indent: true }),
      makeDivider(),
      makeRow('Recent Folders', { chevron: true }),
      makeDivider(),
      makeRow('Go to Folder...', { shortcut: '⇧ ⌘ G' }),
      makeRow('Connect to Server...', { shortcut: '⌘ K' }),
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
