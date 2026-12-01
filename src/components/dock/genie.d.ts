export interface GenieRect {
  left: number
  top: number
  right: number
  bottom: number
  width: number
  height: number
}

export interface GenieAnimateOptions {
  winRect: GenieRect
  getTargetRect: () => DOMRect | GenieRect
  from: number
  to: number
  duration?: number
  snapshotCanvas?: HTMLCanvasElement
  onComplete?: () => void
}

export interface GenieAnimator {
  animate: (options: GenieAnimateOptions) => void
  renderWindowCanvas: (winRect: GenieRect) => HTMLCanvasElement
}

export function createGenieAnimator(): GenieAnimator
