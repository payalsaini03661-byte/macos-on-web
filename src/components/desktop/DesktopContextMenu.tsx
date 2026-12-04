import { useEffect } from 'react'
import { createGlassCard, setGlassCardBackground } from '../top bar/glass-card.js'
import { getDesktopCanvas } from '../../desktop-canvas'
import './DesktopContextMenu.css'

const CARD_W = 216
const CARD_H = 296

function getMenuPosition(x: number, y: number) {
  const left = Math.min(Math.max(12, x), window.innerWidth - CARD_W - 12)
  const top = Math.min(Math.max(38, y), window.innerHeight - CARD_H - 16)
  return {
    x: left + CARD_W * 0.5,
    y: top + CARD_H * 0.5,
  }
}

const CHEVRON_ICON = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
  <path d="m9 6 6 6-6 6"/>
</svg>`

interface DesktopContextMenuProps {
  position: { x: number; y: number }
  onClose: () => void
  onChangeWallpaper?: () => void
}

export function DesktopContextMenu({
  position,
  onClose,
  onChangeWallpaper,
}: DesktopContextMenuProps) {
  useEffect(() => {
    const canvas = getDesktopCanvas()
    if (canvas) setGlassCardBackground(canvas)

    const pos = getMenuPosition(position.x, position.y)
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

    card.element.classList.add('desktop-context-card')
    card.element.innerHTML = ''

    const makeRow = (
      label: string,
      opts?: { chevron?: boolean; disabled?: boolean; onClick?: () => void },
    ) => {
      const btn = document.createElement('button')
      btn.type = 'button'
      btn.className = `desktop-context-row${opts?.disabled ? ' is-disabled' : ''}`

      const textEl = document.createElement('span')
      textEl.textContent = label
      btn.appendChild(textEl)

      if (opts?.chevron) {
        const chev = document.createElement('span')
        chev.className = 'desktop-context-chevron'
        chev.innerHTML = CHEVRON_ICON
        btn.appendChild(chev)
      }

      btn.addEventListener('click', () => {
        opts?.onClick?.()
        onClose()
      })

      return btn
    }

    const makeDivider = () => {
      const div = document.createElement('div')
      div.className = 'desktop-context-divider'
      return div
    }

    card.element.append(
      makeRow('New Folder'),
      makeRow('Paste Item', { disabled: true }),
      makeDivider(),
      makeRow('Get Info'),
      makeRow('Change Wallpaper...', { onClick: onChangeWallpaper }),
      makeRow('Edit Widgets...'),
      makeDivider(),
      makeRow('Use Stacks'),
      makeRow('Sort By', { chevron: true }),
      makeRow('Clean Up'),
      makeRow('Clean Up By', { chevron: true }),
      makeRow('Show View Options'),
    )

    card.play()

    const handlePointerDown = (e: PointerEvent) => {
      const target = e.target as Element | null
      if (target?.closest('.desktop-context-card')) return
      onClose()
    }

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }

    const handleResize = () => {
      const next = getMenuPosition(position.x, position.y)
      card.setPosition(next.x, next.y)
    }

    window.addEventListener('pointerdown', handlePointerDown)
    window.addEventListener('keydown', handleKeyDown)
    window.addEventListener('resize', handleResize)

    return () => {
      window.removeEventListener('pointerdown', handlePointerDown)
      window.removeEventListener('keydown', handleKeyDown)
      window.removeEventListener('resize', handleResize)
      card.destroy()
    }
  }, [position.x, position.y, onClose, onChangeWallpaper])

  return null
}
