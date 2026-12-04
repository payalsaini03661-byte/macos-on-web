export interface PillInstance {
  element: HTMLElement
  play: () => void
  close: (onDone?: () => void) => void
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
  title: string
  status: string
  size: { width: number; height: number }
  radius?: number
  borderSpan?: number
  icon: string | null
  x: number
  y: number
  initialAnim?: number
  visible?: boolean
  draggable?: boolean
  onClick?: () => void
}): PillInstance

export function setPillBackground(canvas: HTMLCanvasElement): void
