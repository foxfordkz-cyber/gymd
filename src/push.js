// Permission to notify belongs to this phone, the reminders themselves to the person.
import { iso, recall, remember } from './day.js'
import { lang } from './lang.js'

// A tap on a reminder opens the site with its kind in the address. It counts once, also when the
// person has to sign in first.
let opened = /[?&]open=([a-z]+)/.exec(globalThis.location?.search)?.[1] ?? null
if (opened) history.replaceState(null, '', location.pathname + location.hash)
export function tapped() {
  const kind = opened
  opened = null
  return kind
}

const iPhone = () => /iPhone|iPad|iPod/.test(navigator.userAgent)
const zone = () => Intl.DateTimeFormat().resolvedOptions().timeZone
// The person who said yes on this phone. Nobody else is signed up by it, not even after signing in here.
const yes = (id) => 'push-' + id

const registration = async () => {
  if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window))
    return null
  return (await navigator.serviceWorker.getRegistration()) ?? null
}

const encode = (buffer) =>
  btoa(String.fromCharCode(...new Uint8Array(buffer)))
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replaceAll('=', '')

// 'on', 'off' or what stands in the way: 'icon' for an iPhone, which can do it only from its home screen
// and since iOS 16.4, 'missing' for another browser that cannot, and 'refused'.
export async function phoneState(api, id) {
  if (!(await registration())) return iPhone() ? 'icon' : 'missing'
  if (Notification.permission === 'denied') return 'refused'
  if (Notification.permission !== 'granted' || !recall(yes(id), null)) return 'off'
  return (await api('device')).on ? 'on' : 'off'
}

// The service worker shows a text without a network too, it cannot read the settings of the page.
const keepLanguage = () =>
  caches
    .open('gymd-words')
    .then((cache) => cache.put('/lang', new Response(lang)))
    .catch(() => {})

async function register(api, id, key) {
  const { pushManager } = await navigator.serviceWorker.ready
  let address = await pushManager.getSubscription()
  const known = address?.options?.applicationServerKey
  // The owner of the site has made a new key: an old address would no longer work.
  if (known && encode(known) !== key) {
    await address.unsubscribe()
    address = null
  }
  address ??= await pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key })
  await api('device', { endpoint: address.endpoint, lang, zone: zone() }, 'PUT')
  await keepLanguage()
  remember(yes(id), [iso(), lang, zone(), key])
}

// Called by a tap, the browser asks only then.
export async function allow(api, id, key) {
  const answer = await Notification.requestPermission()
  if (answer !== 'granted') return answer === 'denied' ? 'refused' : 'off'
  await register(api, id, key)
  return 'on'
}

async function unsubscribe() {
  const address = await (await registration())?.pushManager.getSubscription()
  await address?.unsubscribe()
}

export async function forbid(api, id) {
  await api('device', {}, 'DELETE')
  remember(yes(id), null)
  await unsubscribe().catch(() => {})
}

// After signing out. The Worker has already dropped the phone together with the session.
export function leave(id) {
  if (!recall(yes(id), null)) return
  remember(yes(id), null)
  unsubscribe().catch(() => {})
}

// Once a day, and at once after a change of language, zone, key or session. An address can expire.
export async function keep(api, id, key) {
  const said = recall(yes(id), null)
  if (!said || !key || !(await registration()) || Notification.permission !== 'granted') return
  if (said.join() === [iso(), lang, zone(), key].join() && (await api('device')).on) return
  await register(api, id, key)
}
