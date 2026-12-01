import { useEffect } from 'react'
import { createGlassCard, setGlassCardBackground } from '../glass-card.js'
import { getDesktopCanvas } from '../../../desktop-canvas'
import './WifiMenu.css'

const CARD_W = 280
const CARD_H = 224
const TOP_OFFSET = 38

function getCardPosition(anchorLeft: number) {
  const left = Math.min(Math.max(12, anchorLeft), window.innerWidth - CARD_W - 12)
  return {
    x: left + CARD_W * 0.5,
    y: TOP_OFFSET + CARD_H * 0.5,
  }
}

interface WifiMenuProps {
  anchorLeft: number
}

export function WifiMenu({ anchorLeft }: WifiMenuProps) {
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

    card.element.classList.add('wifi-menu-card')
    card.element.innerHTML = ''

    let wifiOn = true

    const header = document.createElement('div')
    header.className = 'wifi-menu-header'
    const title = document.createElement('span')
    title.className = 'wifi-menu-title'
    title.textContent = 'Wi-Fi'

    const toggleBtn = document.createElement('button')
    toggleBtn.type = 'button'
    toggleBtn.className = 'wifi-toggle-switch is-on'
    toggleBtn.setAttribute('aria-label', 'Toggle Wi-Fi')
    const knob = document.createElement('span')
    knob.className = 'wifi-toggle-knob'
    toggleBtn.appendChild(knob)
    header.append(title, toggleBtn)

    const securityRow = document.createElement('div')
    securityRow.className = 'wifi-menu-security-row'
    const securityText = document.createElement('span')
    securityText.textContent = 'Weak Security...'
    const warnIcon = document.createElement('span')
    warnIcon.className = 'wifi-muted-icon'
    warnIcon.innerHTML = `<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M12 3.2 21.6 20H2.4L12 3.2Zm-.9 6.3v5h1.8v-5h-1.8Zm0 6.5v1.8h1.8V16h-1.8Z" />
    </svg>`
    securityRow.append(securityText, warnIcon)

    const div1 = document.createElement('div')
    div1.className = 'wifi-menu-divider'

    const knownLabel = document.createElement('div')
    knownLabel.className = 'wifi-menu-section-label'
    knownLabel.textContent = 'Known Network'

    const networkBtn = document.createElement('button')
    networkBtn.type = 'button'
    networkBtn.className = 'wifi-menu-row-btn'

    const netLeft = document.createElement('span')
    netLeft.className = 'wifi-network-left'

    const badge = document.createElement('span')
    badge.className = 'wifi-network-badge'
    badge.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" aria-hidden="true">
      <path d="M2.5 8.8a13.5 13.5 0 0 1 19 0"/>
      <path d="M5.8 12.2a8.8 8.8 0 0 1 12.4 0"/>
      <path d="M9.2 15.6a4 4 0 0 1 5.6 0"/>
      <circle cx="12" cy="18.8" r="1.2" fill="currentColor" stroke="none"/>
    </svg>`

    const netName = document.createElement('span')
    netName.textContent = 'Bharat_Fiber'
    netLeft.append(badge, netName)

    const lockIcon = document.createElement('span')
    lockIcon.className = 'wifi-muted-icon'
    lockIcon.innerHTML = `<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M7 10V8a5 5 0 0 1 10 0v2h1.5A1.5 1.5 0 0 1 20 11.5v8A1.5 1.5 0 0 1 18.5 21h-13A1.5 1.5 0 0 1 4 19.5v-8A1.5 1.5 0 0 1 5.5 10H7Zm2 0h6V8a3 3 0 0 0-6 0v2Z" />
    </svg>`

    networkBtn.append(netLeft, lockIcon)
    networkBtn.addEventListener('click', () => {
      card.pulse()
    })

    toggleBtn.addEventListener('click', () => {
      wifiOn = !wifiOn
      toggleBtn.classList.toggle('is-on', wifiOn)
      badge.classList.toggle('is-off', !wifiOn)
      card.pulse()
    })

    const div2 = document.createElement('div')
    div2.className = 'wifi-menu-divider'

    const otherBtn = document.createElement('button')
    otherBtn.type = 'button'
    otherBtn.className = 'wifi-menu-row-btn'
    const otherText = document.createElement('span')
    otherText.className = 'wifi-other-label'
    otherText.textContent = 'Other Networks'
    const chevronIcon = document.createElement('span')
    chevronIcon.className = 'wifi-muted-icon'
    chevronIcon.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="m9 6 6 6-6 6" />
    </svg>`
    otherBtn.append(otherText, chevronIcon)
    otherBtn.addEventListener('click', () => {
      card.pulse()
    })

    const div3 = document.createElement('div')
    div3.className = 'wifi-menu-divider'

    const settingsBtn = document.createElement('button')
    settingsBtn.type = 'button'
    settingsBtn.className = 'wifi-menu-row-btn wifi-menu-settings'
    settingsBtn.textContent = 'Wi-Fi Settings...'
    settingsBtn.addEventListener('click', () => {
      card.pulse()
    })

    card.element.append(
      header,
      securityRow,
      div1,
      knownLabel,
      networkBtn,
      div2,
      otherBtn,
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
