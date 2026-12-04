import { useEffect, useRef } from 'react'
import { createPill, setPillBackground, type PillInstance } from './pill.js'
import {
  createCircleButton,
  setCircleButtonBackground,
  type CircleButtonInstance,
} from './circle-button.js'
import { getDesktopCanvas, refreshDesktopBackdrop } from '../../../desktop-canvas'
import './ControlCenter.css'

const CIRCLE = 66.53
const PILL_W = 145.2
const GAP = 12.14
const GRID_W = PILL_W * 2 + GAP
const RIGHT_PAD = 14
const TOP_PAD = 42

const ICONS = {
  wifi: `<svg class="cc-icon-wifi" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
    <path class="wifi-3" d="M2.5 8.8a13.5 13.5 0 0 1 19 0"/>
    <path class="wifi-2" d="M5.8 12.2a8.8 8.8 0 0 1 12.4 0"/>
    <path class="wifi-1" d="M9.2 15.6a4 4 0 0 1 5.6 0"/>
    <circle class="wifi-dot" cx="12" cy="18.8" r="1.2" fill="currentColor" stroke="none"/>
  </svg>`,
  bluetooth: `<svg class="cc-icon-bt" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">
    <path d="M7.5 7.5 16.5 16.5 12 20.5V3.5l4.5 4-9 9"/>
  </svg>`,
  recordScreen: `<svg class="cc-icon-rec" viewBox="0 0 24 24" fill="none" stroke="#ffffff" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
    <rect x="3" y="5" width="15" height="12" rx="2.5"/>
    <path d="M3 9h15"/>
    <circle class="rec-ring" cx="17.5" cy="16.5" r="3.5" fill="rgba(255,255,255,0.28)" stroke="#ffffff" stroke-width="1.5"/>
    <circle class="rec-dot" cx="17.5" cy="16.5" r="1.3" fill="#ffffff" stroke="none"/>
  </svg>`,
  airdrop: `<svg class="airdrop-arcs" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round">
    <path class="ad-3" d="M6.34 17.66 A 8 8 0 1 1 17.66 17.66"/>
    <path class="ad-2" d="M8.29 15.71 A 5.25 5.25 0 1 1 15.71 15.71"/>
    <path class="ad-1" d="M10.23 13.77 A 2.5 2.5 0 1 1 13.77 13.77"/>
    <circle class="ad-dot" cx="12" cy="12" r="1.1" fill="currentColor" stroke="none"/>
  </svg>`,
  stageManager: `<svg class="cc-icon-stage" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
    <rect class="stage-win" x="9" y="5.5" width="11" height="13" rx="2"/>
    <rect class="stage-dot d1" x="4" y="6" width="2.2" height="2.2" rx="0.6" fill="currentColor" stroke="none"/>
    <rect class="stage-dot d2" x="4" y="10.9" width="2.2" height="2.2" rx="0.6" fill="currentColor" stroke="none"/>
    <rect class="stage-dot d3" x="4" y="15.8" width="2.2" height="2.2" rx="0.6" fill="currentColor" stroke="none"/>
  </svg>`,
  screenMirroring: `<svg class="cc-icon-mirror" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round">
    <rect class="mirror-back" x="3.5" y="5" width="12" height="9" rx="2"/>
    <rect class="mirror-front" x="8.5" y="10" width="12" height="9" rx="2" fill="rgba(255,255,255,0.12)"/>
  </svg>`,
  brightness: `<svg class="cc-icon-bright" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round">
    <circle cx="12" cy="12" r="3.6"/>
    <path d="M12 3.2v2.1M12 18.7v2.1M3.2 12h2.1M18.7 12h2.1M5.8 5.8l1.5 1.5M16.7 16.7l1.5 1.5M18.2 5.8l-1.5 1.5M7.3 16.7l-1.5 1.5"/>
  </svg>`,
  appearance: `<svg class="cc-icon-appear" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
    <circle cx="12" cy="12" r="7.5"/>
    <path d="M12 4.5a7.5 7.5 0 0 1 0 15V4.5Z" fill="currentColor" stroke="none"/>
  </svg>`,
  waveform: `<svg class="cc-icon-wave" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
    <path class="w-bar w1" d="M5 10v4"/>
    <path class="w-bar w2" d="M8.5 7v10"/>
    <path class="w-bar w3" d="M12 4.5v15"/>
    <path class="w-bar w4" d="M15.5 7v10"/>
    <path class="w-bar w5" d="M19 10v4"/>
  </svg>`,
  focus: `<svg class="cc-icon-focus" viewBox="0 0 24 24" fill="currentColor">
    <path d="M14.8 4.2a8.2 8.2 0 1 0 5 14.7 7.2 7.2 0 0 1-5-14.7Z"/>
  </svg>`,
  sunSmall: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
    <circle cx="12" cy="12" r="3.2"/>
    <path d="M12 4.2v1.6M12 18.2v1.6M4.2 12h1.6M18.2 12h1.6M6.5 6.5l1.1 1.1M16.4 16.4l1.1 1.1M17.5 6.5l-1.1 1.1M7.6 16.4l-1.1 1.1"/>
  </svg>`,
  sunLarge: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round">
    <circle cx="12" cy="12" r="4"/>
    <path d="M12 2.8v2.2M12 19v2.2M2.8 12H5M19 12h2.2M5.5 5.5l1.6 1.6M16.9 16.9l1.6 1.6M18.5 5.5l-1.6 1.6M7.1 16.9l-1.6 1.6"/>
  </svg>`,
  speakerLow: `<svg viewBox="0 0 24 24" fill="currentColor">
    <path d="M4 9.5h3.5l4.8-4a.6.6 0 0 1 1 .46v12.08a.6.6 0 0 1-1 .46l-4.8-4H4a1 1 0 0 1-1-1v-3a1 1 0 0 1 1-1Z"/>
  </svg>`,
  speakerHigh: `<svg viewBox="0 0 24 24" fill="currentColor">
    <path d="M3 9.5h3.2l4.5-3.8a.6.6 0 0 1 1 .46v11.68a.6.6 0 0 1-1 .46L6.2 14.5H3a1 1 0 0 1-1-1v-3a1 1 0 0 1 1-1Z"/>
    <path d="M15.2 8.7a5 5 0 0 1 0 6.6M17.8 6.2a8.5 8.5 0 0 1 0 11.6" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/>
  </svg>`,
  airplayAudio: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round">
    <path d="M6.8 17.2 A 7.3 7.3 0 1 1 17.2 17.2"/>
    <path d="M9 15 A 4.3 4.3 0 1 1 15 15"/>
    <circle cx="12" cy="12" r="1.2" fill="currentColor" stroke="none"/>
    <path d="M12 15.2 15 19.2H9l3-4Z" fill="currentColor" stroke="none"/>
  </svg>`,
}

function getLayout() {
  const gridLeft = Math.max(12, window.innerWidth - RIGHT_PAD - GRID_W)
  const step = CIRCLE + GAP
  return {
    col1X: gridLeft + CIRCLE * 0.5,
    col2X: gridLeft + step + CIRCLE * 0.5,
    leftHalfX: gridLeft + PILL_W * 0.5,
    rightHalfX: gridLeft + PILL_W + GAP + PILL_W * 0.5,
    col3X: gridLeft + PILL_W + GAP + CIRCLE * 0.5,
    col4X: gridLeft + PILL_W + GAP + step + CIRCLE * 0.5,
    fullX: gridLeft + GRID_W * 0.5,
    row1Y: TOP_PAD + CIRCLE * 0.5,
    row1to2Y: TOP_PAD + PILL_W * 0.5,
    row2Y: TOP_PAD + step + CIRCLE * 0.5,
    row3Y: TOP_PAD + step * 2 + CIRCLE * 0.5,
    row4Y: TOP_PAD + step * 3 + CIRCLE * 0.5,
    row5Y: TOP_PAD + step * 4 + CIRCLE * 0.5,
    row6Y: TOP_PAD + step * 5 + CIRCLE * 0.5,
    editY: TOP_PAD + step * 6 + 22,
  }
}

function triggerToggleClass(el: HTMLElement) {
  el.classList.remove('is-toggled')
  void el.offsetWidth
  el.classList.add('is-toggled')
}

function animatePillField(
  pill: PillInstance,
  selector: string,
  updateObj: { title?: string; status?: string },
) {
  const el = pill.element.querySelector(selector)
  if (!el) {
    pill.update(updateObj)
    return
  }
  el.classList.remove('is-entering')
  el.classList.add('is-swapping')
  window.setTimeout(() => {
    pill.update(updateObj)
    el.classList.remove('is-swapping')
    el.classList.add('is-entering')
  }, 130)
}

function makeCircle(icon: string, x: number, y: number, active = false): CircleButtonInstance {
  let isActive = active
  const btn = createCircleButton({
    size: CIRCLE,
    icon,
    x,
    y,
    initialAnim: 0,
    visible: false,
    draggable: false,
    onClick: () => {
      isActive = !isActive
      btn.element.classList.toggle('is-active', isActive)
      triggerToggleClass(btn.element)
    },
  })
  btn.element.classList.add('cc-circle')
  if (isActive) btn.element.classList.add('is-active')
  return btn
}

function buildSlider(
  pill: PillInstance,
  labelText: string,
  leftIcon: string,
  rightIcon: string,
  initialPct: number,
  showOutputBtn = false,
) {
  pill.element.classList.add('cc-slider-pill')
  pill.element.innerHTML = ''

  const label = document.createElement('div')
  label.className = 'cc-slider-label'
  label.textContent = labelText

  const row = document.createElement('div')
  row.className = 'cc-slider-row'

  const left = document.createElement('span')
  left.className = 'cc-slider-icon'
  left.innerHTML = leftIcon

  const track = document.createElement('div')
  track.className = 'cc-slider-track'

  const fill = document.createElement('div')
  fill.className = 'cc-slider-fill'
  fill.style.width = `${initialPct}%`
  track.appendChild(fill)

  const right = document.createElement('span')
  right.className = 'cc-slider-icon'
  right.innerHTML = rightIcon

  row.append(left, track, right)

  if (showOutputBtn) {
    const outBtn = document.createElement('button')
    outBtn.type = 'button'
    outBtn.className = 'cc-sound-output'
    outBtn.setAttribute('aria-label', 'Audio Output')
    outBtn.innerHTML = ICONS.airplayAudio
    outBtn.addEventListener('click', () => {
      outBtn.classList.toggle('is-active')
      pill.pulse()
    })
    row.appendChild(outBtn)
  }

  pill.element.append(label, row)

  function syncIcons(pct: number) {
    const norm = pct / 100
    if (!showOutputBtn) {
      right.style.transform = `scale(${0.92 + 0.22 * norm}) rotate(${norm * 45}deg)`
      right.style.opacity = String(0.65 + 0.35 * norm)
    } else {
      right.style.transform = `scale(${0.9 + 0.2 * norm})`
      right.style.opacity = String(pct < 2 ? 0.45 : 0.7 + 0.3 * norm)
      left.style.opacity = String(pct < 2 ? 0.5 : 0.92)
    }
  }
  syncIcons(initialPct)

  let sliding = false
  function updateFromPointer(clientX: number) {
    const rect = track.getBoundingClientRect()
    const pct = Math.min(100, Math.max(0, ((clientX - rect.left) / Math.max(rect.width, 1)) * 100))
    fill.style.width = `${pct}%`
    syncIcons(pct)
  }

  track.addEventListener('pointerdown', (e) => {
    sliding = true
    track.classList.add('is-sliding')
    track.setPointerCapture(e.pointerId)
    updateFromPointer(e.clientX)
  })
  track.addEventListener('pointermove', (e) => {
    if (sliding) updateFromPointer(e.clientX)
  })
  function stopSlide() {
    if (!sliding) return
    sliding = false
    track.classList.remove('is-sliding')
    pill.pulse()
  }
  track.addEventListener('pointerup', stopSlide)
  track.addEventListener('pointercancel', stopSlide)
}

function buildNowPlaying(card: CircleButtonInstance) {
  card.element.classList.add('cc-now-playing')
  card.element.innerHTML = ''

  const artwork = document.createElement('div')
  artwork.className = 'cc-np-artwork'

  const titleEl = document.createElement('div')
  titleEl.className = 'cc-np-title'
  titleEl.textContent = 'Not Playing'

  const controls = document.createElement('div')
  controls.className = 'cc-np-controls'

  const prevSVG = `<svg viewBox="0 0 24 24" fill="currentColor"><path d="M11.5 6.8a.9.9 0 0 1 1.4.75v8.9a.9.9 0 0 1-1.4.75l-6.6-4.45a.9.9 0 0 1 0-1.5l6.6-4.45Zm8.6 0a.9.9 0 0 1 1.4.75v8.9a.9.9 0 0 1-1.4.75l-6.6-4.45a.9.9 0 0 1 0-1.5l6.6-4.45Z"/></svg>`
  const playSVG = `<svg viewBox="0 0 24 24" fill="currentColor"><path d="M7.5 5.4a1 1 0 0 1 1.52-.85l10.2 6.6a1 1 0 0 1 0 1.7l-10.2 6.6A1 1 0 0 1 7.5 18.6V5.4Z"/></svg>`
  const pauseSVG = `<svg viewBox="0 0 24 24" fill="currentColor"><rect x="6.5" y="5" width="4" height="14" rx="1.2"/><rect x="13.5" y="5" width="4" height="14" rx="1.2"/></svg>`
  const nextSVG = `<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12.5 6.8a.9.9 0 0 0-1.4.75v8.9a.9.9 0 0 0 1.4.75l6.6-4.45a.9.9 0 0 0 0-1.5l-6.6-4.45Zm-8.6 0a.9.9 0 0 0-1.4.75v8.9a.9.9 0 0 0 1.4.75l6.6-4.45a.9.9 0 0 0 0-1.5L3.9 6.8Z"/></svg>`

  const prevBtn = document.createElement('button')
  prevBtn.type = 'button'
  prevBtn.className = 'cc-np-btn'
  prevBtn.setAttribute('aria-label', 'Previous')
  prevBtn.innerHTML = prevSVG

  const playBtn = document.createElement('button')
  playBtn.type = 'button'
  playBtn.className = 'cc-np-btn cc-np-play'
  playBtn.setAttribute('aria-label', 'Play')
  playBtn.innerHTML = playSVG

  const nextBtn = document.createElement('button')
  nextBtn.type = 'button'
  nextBtn.className = 'cc-np-btn'
  nextBtn.setAttribute('aria-label', 'Next')
  nextBtn.innerHTML = nextSVG

  controls.append(prevBtn, playBtn, nextBtn)
  card.element.append(artwork, titleEl, controls)

  const tracks = ['Midnight Neon', 'Pure Horizons', 'Glass Echoes']
  let trackIdx = 0
  let playing = false

  function swapTitle(text: string) {
    titleEl.classList.remove('is-entering')
    titleEl.classList.add('is-swapping')
    window.setTimeout(() => {
      titleEl.textContent = text
      titleEl.classList.remove('is-swapping')
      titleEl.classList.add('is-entering')
    }, 120)
  }

  playBtn.addEventListener('click', () => {
    playing = !playing
    card.element.classList.toggle('is-playing', playing)
    playBtn.innerHTML = playing ? pauseSVG : playSVG
    swapTitle(playing ? tracks[trackIdx] : 'Not Playing')
    card.pulse()
  })

  prevBtn.addEventListener('click', () => {
    if (playing) {
      trackIdx = (trackIdx - 1 + tracks.length) % tracks.length
      swapTitle(tracks[trackIdx])
    }
    card.pulse()
  })

  nextBtn.addEventListener('click', () => {
    if (playing) {
      trackIdx = (trackIdx + 1) % tracks.length
      swapTitle(tracks[trackIdx])
    }
    card.pulse()
  })
}

