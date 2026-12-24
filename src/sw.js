/* global VERSION, FILES, LATER */
// Built by vite.config.js, which fills in VERSION, FILES and LATER.
// Only the static app shell is stored. Diary data under /api/ never reaches this cache.
const CACHE = 'gymd-' + VERSION
// Holds the chosen language and nothing else, src/push.js writes it.
const WORDS = 'gymd-words'

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) =>
        // A name under /assets/ belongs to one content for ever, and the open page has just loaded most
        // of these files.
        cache.addAll(
          FILES.map(
            (file) => new Request(file, { cache: file.startsWith('/assets/') ? 'default' : 'reload' }),
          ),
        ),
      )
      .then(() => self.skipWaiting()),
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys.filter((key) => key !== CACHE && key !== WORDS).map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  )
})

self.addEventListener('fetch', (event) => {
  const { request } = event
  const url = new URL(request.url)
  if (request.method !== 'GET' || url.origin !== self.location.origin) return
  if (url.pathname.startsWith('/api/')) return
  // The page itself comes from the network first, so a deploy shows up on the next launch.
  if (request.mode === 'navigate') {
    const fallback = () => caches.match('/', { cacheName: CACHE })
    event.respondWith(
      fetch(request).then(
        async (response) => (response.status >= 500 ? (await fallback()) || response : response),
        fallback,
      ),
    )
    return
  }
  // Files of the second list are large and not needed at once: they are kept after their first use.
  const later = LATER.includes(url.pathname)
  if (later || FILES.includes(url.pathname))
    event.respondWith(
      caches.match(url.pathname, { cacheName: CACHE }).then(async (stored) => {
        if (stored) return stored
        const response = await fetch(request)
        if (later && response.ok) {
          const copy = response.clone()
          event.waitUntil(caches.open(CACHE).then((cache) => cache.put(url.pathname, copy)))
        }
        return response
      }),
    )
})

// A push message is empty. The words come from the Worker, for the person who is signed in here.
// Something must be shown after every push, otherwise the browser writes a text of its own.
const NEUTRAL = { ru: 'Загляни в дневник', kk: 'Күнделікке қарап қой' }
async function reminders() {
  try {
    const response = await fetch('/api/reminder', { cache: 'no-store' })
    const { lang, reminders } = await response.json()
    if (reminders.length) return reminders.map((r) => ({ ...r, lang }))
  } catch {
    // No network or no session.
  }
  const lang = await (await caches.match('/lang', { cacheName: WORDS }))?.text()
  return [{ kind: 'diary', title: 'Gymd', text: NEUTRAL[lang], lang }]
}
self.addEventListener('push', (event) => {
  event.waitUntil(
    reminders().then((list) =>
      Promise.all(
        list.map(({ kind, title, text, lang }) =>
          self.registration.showNotification(title, {
            ...(text && { body: text }),
            ...(lang && { lang }),
            tag: 'gymd-' + kind,
            icon: '/icon-192.png',
            data: { open: kind },
          }),
        ),
      ),
    ),
  )
})
self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const { open } = event.notification.data ?? {}
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(async ([page]) => {
      if (!page) return self.clients.openWindow('/?open=' + open)
      await page.focus()
      page.postMessage({ open })
    }),
  )
})
