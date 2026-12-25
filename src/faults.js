import { ERRORS, REQUEST } from './faultWords.js'

// Faults of the site itself. Only the kind, the screen, the version and the browser leave the phone, each fault
// once until the page is opened anew. No words, no records, no name.
const told = new Set()
let screen = null
// The screen that is drawn now. Without one (the demo, the first page) nothing is sent.
export const at = (name) => {
  screen = name
}

export const version = () => document.querySelector('meta[name=version]')?.content ?? 'dev'

const BROWSERS = [
  ['Yandex', /YaBrowser\/(\d+)/],
  ['Samsung', /SamsungBrowser\/(\d+)/],
  ['Opera', /OPR\/(\d+)/],
  ['Edge', /Edg\w*\/(\d+)/],
  ['Firefox', /(?:Firefox|FxiOS)\/(\d+)/],
  ['Chrome', /(?:Chrome|CriOS)\/(\d+)/],
  ['Safari', /Version\/(\d+).*Safari/],
  ['Safari', /AppleWebKit/],
]
const SYSTEMS = [
  ['Android', /Android (\d+)/],
  ['iOS', /(?:iPhone|CPU) OS (\d+)/],
  ['iOS', /iPhone|iPad/],
  ['Windows', /Windows/],
  ['macOS', /Mac OS/],
  ['Linux', /Linux/],
]
export function browser(agent = navigator.userAgent) {
  const find = (list, other) => {
    for (const [name, sign] of list) {
      const found = sign.exec(agent)
      if (found) return found[1] ? `${name} ${found[1]}` : name
    }
    return other
  }
  return find(BROWSERS, 'Browser') + ', ' + find(SYSTEMS, 'System')
}

export function fault(kind) {
  const key = kind + ' ' + screen
  if (!screen || told.has(key) || told.size >= 10) return
  told.add(key)
  fetch('/api/faults', {
    method: 'POST',
    keepalive: true,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ kind, screen, version: version(), browser: browser() }),
  }).catch(() => {})
}
export const broken = (error) => fault(ERRORS.includes(error?.name) ? error.name : 'Error')

// The server broke or sent something that is no answer. A refusal in words is no fault.
export function badAnswer(method, path, status) {
  const kind = `${method} ${path.split(/[/?]/)[0]} ${status}`
  if (REQUEST.test(kind)) fault(kind)
}

// What no screen has caught. A request that was refused carries its answer to the person already, and an
// extension of the browser is not the site.
const ours = (error) => error instanceof Error && !error.offline && !error.status
export function listen() {
  window.addEventListener('error', ({ error, filename }) => {
    if (ours(error) && (!filename || filename.startsWith(location.origin))) broken(error)
  })
  window.addEventListener('unhandledrejection', ({ reason }) => {
    if (ours(reason) && reason.name !== 'AbortError') broken(reason)
  })
}
