/* global VERSION, FILES */
// Built by vite.config.js, which fills in VERSION and FILES.
// Only the static app shell is stored. Diary data under /api/ never reaches this cache.
const CACHE = 'gymd-' + VERSION

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(FILES.map((file) => new Request(file, { cache: 'reload' }))))
      .then(() => self.skipWaiting()),
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key))))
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
  if (FILES.includes(url.pathname))
    event.respondWith(
      caches.match(url.pathname, { cacheName: CACHE }).then((stored) => stored || fetch(request)),
    )
})
