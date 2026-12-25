// The end of a rest with the screen off. A phone stops the scripts of a page behind a locked screen, and no
// browser lets a page ask for a notification at a later moment (docs/api.md, "Rest behind a locked screen"). So
// the page counts while it is seen. When it is hidden it leaves the words on the phone, tells the Worker how many
// seconds are left, and an empty push message wakes the service worker in time.
import { recall, remember } from './day.js'
import { lang, t } from './lang.js'

export const REST = ['Отдых окончен', 'Пора к следующему подходу.']
export const TIME = ['Время вышло', 'Загляни в тренировку.']
const CACHE = 'gymd-words'
const NOTE = '/signal'

// Who is signed in: { api, id, pushKey }. Without a key the site sends nothing.
export let phone = null
export const listen = (next) => (phone = next)

const wish = 'rest-signal'
export const wanted = () => recall(wish, true)
export const want = (on) => remember(wish, on)
const allowed = () =>
  !!phone?.pushKey &&
  globalThis.Notification?.permission === 'granted' &&
  !!recall('push-' + phone.id, null)
// True when a rest that ends behind a dark screen will be heard.
export const reaches = () => allowed() && wanted()

// `keepalive` lets the request leave although the page goes to sleep right now.
const tell = (seconds) =>
  fetch('/api/signal', {
    method: 'PUT',
    keepalive: true,
    headers: { 'Content-Type': 'application/json', 'X-Gymd-Account': phone.id },
    body: JSON.stringify({ seconds }),
  }).then(({ status }) => {
    // The Worker does not know this phone any more. The next rest says so on the screen.
    if (status === 409) remember('push-' + phone.id, null)
  })

let asked = false
export function away(until, [title, text]) {
  const seconds = Math.round((until - Date.now()) / 1000)
  if (seconds < 1 || !reaches()) return
  asked = true
  const note = { until, title: t(title), text: t(text), lang }
  caches
    .open(CACHE)
    .then((cache) => cache.put(NOTE, new Response(JSON.stringify(note))))
    .catch(() => {})
  tell(seconds).catch(() => {})
}
// The page is seen again and counts by itself.
export function back() {
  if (!asked) return
  asked = false
  tell(0).catch(() => {})
  navigator.serviceWorker
    ?.getRegistration()
    .then((worker) => worker?.getNotifications({ tag: 'gymd-rest' }))
    .then((list) => list?.forEach((one) => one.close()))
    .catch(() => {})
}
