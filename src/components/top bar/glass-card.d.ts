export interface GlassCardInstance {
  element: HTMLElement
  play: () => void
  close: (onDone?: () => void) => void
  pulse: () => void
  update: (opts: { title?: string; status?: string; visible?: boolean }) => void
  setPosition: (x: number, y: number) => void
  destroy: () => void
}

export function createGlassCard(options?: {
  width?: number
  height?: number
  radius?: number
  x?: number
  y?: number
  initialAnim?: number
  visible?: boolean
  tintStrength?: number
  darkCard?: boolean
  borderBoost?: number
  glowBoost?: number
  blurMix?: number
  reverseZoom?: boolean
  clamp?: boolean
  layer?: 'desktop' | 'overlay'
  draggable?: boolean
  storageKey?: string
  onClick?: () => void
}): GlassCardInstance

export function setGlassCardBackground(canvas: HTMLCanvasElement): void
