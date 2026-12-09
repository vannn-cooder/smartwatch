/**
 * Converts HTML5 Canvas RGBA image data into 16-bit RGB565 raw binary format
 * required by smartwatch displays (Da Fit / MoYoung B55, Realtek, Nordic LVGL).
 *
 * RGB565 bit layout: RRRRR GGGGGG BBBBB (5 bits red, 6 bits green, 5 bits blue)
 */

export function rgbaToRgb565(
  rgba: Uint8ClampedArray,
  width: number,
  height: number,
  endianness: 'big' | 'little' = 'big',
): Uint8Array {
  const pixelCount = width * height
  const out = new Uint8Array(pixelCount * 2)

  for (let i = 0; i < pixelCount; i++) {
    const offset = i * 4
    const r = rgba[offset]
    const g = rgba[offset + 1]
    const b = rgba[offset + 2]

    const rgb565 = ((r & 0xf8) << 8) | ((g & 0xfc) << 3) | (b >> 3)
    const high = (rgb565 >> 8) & 0xff
    const low = rgb565 & 0xff

    if (endianness === 'big') {
      out[i * 2] = high
      out[i * 2 + 1] = low
    } else {
      out[i * 2] = low
      out[i * 2 + 1] = high
    }
  }

  return out
}

export function triggerFileDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
