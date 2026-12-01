import { useEffect } from 'react'
import { createGlassCard, setGlassCardBackground } from '../glass-card.js'
import { getDesktopCanvas } from '../../../desktop-canvas'
import './BatteryMenu.css'

const CARD_W = 280
const CARD_H = 204
const TOP_OFFSET = 38

function getCardPosition(anchorLeft: number) {
  const left = Math.min(Math.max(12, anchorLeft), window.innerWidth - CARD_W - 12)
  return {
    x: left + CARD_W * 0.5,
    y: TOP_OFFSET + CARD_H * 0.5,
  }
}

interface BatteryMenuProps {
  anchorLeft: number
}

export function BatteryMenu({ anchorLeft }: BatteryMenuProps) {
  useEffect(() => {
    const canvas = getDesktopCanvas()
    if (canvas) setGlassCardBackground(canvas)

    const pos = getCardPosition(anchorLeft)
    const card = createGlassCard({
      width: CARD_W,
      height: CARD_H,
      radius: 20,
      x: pos.x,
      y: pos.y,
      initialAnim: 0,
      draggable: false,
    })

    card.element.classList.add('battery-menu-card')
    card.element.innerHTML = ''

    let lowPower = false

    const header = document.createElement('div')
    header.className = 'battery-menu-header'
    const title = document.createElement('span')
    title.className = 'battery-menu-title'
    title.textContent = 'Battery'
    const percent = document.createElement('span')
    percent.className = 'battery-menu-percent'
    percent.textContent = '49%'
    header.append(title, percent)

    const source = document.createElement('div')
    source.className = 'battery-menu-sub'
    source.textContent = 'Power Source: Battery'

    const div1 = document.createElement('div')
    div1.className = 'battery-menu-divider'

    const energyLabel = document.createElement('div')
    energyLabel.className = 'battery-menu-section-label'
    energyLabel.textContent = 'Energy Mode'

    const lowPowerBtn = document.createElement('button')
    lowPowerBtn.type = 'button'
    lowPowerBtn.className = 'battery-menu-row-btn'

    const badge = document.createElement('span')
    badge.className = 'battery-lowpower-badge'
    badge.innerHTML = `<svg viewBox="0 0 24 14" fill="none" aria-hidden="true">
      <rect x="1" y="1.5" width="19" height="11" rx="2.5" stroke="currentColor" stroke-width="1.5" />
      <rect x="3" y="3.5" width="7" height="7" rx="1.2" fill="currentColor" />
      <path d="M21.5 5v4a1.4 1.4 0 0 0 0-4z" fill="currentColor" />
    </svg>`

    const lowPowerText = document.createElement('span')
    lowPowerText.textContent = 'Low Power'
    lowPowerBtn.append(badge, lowPowerText)

    lowPowerBtn.addEventListener('click', () => {
      lowPower = !lowPower
      badge.classList.toggle('is-active', lowPower)
      card.pulse()
    })

    const div2 = document.createElement('div')
    div2.className = 'battery-menu-divider'

    const significantEnergy = document.createElement('div')
    significantEnergy.className = 'battery-menu-sub'
    significantEnergy.textContent = 'No Apps Using Significant Energy'

    const div3 = document.createElement('div')
    div3.className = 'battery-menu-divider'

    const settingsBtn = document.createElement('button')
    settingsBtn.type = 'button'
    settingsBtn.className = 'battery-menu-row-btn battery-menu-settings'
    settingsBtn.textContent = 'Battery Settings...'
    settingsBtn.addEventListener('click', () => {
      card.pulse()
    })

    card.element.append(
      header,
      source,
      div1,
      energyLabel,
      lowPowerBtn,
      div2,
      significantEnergy,
      div3,
      settingsBtn,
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
