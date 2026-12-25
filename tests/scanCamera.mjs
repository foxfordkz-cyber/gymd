import test from 'node:test'
import assert from 'node:assert/strict'
import { setImmediate as tick } from 'node:timers/promises'
import { scanCamera } from '../src/scanCamera.js'

const a = '96385074',
  b = '4006381333931'
function camera() {
  const document = new EventTarget()
  const state = { stopped: 0, reads: [], errors: [], requests: 0 }
  const track = { stop: () => state.stopped++, getCapabilities: () => ({ torch: true }) }
  const stream = { getTracks: () => [track], getVideoTracks: () => [track] }
  const video = {
    play() {},
    requestVideoFrameCallback(fn) {
      state.frame = fn
      return 123
    },
    cancelVideoFrameCallback() {
      state.frame = null
    },
  }
  const host = {
    document,
    navigator: {
      mediaDevices: {
        getUserMedia: (wish) => {
          state.asked = wish
          state.requests++
          return stream
        },
      },
    },
    BarcodeDetector: class {
      detect() {
        return state.hits
      }
    },
  }
  return Object.assign(state, {
    host,
    video,
    stream,
    track,
    open: () =>
      scanCamera(
        video,
        {
          read: (code) => state.reads.push(code),
          unavailable: (reason) => state.errors.push(reason),
          torch: (t) => (state.torch = t),
          reader: state.reader,
        },
        host,
      ),
    show(rawValue) {
      state.hits = rawValue ? [{ rawValue }] : []
      return state.frame()
    },
    hide() {
      document.hidden = true
      document.dispatchEvent(new Event('visibilitychange'))
    },
  })
}

test('two consecutive matching video frames, then one read and immediate stop', async () => {
  const c = camera()
  const close = c.open()
  await tick()
  assert.equal(c.video.srcObject, c.stream)
  assert.equal(c.torch, c.track)
  for (const hit of ['96385075', '96385075', a, b, null, b, a]) await c.show(hit)
  assert.deepEqual(c.reads, [])
  assert.equal(c.stopped, 0)
  await c.show(a)
  assert.deepEqual(c.reads, [a])
  assert.equal(c.stopped, 1)
  assert.equal(c.video.srcObject, null)
  assert.equal(c.frame, null)
  close()
  c.hide()
  assert.equal(c.stopped, 1)
  assert.deepEqual(c.errors, [])
})

test('a display refresh with the same video time cannot confirm a code', async () => {
  const c = camera()
  c.host.requestAnimationFrame = c.video.requestVideoFrameCallback
  delete c.video.requestVideoFrameCallback
  c.video.currentTime = 1
  c.open()
  await tick()
  await c.show(a)
  await c.show(a)
  assert.deepEqual(c.reads, [])
  c.video.currentTime = 2
  await c.show(a)
  assert.deepEqual(c.reads, [a])
})

for (const hide of [true, false]) {
  test(
    (hide ? 'hiding the page' : 'closing the sheet') + ' stops a stream and ignores a late detection',
    async () => {
      const c = camera()
      const close = c.open()
      await tick()
      await c.show(a)
      const pending = c.show(a)
      if (hide) c.hide()
      else close()
      await pending
      assert.equal(c.stopped, 1)
      assert.equal(c.video.srcObject, null)
      assert.deepEqual(c.reads, [])
    },
  )
  test((hide ? 'hidden page' : 'closed sheet') + ' releases even a late camera permission', async () => {
    const c = camera()
    const permission = Promise.withResolvers()
    c.host.navigator.mediaDevices.getUserMedia = () => permission.promise
    const close = c.open()
    await tick()
    if (hide) c.hide()
    else close()
    permission.resolve(c.stream)
    await tick()
    assert.equal(c.stopped, 1)
    assert.equal(c.video.srcObject, null)
  })
}

test('no detector, no device, denied permission and detector failure all fall back to typing', async () => {
  for (const mode of ['unsupported', 'absent', 'refused', 'broken']) {
    const c = camera()
    if (mode === 'unsupported') delete c.host.BarcodeDetector
    if (mode === 'absent') delete c.host.navigator.mediaDevices
    if (mode === 'refused')
      c.host.navigator.mediaDevices.getUserMedia = async () => {
        throw new DOMException('', 'NotAllowedError')
      }
    if (mode === 'broken')
      c.host.BarcodeDetector.prototype.detect = async () => {
        throw Error()
      }
    c.open()
    await tick()
    if (mode === 'broken') await c.show(a)
    assert.equal(c.errors.length, 1)
    assert.equal(c.requests, mode === 'broken' ? 1 : 0)
    assert.equal(c.stopped, mode === 'broken' ? 1 : 0)
    assert.deepEqual(c.reads, [])
  }
})

// Our own reader, as src/packReader.js has it: a class with `detect`.
const own = (c, load) => {
  c.loads = 0
  class Reader {
    detect() {
      c.byOwn = true
      return c.hits
    }
  }
  return () => {
    c.loads++
    return load ? load() : Promise.resolve({ default: Reader })
  }
}

test('without a detector our own reader is loaded, with one it is not', async () => {
  for (const mode of ['absent', 'knows no packages', 'works']) {
    const c = camera()
    c.reader = own(c)
    if (mode === 'absent') delete c.host.BarcodeDetector
    if (mode === 'knows no packages')
      c.host.BarcodeDetector.getSupportedFormats = async () => ['qr_code']
    c.open()
    await tick()
    await c.show(a)
    await c.show(a)
    assert.deepEqual(c.reads, [a], mode)
    assert.equal(c.loads, mode === 'works' ? 0 : 1, mode)
    assert.equal(!!c.byOwn, mode !== 'works', mode)
    // Our reader needs more points in the picture than the detector of the phone.
    assert.equal(c.asked.video.width?.ideal, mode === 'works' ? undefined : 1920)
    assert.equal(c.stopped, 1)
    assert.deepEqual(c.errors, [])
  }
})

test('a detector that fails is replaced once, and the camera stays on', async () => {
  const c = camera()
  c.reader = own(c)
  c.host.BarcodeDetector.prototype.detect = async () => {
    throw Error()
  }
  c.open()
  await tick()
  await c.show(a)
  assert.equal(c.stopped, 0)
  await c.show(a)
  await c.show(a)
  assert.deepEqual(c.reads, [a])
  assert.equal(c.loads, 1)
  assert.equal(c.requests, 1)
  assert.deepEqual(c.errors, [])
})

test('a reader that does not load leaves the digits to be typed', async () => {
  for (const failing of [false, true]) {
    const c = camera()
    c.reader = own(c, () => Promise.reject(Error()))
    if (failing)
      c.host.BarcodeDetector.prototype.detect = async () => {
        throw Error()
      }
    else delete c.host.BarcodeDetector
    c.open()
    await tick()
    if (failing) await c.show(a)
    assert.equal(c.errors.length, 1)
    assert.equal(c.requests, failing ? 1 : 0)
    assert.equal(c.stopped, failing ? 1 : 0)
  }
})

test('a sheet closed while the reader loads never asks for the camera', async () => {
  const c = camera()
  const late = Promise.withResolvers()
  c.reader = own(c, () => late.promise)
  delete c.host.BarcodeDetector
  const close = c.open()
  await tick()
  close()
  late.resolve({ default: class {} })
  await tick()
  assert.equal(c.requests, 0)
  assert.deepEqual(c.errors, [])
})
