// What another app has shared with Gymd: src/sw.js puts it into a cache of its own on this phone, the diary takes
// it out once after the sign-in and deletes the cache. It is never sent anywhere by itself.
const SHARED = 'gymd-shared'
const DAY = 24 * 60 * 60 * 1000

const arrived = /[?&]shared(?:=([a-z]+))?/.exec(globalThis.location?.search)
if (arrived) history.replaceState(null, '', location.pathname + location.hash)
// The browser had no service worker to take it.
export const sharedLost = () => arrived?.[1] === 'lost'

const drop = () => globalThis.caches?.delete(SHARED).catch(() => {})
export const forgetShared = drop

// Something waits here for the sign-in.
export async function sharedWaits() {
  try {
    return (await caches.has(SHARED)) && !!(await caches.match('/shared', { cacheName: SHARED }))
  } catch {
    return false
  }
}

const LINK = /https?:\/\/\S+/g
// { text, photo, link } or null. `link` tells that the other app gave only an address.
export async function takeShared(now = Date.now()) {
  try {
    if (!(await caches.has(SHARED))) return null
    const cache = await caches.open(SHARED)
    const note = await (await cache.match('/shared'))?.json()
    const photo = await (await cache.match('/shared-photo'))?.blob()
    await cache.delete('/shared')
    await cache.delete('/shared-photo')
    await drop()
    if (!note || !(now - note.at < DAY)) return null
    const text = [note.title, note.text, note.url].filter(Boolean).join('\n').trim()
    const words = text.replace(LINK, '').replace(/[^\p{L}\p{N}]/gu, '')
    const link = !photo && words.length < 60 && LINK.test(text)
    LINK.lastIndex = 0
    return text || photo ? { text: link ? '' : text.slice(0, 20000), photo: photo ?? null, link } : null
  } catch {
    // A browser without this storage has nothing shared either.
    return null
  }
}
