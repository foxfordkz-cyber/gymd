/* global VERSION, FILES */
// Built by vite.config.js, which fills in VERSION and FILES.
// Only the static app shell is stored. Diary data under /api/ never reaches this cache.
const CACHE = 'gymd-' + VERSION
// Holds the chosen language and nothing else, src/push.js writes it.
const WORDS = 'gymd-words'
// What another app has shared, until the diary takes it out: src/shared.js.
const SHARED = 'gymd-shared'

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
          keys.filter((key) => ![CACHE, WORDS, SHARED].includes(key)).map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  )
})

// «Поделиться» in another app sends a form here. Only this phone sees it: nothing goes on to the server, and the
// page opens as usual. A site could send such a form too, so the diary shows it and never acts on it.
async function share(request) {
  const form = await request.formData()
  const said = (key) => String(form.get(key) ?? '').slice(0, 40000)
  const photo = form.get('photo')
  await caches.delete(SHARED)
  const cache = await caches.open(SHARED)
  const note = { title: said('title'), text: said('text'), url: said('url'), at: Date.now() }
  if (photo?.size && photo.type.startsWith('image/') && photo.size < 30e6)
    await cache.put('/shared-photo', new Response(photo, { headers: { 'Content-Type': photo.type } }))
  await cache.put('/shared', new Response(JSON.stringify(note)))
  return Response.redirect('/?shared', 303)
}

self.addEventListener('fetch', (event) => {
  const { request } = event
  const url = new URL(request.url)
  if (request.method === 'POST' && url.origin === self.location.origin && url.pathname === '/share') {
    event.respondWith(share(request).catch(() => Response.redirect('/?shared=lost', 303)))
    return
  }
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
  if (FILES.includes(url.pathname))
    event.respondWith(
      caches.match(url.pathname, { cacheName: CACHE }).then((stored) => stored || fetch(request)),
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
// The end of a rest behind a dark screen, src/signal.js. The page has left the words here, so they are shown
// at once and without a network. A message that comes much later belongs to something else.
async function rest() {
  try {
    const { until, ...words } = await (await caches.match('/signal', { cacheName: WORDS })).json()
    const late = Date.now() - until
    if (late < -20000 || late > 90000) return null
    await (await caches.open(WORDS)).delete('/signal')
    return [{ ...words, kind: 'rest', loud: { renotify: true, vibrate: [180, 90, 180] } }]
  } catch {
    return null
  }
}
self.addEventListener('push', (event) => {
  event.waitUntil(
    rest()
      .then(async (found) => found ?? reminders())
      .then((list) =>
        Promise.all(
          list.map(({ kind, title, text, lang, loud }) =>
            self.registration.showNotification(title, {
              ...(text && { body: text }),
              ...(lang && { lang }),
              tag: 'gymd-' + kind,
              icon: '/icon-192.png',
              data: { open: kind },
              ...loud,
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
