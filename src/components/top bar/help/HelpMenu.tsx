import { useEffect } from 'react'
import { createGlassCard, setGlassCardBackground } from '../glass-card.js'
import { getDesktopCanvas } from '../../../desktop-canvas'
import './HelpMenu.css'

const CARD_W = 280
const CARD_H = 112
const TOP_OFFSET = 38

function getCardPosition(anchorLeft: number) {
  const left = Math.min(Math.max(12, anchorLeft), window.innerWidth - CARD_W - 12)
  return {
    x: left + CARD_W * 0.5,
    y: TOP_OFFSET + CARD_H * 0.5,
  }
}

interface HelpMenuProps {
  anchorLeft: number
}

const SEARCH_ICON = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true">
  <circle cx="11" cy="11" r="7"/>
  <path d="m20 20-3.5-3.5"/>
</svg>`

const GUIDE_ICON = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
  <path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H19v16.5H6.5A2.5 2.5 0 0 1 4 17V5.5Z"/>
  <path d="M8 7h7M8 11h7M8 15h4"/>
</svg>`

const TIPS_ICON = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
  <path d="M9 18h6M10 21h4"/>
  <path d="M12 3a6 6 0 0 0-3.8 10.6c.6.5 1 1.2 1.1 2h5.4c.1-.8.5-1.5 1.1-2A6 6 0 0 0 12 3Z"/>
</svg>`

export function HelpMenu({ anchorLeft }: HelpMenuProps) {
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

    card.element.classList.add('help-menu-card')
    card.element.innerHTML = ''

    const searchWrap = document.createElement('div')
    searchWrap.className = 'help-search-wrap'
    const searchIcon = document.createElement('span')
    searchIcon.className = 'help-search-icon'
    searchIcon.innerHTML = SEARCH_ICON
    const input = document.createElement('input')
    input.type = 'text'
    input.className = 'help-search-input'
    input.placeholder = 'Search'
    input.setAttribute('aria-label', 'Search Help')
    searchWrap.append(searchIcon, input)

    const makeRow = (label: string, icon: string) => {
      const btn = document.createElement('button')
      btn.type = 'button'
      btn.className = 'help-menu-row'
      const ic = document.createElement('span')
      ic.className = 'help-menu-icon'
      ic.innerHTML = icon
      const text = document.createElement('span')
      text.textContent = label
      btn.append(ic, text)
      btn.addEventListener('click', () => card.pulse())
      return btn
    }

    const guideBtn = makeRow('Mac User Guide', GUIDE_ICON)
    const tipsBtn = makeRow('Tips for Your Mac', TIPS_ICON)

    input.addEventListener('input', () => {
      const q = input.value.trim().toLowerCase()
      guideBtn.style.display = !q || 'mac user guide'.includes(q) ? 'flex' : 'none'
      tipsBtn.style.display = !q || 'tips for your mac'.includes(q) ? 'flex' : 'none'
    })

    card.element.append(searchWrap, guideBtn, tipsBtn)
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
