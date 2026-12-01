export interface DockPillInstance {
  element: HTMLElement
  play: () => void
  pulse: () => void
  update: (opts: {
    title?: string
    status?: string
    visible?: boolean
    width?: number
    height?: number
    x?: number
    y?: number
  }) => void
  setPosition: (x: number, y: number) => void
  destroy: () => void
}

export function createPill(options: {
  title?: string
  status?: string
  width?: number
  height?: number
  icon?: string | null
  x?: number
  y?: number
  initialAnim?: number
  visible?: boolean
  pointer?: boolean
  draggable?: boolean
  onClick?: () => void
}): DockPillInstance

export function setPillBackground(canvas: HTMLCanvasElement): void
