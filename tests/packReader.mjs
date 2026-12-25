import test from 'node:test'
import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
import { build } from 'vite'
import { bars } from './bars.mjs'

// The reader comes from a package without file endings in its imports, so it is put together like on the site.
const entry = fileURLToPath(new URL('../src/packReader.js', import.meta.url))
const built = await build({
  configFile: false,
  logLevel: 'silent',
  build: { write: false, lib: { entry, formats: ['es'] } },
})
const { code } = [built].flat()[0].output[0]
const { readGrey, readBothWays, turn, seen, greyOf } = await import(
  'data:text/javascript;base64,' + Buffer.from(code).toString('base64')
)

// A grey picture: `wide` points for a bar, the edges blurred over `soft` points, noise that repeats.
function picture(text, { wide = 3, height = 160, soft = 0, noise = 0, dark = 30, light = 220 } = {}) {
  const bits = bars(text)
  const width = Math.round(bits.length * wide)
  const line = Array.from({ length: width }, (_, x) =>
    bits[Math.floor(x / wide)] === '1' ? dark : light,
  )
  const blurred = line.map((_, x) => {
    const near = line.slice(Math.max(0, x - soft), x + soft + 1)
    return near.reduce((a, b) => a + b, 0) / near.length
  })
  let seed = 7
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647 - 0.5
  const grey = new Uint8ClampedArray(width * height)
  for (let i = 0; i < grey.length; i++) grey[i] = blurred[i % width] + noise * random()
  return { grey, width, height }
}
const look = (p, how = readGrey) => how(p.grey, p.width, p.height)
const codes = ['4600605021514', '4870000000005', '036000291452', '96385074', '10012345000017']

test('every kind of package code is read, also blurred, noisy, pale and upside down', () => {
  for (const code of codes) {
    assert.equal(look(picture(code)), code)
    // The code of a carton needs four points for a narrow bar in such a picture. It is printed larger.
    const wide = code.length === 14 ? 4 : 2.3
    assert.equal(look(picture(code, { wide, soft: 1, noise: 40 })), code, 'blurred ' + code)
    assert.equal(look(picture(code, { dark: 90, light: 160 })), code, 'pale ' + code)
    const p = picture(code)
    assert.equal(look({ ...p, grey: p.grey.reverse() }), code, 'upside down ' + code)
  }
})

test('a code that stands on its side is read by turning the picture', () => {
  const p = picture(codes[0])
  const side = { grey: turn(p.grey, p.width, p.height), width: p.height, height: p.width }
  assert.equal(look(side), null)
  assert.equal(look(side, readBothWays), codes[0])
})

test('nothing is read from an empty picture, from noise and from a code with a wrong check digit', () => {
  const blank = { grey: new Uint8ClampedArray(64000).fill(200), width: 320, height: 200 }
  assert.equal(look(blank, readBothWays), null)
  for (let i = 0; i < 20; i++) {
    let seed = i + 1
    const grey = new Uint8ClampedArray(64000)
    for (let k = 0; k < grey.length; k++) grey[k] = (seed = (seed * 48271) % 2147483647) % 256
    assert.equal(look({ ...blank, grey }, readBothWays), null)
  }
  assert.equal(look(picture('4600605021515')), null)
})

test('one line is not enough, and a short code needs more lines than a long one', () => {
  const lines = (code, count) => {
    const p = picture(code)
    for (let i = p.width * count; i < p.grey.length; i++) p.grey[i] = 200
    return look(p)
  }
  // Every line of a picture that is 160 lines high is looked at.
  assert.equal(lines(codes[0], 1), null)
  assert.equal(lines(codes[0], 2), codes[0])
  assert.equal(lines('96385074', 7), null)
  assert.equal(lines('96385074', 8), '96385074')
})

test('only the visible part of the frame is read', () => {
  const frame = { videoWidth: 1080, videoHeight: 1920, clientWidth: 340, clientHeight: 250 }
  assert.deepEqual(seen(frame), { x: 0, y: 563, width: 1080, height: 794 })
  const wide = { videoWidth: 1920, videoHeight: 1080, clientWidth: 300, clientHeight: 300 }
  assert.deepEqual(seen(wide), { x: 420, y: 0, width: 1080, height: 1080 })
  assert.deepEqual(seen({ videoWidth: 640, videoHeight: 480 }), { x: 0, y: 0, width: 640, height: 480 })
  assert.deepEqual([...greyOf({ data: [255, 255, 255, 255, 0, 0, 0, 255] })], [255, 0])
})
