export interface TrimImageBounds {
  cropX: number
  cropY: number
  cropWidth: number
  cropHeight: number
  clearedWhiteMatte: boolean
}

const WHITE_MATTE_THRESHOLD = 222
const WHITE_MATTE_MIN_AVG = 226
const WHITE_MATTE_MAX_CHROMA_SPREAD = 22
const DEHALO_MIN_CHANNEL = 192
const DEHALO_MAX_CHROMA_SPREAD = 26
const VISIBLE_ALPHA_THRESHOLD = 12

function isWhiteMatteRgb(r: number, g: number, b: number): boolean {
  const minChannel = Math.min(r, g, b)
  const maxChannel = Math.max(r, g, b)
  const avg = (r + g + b) / 3
  return (
    minChannel >= WHITE_MATTE_THRESHOLD &&
    avg >= WHITE_MATTE_MIN_AVG &&
    maxChannel - minChannel <= WHITE_MATTE_MAX_CHROMA_SPREAD
  )
}

function isVisibleWhiteMattePixel(
  pixels: Uint8ClampedArray,
  pixelIndex: number,
): boolean {
  const offset = pixelIndex * 4
  const a = pixels[offset + 3] ?? 0
  if (a <= VISIBLE_ALPHA_THRESHOLD) return false
  return isWhiteMatteRgb(
    pixels[offset] ?? 0,
    pixels[offset + 1] ?? 0,
    pixels[offset + 2] ?? 0,
  )
}

function shouldDetectWhiteMatte(
  pixels: Uint8ClampedArray,
  width: number,
  visMinX: number,
  visMinY: number,
  visMaxX: number,
  visMaxY: number,
): boolean {
  const boxW = visMaxX - visMinX + 1
  const boxH = visMaxY - visMinY + 1
  const dx = boxW >= 4 ? 1 : 0
  const dy = boxH >= 4 ? 1 : 0

  const cornerSamples: Array<[number, number]> = [
    [visMinX, visMinY],
    [visMaxX, visMinY],
    [visMinX, visMaxY],
    [visMaxX, visMaxY],
  ]

  let visibleWhiteCorners = 0
  let transparentCorners = 0
  for (const [cx, cy] of cornerSamples) {
    const exactIdx = cy * width + cx
    const exactAlpha = pixels[exactIdx * 4 + 3] ?? 0
    if (isVisibleWhiteMattePixel(pixels, exactIdx)) {
      visibleWhiteCorners++
      continue
    }
    if (exactAlpha <= VISIBLE_ALPHA_THRESHOLD) {
      transparentCorners++
      continue
    }
    const insetX = cx === visMinX ? cx + dx : cx - dx
    const insetY = cy === visMinY ? cy + dy : cy - dy
    const insetIdx = insetY * width + insetX
    if (isVisibleWhiteMattePixel(pixels, insetIdx)) {
      visibleWhiteCorners++
    }
  }

  if (visibleWhiteCorners >= 3) {
    return true
  }

  // Evaluate visible outer perimeter so a single rounded/shadowed corner doesn't keep a white box.
  let perimeterVisible = 0
  let perimeterWhite = 0
  const perimeterTotal = Math.max(1, boxW * 2 + Math.max(0, boxH - 2) * 2)
  const sampleEdge = (idx: number) => {
    const a = pixels[idx * 4 + 3] ?? 0
    if (a <= VISIBLE_ALPHA_THRESHOLD) return
    perimeterVisible++
    if (isVisibleWhiteMattePixel(pixels, idx)) {
      perimeterWhite++
    }
  }

  for (let x = visMinX; x <= visMaxX; x++) {
    sampleEdge(visMinY * width + x)
    if (visMaxY !== visMinY) sampleEdge(visMaxY * width + x)
  }
  for (let y = visMinY + 1; y < visMaxY; y++) {
    sampleEdge(y * width + visMinX)
    if (visMaxX !== visMinX) sampleEdge(y * width + visMaxX)
  }

  const visibleWhiteRatio = perimeterVisible > 0 ? perimeterWhite / perimeterVisible : 0
  if (visibleWhiteCorners >= 2 && visibleWhiteRatio >= 0.55) {
    return true
  }
  if (visibleWhiteCorners >= 1 && visibleWhiteRatio >= 0.72) {
    return true
  }
  return (
    transparentCorners === 4 &&
    perimeterWhite >= 8 &&
    perimeterWhite / perimeterTotal >= 0.65
  )
}

/**
 * Computes tight content bounds for an RGBA pixel buffer after removing any
 * edge-connected white/off-white matte rectangle (including cool-white studio
 * backdrops and semi-transparent anti-aliased rims). Internal white highlights
 * enclosed by artwork and already-transparent assets remain intact.
 */
