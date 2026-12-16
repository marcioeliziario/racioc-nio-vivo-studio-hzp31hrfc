export const RV_CANVAS = { width: 1920, height: 1080 } as const

export type CanvasSize = { width: number; height: number }

/** Fit a logical slide into a viewport without cropping or distortion. */
export function fitCanvas(viewport: CanvasSize, canvas: CanvasSize = RV_CANVAS) {
  if (![viewport.width, viewport.height, canvas.width, canvas.height].every(n => Number.isFinite(n) && n > 0)) {
    return { scale: 0, width: 0, height: 0, x: 0, y: 0 }
  }
  const scale = Math.min(viewport.width / canvas.width, viewport.height / canvas.height)
  const width = canvas.width * scale
  const height = canvas.height * scale
  return { scale, width, height, x: (viewport.width - width) / 2, y: (viewport.height - height) / 2 }
}
