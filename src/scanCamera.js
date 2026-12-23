import { validCode } from './barcode.js'

// A single owner for the stream, including a permission prompt that outlives the sheet.
export function scanCamera(video, { read, unavailable, torch }, host = globalThis) {
  const { document, navigator, BarcodeDetector } = host
  let stopped = false
  let stream, detector, frame, previous, time
  const frames = !!video.requestVideoFrameCallback
  function stop() {
    if (stopped) return
    stopped = true
    document.removeEventListener('visibilitychange', visibility)
    if (frames) video.cancelVideoFrameCallback?.(frame)
    else host.cancelAnimationFrame?.(frame)
    stream?.getTracks().forEach((track) => track.stop())
    video.srcObject = null
  }
  function fail(reason) {
    if (stopped) return
    stop()
    unavailable(reason)
  }
  function visibility() {
    if (document.hidden) fail('Камера выключилась при сворачивании страницы.')
  }
  function next() {
    frame = frames ? video.requestVideoFrameCallback(check) : host.requestAnimationFrame(check)
  }
  async function check() {
    if (stopped) return
    // A display refresh can show the same video frame more than once.
    if (!frames && time === video.currentTime) return next()
    time = video.currentTime
    let hits
    try {
      hits = await detector.detect(video)
    } catch {
      return fail('Камере не удалось прочитать штрихкод.')
    }
    if (stopped) return
    const code = hits.find((hit) => validCode(hit.rawValue))?.rawValue
    if (code && code === previous) {
      stop()
      read(code)
      return
    }
    previous = code
    next()
  }
  async function start() {
    if (!BarcodeDetector) return fail('Этот браузер не распознаёт штрихкоды.')
    if (!navigator.mediaDevices?.getUserMedia) return fail('Камера недоступна.')
    try {
      const formats = ['ean_8', 'ean_13', 'upc_a', 'itf']
      const supported = (await BarcodeDetector.getSupportedFormats?.()) ?? formats
      if (stopped) return
      const usable = formats.filter((f) => supported.includes(f))
      if (!usable.length) return fail('Этот браузер не распознаёт штрихкоды на упаковках.')
      detector = new BarcodeDetector({ formats: usable })
      stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' } },
      })
      if (stopped) return stream.getTracks().forEach((track) => track.stop())
      video.srcObject = stream
      const track = stream.getVideoTracks()[0]
      track.addEventListener?.('ended', () => fail('Камера отключилась.'), { once: true })
      await video.play()
      if (stopped) return
      if (track.getCapabilities?.().torch) torch(track)
      next()
    } catch (e) {
      fail(e.name === 'NotAllowedError' ? 'Нет доступа к камере.' : 'Не удалось включить камеру.')
    }
  }
  document.addEventListener('visibilitychange', visibility)
  visibility()
  if (!stopped) start()
  return stop
}
