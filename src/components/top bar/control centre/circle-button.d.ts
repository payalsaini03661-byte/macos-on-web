export interface CircleButtonInstance {
  element: HTMLElement
  play: () => void
  close: (onDone?: () => void) => void
  pulse: () => void
  update: (opts: { visible?: boolean }) => void
  setPosition: (x: number, y: number) => void
  destroy: () => void
}

export function createCircleButton(options: {
  size?: number
  width?: number
  height?: number
  radius?: number
  icon: string | null
  x: number
  y: number
  initialAnim?: number
  visible?: boolean
  draggable?: boolean
  onClick?: () => void
}): CircleButtonInstance

export function setCircleButtonBackground(canvas: HTMLCanvasElement): void