export function trimImageRgbaBuffer(
  pixels: Uint8ClampedArray,
  width: number,
  height: number,
): TrimImageBounds {
  if (width <= 0 || height <= 0 || pixels.length < width * height * 4) {
    return {
      cropX: 0,
      cropY: 0,
      cropWidth: Math.max(0, width),
      cropHeight: Math.max(0, height),
      clearedWhiteMatte: false,
    }
  }

  let visMinX = width
  let visMinY = height
  let visMaxX = -1
  let visMaxY = -1

  for (let y = 0; y < height; y++) {
    const rowOffset = y * width
    for (let x = 0; x < width; x++) {
      const alpha = pixels[(rowOffset + x) * 4 + 3] ?? 0
      if (alpha > VISIBLE_ALPHA_THRESHOLD) {
        if (x < visMinX) visMinX = x
        if (x > visMaxX) visMaxX = x
        if (y < visMinY) visMinY = y
        if (y > visMaxY) visMaxY = y
      }
    }
  }

  if (visMaxX < visMinX || visMaxY < visMinY) {
    return {
      cropX: 0,
      cropY: 0,
      cropWidth: width,
      cropHeight: height,
      clearedWhiteMatte: false,
    }
  }

  const shouldClearWhiteMatte = shouldDetectWhiteMatte(
    pixels,
    width,
    visMinX,
    visMinY,
    visMaxX,
    visMaxY,
  )

  let clearedWhiteMatte = false
  if (shouldClearWhiteMatte) {
    const totalPixels = width * height
    const visited = new Uint8Array(totalPixels)
    const stack = new Int32Array(totalPixels)
    let stackTop = 0

    const pushIfMatte = (idx: number) => {
      if (visited[idx] === 1) return
      const offset = idx * 4
      const a = pixels[offset + 3] ?? 0
      const isWhiteOrTransparentRim =
        a <= VISIBLE_ALPHA_THRESHOLD ||
        isWhiteMatteRgb(pixels[offset] ?? 0, pixels[offset + 1] ?? 0, pixels[offset + 2] ?? 0)
      if (!isWhiteOrTransparentRim) return
      visited[idx] = 1
      stack[stackTop++] = idx
    }

    for (let x = visMinX; x <= visMaxX; x++) {
      pushIfMatte(visMinY * width + x)
      pushIfMatte(visMaxY * width + x)
    }
    for (let y = visMinY; y <= visMaxY; y++) {
      pushIfMatte(y * width + visMinX)
      pushIfMatte(y * width + visMaxX)
    }

    while (stackTop > 0) {
      const current = stack[--stackTop]!
      if ((pixels[current * 4 + 3] ?? 0) > VISIBLE_ALPHA_THRESHOLD) {
        clearedWhiteMatte = true
      }
      pixels[current * 4 + 3] = 0

      const x = current % width
      const y = (current - x) / width
      if (x > visMinX) pushIfMatte(current - 1)
      if (x < visMaxX) pushIfMatte(current + 1)
      if (y > visMinY) pushIfMatte(current - width)
      if (y < visMaxY) pushIfMatte(current + width)
    }

    // Soften 1px pale neutral halo immediately bordering cleared white matte so
    // anti-aliased fringes don't leave a chalky box edge on Dark Mode cards.
    if (clearedWhiteMatte) {
      for (let y = visMinY; y <= visMaxY; y++) {
        for (let x = visMinX; x <= visMaxX; x++) {
          const idx = y * width + x
          if (visited[idx] === 1) continue
          const offset = idx * 4
          const a = pixels[offset + 3] ?? 0
          if (a <= VISIBLE_ALPHA_THRESHOLD) continue

          const r = pixels[offset] ?? 0
          const g = pixels[offset + 1] ?? 0
          const b = pixels[offset + 2] ?? 0
          const minChannel = Math.min(r, g, b)
          const maxChannel = Math.max(r, g, b)
          if (minChannel < DEHALO_MIN_CHANNEL || maxChannel - minChannel > DEHALO_MAX_CHROMA_SPREAD) {
            continue
          }

          const touchesClearedMatte =
            (x > visMinX && visited[idx - 1] === 1) ||
            (x < visMaxX && visited[idx + 1] === 1) ||
            (y > visMinY && visited[idx - width] === 1) ||
            (y < visMaxY && visited[idx + width] === 1)

          if (!touchesClearedMatte) continue

          const avg = (r + g + b) / 3
          const t = Math.max(
            0,
            Math.min(1, (avg - DEHALO_MIN_CHANNEL) / (WHITE_MATTE_THRESHOLD - DEHALO_MIN_CHANNEL)),
          )
          pixels[offset + 3] = Math.round(a * (1 - t * 0.72))
        }
      }
    }
  }

  let minX = width
  let minY = height
  let maxX = -1
  let maxY = -1

  for (let y = 0; y < height; y++) {
    const rowOffset = y * width
    for (let x = 0; x < width; x++) {
      const alpha = pixels[(rowOffset + x) * 4 + 3] ?? 0
      if (alpha > VISIBLE_ALPHA_THRESHOLD) {
        if (x < minX) minX = x
        if (x > maxX) maxX = x
        if (y < minY) minY = y
        if (y > maxY) maxY = y
      }
    }
  }

  if (maxX < minX || maxY < minY) {
    return {
      cropX: 0,
      cropY: 0,
      cropWidth: width,
      cropHeight: height,
      clearedWhiteMatte,
    }
  }

  return {
    cropX: minX,
    cropY: minY,
    cropWidth: maxX - minX + 1,
    cropHeight: maxY - minY + 1,
    clearedWhiteMatte,
  }
}
