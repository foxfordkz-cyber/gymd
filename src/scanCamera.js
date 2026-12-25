import { validCode } from './barcode.js'

// A single owner for the stream, including a permission prompt that outlives the sheet.
// `reader` loads our own reader of codes for browsers that have none, src/packReader.js.
export function scanCamera(video, { read, unavailable, torch, reader }, host = globalThis) {
  const { document, navigator, BarcodeDetector } = host
  let stopped = false
  let stream, detector, frame, previous, time
  let own = false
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
      // A phone without Google services has a detector that only fails.
      if (own || !(await useOwn().catch(() => false)))
        return fail('Камере не удалось прочитать штрихкод.')
      if (!stopped) next()
      return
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
  // The detector of the browser, if it has one and it knows the codes of packages.
  async function useTheirs() {
    if (!BarcodeDetector) return false
    const formats = ['ean_8', 'ean_13', 'upc_a', 'itf']
    const supported = (await BarcodeDetector.getSupportedFormats?.()) ?? formats
    const usable = formats.filter((f) => supported.includes(f))
    if (usable.length) detector = new BarcodeDetector({ formats: usable })
    return usable.length > 0
  }
  async function useOwn() {
    if (!reader) return false
    const { default: PackReader } = await reader()
    detector = new PackReader()
    return (own = true)
  }
  async function start() {
    if (!navigator.mediaDevices?.getUserMedia) return fail('Камера недоступна.')
    try {
      if (!(await useTheirs()) && !(await useOwn())) return fail('Этот браузер не распознаёт штрихкоды.')
    } catch {
      return fail('Сканер не загрузился. Проверь интернет или впиши цифры.')
    }
    if (stopped) return
    try {
      // Every bar needs a few points of the picture, also when the phone is held at a distance.
      const size = own && { width: { ideal: 1920 }, height: { ideal: 1080 } }
      stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' }, ...size },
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
