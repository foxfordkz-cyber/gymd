import RGBLuminanceSource from '@zxing/library/esm/core/RGBLuminanceSource'
import GlobalHistogramBinarizer from '@zxing/library/esm/core/common/GlobalHistogramBinarizer'
import DecodeHintType from '@zxing/library/esm/core/DecodeHintType'
import EAN13Reader from '@zxing/library/esm/core/oned/EAN13Reader'
import EAN8Reader from '@zxing/library/esm/core/oned/EAN8Reader'
import ITFReader from '@zxing/library/esm/core/oned/ITFReader'
import { validCode } from './barcode.js'

// Reads the codes of packages where the browser has no BarcodeDetector of its own: every browser on an
// iPhone, Firefox, phones without Google services. Only the four codes of food packages are taken from
// ZXing. This file is asked for when the camera opens, see scanCamera.js.

// An American code is a European one with a zero in front. The zero is not printed on the package.
function codeOf(text) {
  const code = text.length === 13 && text[0] === '0' ? text.slice(1) : text
  return validCode(code) ? code : null
}
const readers = [new EAN13Reader(), new EAN8Reader(), new ITFReader()]
// The long code of a carton. A shorter one can be a part of a longer one that the camera saw at an angle.
const hints = new Map([[DecodeHintType.ALLOWED_LENGTHS, [14]]])

function readLine(y, row) {
  for (const reader of readers)
    try {
      const code = codeOf(reader.decodeRow(y, row, hints).getText())
      if (code) return code
    } catch {
      // This line of the picture is not such a code.
    }
  return null
}

// Lines from the middle outwards, each of them forwards and backwards. A code counts when several lines
// agree: a blurred long code can look like a short one with a right check digit in a single line. Measured
// on the 360 photos of the ZXing project, see docs/barcode.md.
const lines = 120
const agree = (code) => (code.length === 8 ? 8 : 2)
export function readGrey(grey, width, height) {
  const picture = new GlobalHistogramBinarizer(new RGBLuminanceSource(grey, width, height))
  const found = new Map()
  const step = Math.max(1, Math.floor(height / lines))
  let row = null
  for (let i = 0; i * step < height; i++) {
    const y = (height >> 1) + step * (i % 2 ? -(i + 1) / 2 : i / 2)
    if (y < 0 || y >= height) break
    try {
      row = picture.getBlackRow(y, row)
    } catch {
      // Too little contrast in this line.
      continue
    }
    let code = readLine(y, row)
    if (!code) {
      row.reverse()
      code = readLine(y, row)
    }
    if (!code) continue
    const times = (found.get(code) ?? 0) + 1
    if (times >= agree(code)) return code
    found.set(code, times)
  }
  return null
}
export function turn(grey, width, height) {
  const turned = new Uint8ClampedArray(grey.length)
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) turned[x * height + height - 1 - y] = grey[y * width + x]
  return turned
}
export function greyOf({ data }) {
  const grey = new Uint8ClampedArray(data.length / 4)
  for (let i = 0; i < grey.length; i++)
    grey[i] = (data[i * 4] * 77 + data[i * 4 + 1] * 151 + data[i * 4 + 2] * 28) >> 8
  return grey
}
export const readBothWays = (grey, width, height) =>
  readGrey(grey, width, height) ?? readGrey(turn(grey, width, height), height, width)

// The part of the frame that the person sees: `object-fit: cover` cuts the rest off.
export function seen(video) {
  const { videoWidth: w, videoHeight: h, clientWidth, clientHeight } = video
  const ratio = clientWidth && clientHeight ? clientWidth / clientHeight : w / h
  const width = Math.round(Math.min(w, h * ratio))
  const height = Math.round(Math.min(h, w / ratio))
  return { x: (w - width) >> 1, y: (h - height) >> 1, width, height }
}
const longest = 1280

// The same shape as the BarcodeDetector of a browser.
export default class PackReader {
  canvas = document.createElement('canvas')
  spent = 0
  async detect(video) {
    // On a slow phone the page gets as much time as the reader, or typing the digits would stick.
    if (this.spent > 8) await new Promise((done) => setTimeout(done, this.spent))
    const started = Date.now()
    const part = seen(video)
    if (!part.width || !part.height) return []
    const scale = Math.min(1, longest / Math.max(part.width, part.height))
    const width = Math.round(part.width * scale)
    const height = Math.round(part.height * scale)
    if (this.canvas.width !== width) this.canvas.width = width
    if (this.canvas.height !== height) this.canvas.height = height
    const brush = this.canvas.getContext('2d', { willReadFrequently: true })
    brush.drawImage(video, part.x, part.y, part.width, part.height, 0, 0, width, height)
    const rawValue = readBothWays(greyOf(brush.getImageData(0, 0, width, height)), width, height)
    this.spent = Date.now() - started
    return rawValue ? [{ rawValue }] : []
  }
}
