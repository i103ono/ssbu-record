const prefix = 'ssbu-' + self.registration.scope + '-'
const name = prefix + version
self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(name).then((cache) => cache.addAll(files)))
})
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key.startsWith(prefix) && key !== name)
            .map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  )
})
self.addEventListener('fetch', (event) => {
  const request = event.request
  if (request.method !== 'GET') return
  const target = new URL(request.url)
  if (!target.href.startsWith(self.registration.scope)) return
  const key = target.origin + target.pathname === self.registration.scope ? './index.html' : request
  event.respondWith(
    caches
      .open(name)
      .then(async (cache) => (await cache.match(key, { ignoreSearch: true })) || fetch(request)),
  )
})
