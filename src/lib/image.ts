/** Redraws a picture as WebP no larger than `max` pixels a side, or as a centered square, so it is light to store and sync. */
export function shrinkImage(file: File, max: number, square = false): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => {
      const { width: w, height: h } = img, side = Math.min(w, h), k = Math.min(1, max / Math.max(w, h))
      const c = document.createElement('canvas')
      c.width = square ? max : Math.round(w * k); c.height = square ? max : Math.round(h * k)
      if (square) c.getContext('2d')!.drawImage(img, (w - side) / 2, (h - side) / 2, side, side, 0, 0, max, max)
      else c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height)
      resolve(c.toDataURL('image/webp', 0.85))
      URL.revokeObjectURL(img.src)
    }
    img.onerror = () => { URL.revokeObjectURL(img.src); reject(new Error('unreadable')) }
    img.src = URL.createObjectURL(file)
  })
}