interface ControlCenterProps {
  isOpen: boolean
}

export function ControlCenter({ isOpen }: ControlCenterProps) {
  const componentsRef = useRef<Array<PillInstance | CircleButtonInstance>>([])
  const wasOpenRef = useRef(false)

  useEffect(() => {
    const backdropCanvas = getDesktopCanvas()
    if (backdropCanvas) {
      setPillBackground(backdropCanvas)
      setCircleButtonBackground(backdropCanvas)
    }

    const pos = getLayout()

    const wifiBtn = makeCircle(ICONS.wifi, pos.col1X, pos.row1Y, true)
    const bluetoothBtn = makeCircle(ICONS.bluetooth, pos.col2X, pos.row1Y, true)

    const nowPlayingCard = createCircleButton({
      width: PILL_W,
      height: PILL_W,
      radius: 33.265,
      icon: null,
      x: pos.rightHalfX,
      y: pos.row1to2Y,
      initialAnim: 0,
      visible: false,
      draggable: false,
    })
    buildNowPlaying(nowPlayingCard)

    let recording = false
    const recordPill = createPill({
      title: 'Record Screen',
      status: 'Off',
      size: { width: PILL_W, height: CIRCLE },
      icon: ICONS.recordScreen,
      x: pos.leftHalfX,
      y: pos.row2Y,
      initialAnim: 0,
      visible: false,
      draggable: false,
      onClick: () => {
        recording = !recording
        recordPill.element.classList.toggle('cc-pill-recording', recording)
        animatePillField(recordPill, '.lg-pill-status', {
          status: recording ? 'Recording' : 'Off',
        })
      },
    })
    recordPill.element.classList.add('cc-pill', 'cc-pill-plain-icon')

    let airdropOn = true
    const airdropPill = createPill({
      title: 'AirDrop',
      status: 'Contacts Only',
      size: { width: PILL_W, height: CIRCLE },
      icon: ICONS.airdrop,
      x: pos.leftHalfX,
      y: pos.row3Y,
      initialAnim: 0,
      visible: false,
      draggable: false,
      onClick: () => {
        airdropOn = !airdropOn
        airdropPill.element.classList.toggle('cc-pill-white-badge', airdropOn)
        triggerToggleClass(airdropPill.element)
        animatePillField(airdropPill, '.lg-pill-status', {
          status: airdropOn ? 'Contacts Only' : 'Off',
        })
      },
    })
    airdropPill.element.classList.add('cc-pill', 'cc-pill-airdrop', 'cc-pill-white-badge')

    const stageBtn = makeCircle(ICONS.stageManager, pos.col3X, pos.row3Y, false)
    const mirrorBtn = makeCircle(ICONS.screenMirroring, pos.col4X, pos.row3Y, false)

    const brightBtn = makeCircle(ICONS.brightness, pos.col1X, pos.row4Y, false)
    const appearanceBtn = makeCircle(ICONS.appearance, pos.col2X, pos.row4Y, true)
    const voiceBtn = makeCircle(ICONS.waveform, pos.col3X, pos.row4Y, false)
    const focusBtn = makeCircle(ICONS.focus, pos.col4X, pos.row4Y, false)

    const displayPill = createPill({
      title: '',
      status: '',
      icon: null,
      size: { width: GRID_W, height: CIRCLE },
      radius: 24,
      borderSpan: 0.94,
      x: pos.fullX,
      y: pos.row5Y,
      initialAnim: 0,
      visible: false,
      draggable: false,
    })
    buildSlider(displayPill, 'Display', ICONS.sunSmall, ICONS.sunLarge, 56, false)

    const soundPill = createPill({
      title: '',
      status: '',
      icon: null,
      size: { width: GRID_W, height: CIRCLE },
      radius: 24,
      borderSpan: 0.94,
      x: pos.fullX,
      y: pos.row6Y,
      initialAnim: 0,
      visible: false,
      draggable: false,
    })
    buildSlider(soundPill, 'Sound', ICONS.speakerLow, ICONS.speakerHigh, 12, true)

    let editing = false
    const editPill = createPill({
      title: 'Edit Controls',
      status: '',
      icon: null,
      size: { width: 112, height: 32 },
      x: pos.fullX,
      y: pos.editY,
      initialAnim: 0,
      visible: false,
      draggable: false,
      onClick: () => {
        editing = !editing
        editPill.element.classList.toggle('is-editing', editing)
        document.body.classList.toggle('cc-editing-mode', editing)
        animatePillField(editPill, '.lg-pill-title', {
          title: editing ? 'Done' : 'Edit Controls',
        })
      },
    })
    editPill.element.classList.add('cc-edit-pill')

    const allComponents = [
      wifiBtn,
      bluetoothBtn,
      nowPlayingCard,
      recordPill,
      airdropPill,
      stageBtn,
      mirrorBtn,
      brightBtn,
      appearanceBtn,
      voiceBtn,
      focusBtn,
      displayPill,
      soundPill,
      editPill,
    ]
    componentsRef.current = allComponents

    const handleResize = () => {
      const p = getLayout()
      wifiBtn.setPosition(p.col1X, p.row1Y)
      bluetoothBtn.setPosition(p.col2X, p.row1Y)
      nowPlayingCard.setPosition(p.rightHalfX, p.row1to2Y)
      recordPill.setPosition(p.leftHalfX, p.row2Y)
      airdropPill.setPosition(p.leftHalfX, p.row3Y)
      stageBtn.setPosition(p.col3X, p.row3Y)
      mirrorBtn.setPosition(p.col4X, p.row3Y)
      brightBtn.setPosition(p.col1X, p.row4Y)
      appearanceBtn.setPosition(p.col2X, p.row4Y)
      voiceBtn.setPosition(p.col3X, p.row4Y)
      focusBtn.setPosition(p.col4X, p.row4Y)
      displayPill.setPosition(p.fullX, p.row5Y)
      soundPill.setPosition(p.fullX, p.row6Y)
      editPill.setPosition(p.fullX, p.editY)
    }

    window.addEventListener('resize', handleResize)

    return () => {
      window.removeEventListener('resize', handleResize)
      document.body.classList.remove('cc-editing-mode')
      allComponents.forEach((comp) => comp.destroy())
      componentsRef.current = []
    }
  }, [])

  useEffect(() => {
    const comps = componentsRef.current
    if (comps.length === 0) return

    if (isOpen) {
      wasOpenRef.current = true
      refreshDesktopBackdrop()
      comps.forEach((comp) => {
        comp.update({ visible: true })
        comp.play()
      })
    } else if (wasOpenRef.current) {
      wasOpenRef.current = false
      document.body.classList.remove('cc-editing-mode')
      comps.forEach((comp) => comp.close())
    }
  }, [isOpen])

  return null
}
