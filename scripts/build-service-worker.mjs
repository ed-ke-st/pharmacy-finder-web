import { createHash } from 'node:crypto'
import { readFile, readdir, writeFile } from 'node:fs/promises'
import { join, relative, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

const dist = fileURLToPath(new URL('../dist/', import.meta.url))
const files = (await readdir(dist, { recursive: true, withFileTypes: true }))
  .filter((entry) => entry.isFile() && entry.name !== 'sw.js')
  .map(({ parentPath, name }) => relative(dist, join(parentPath, name)))
  .sort()

const worker = `
const cachePrefix = 'pharmacy-finder-'
const cacheName = cachePrefix + '__BUILD_ID__'
const assets = new Set(${JSON.stringify(files.map((file) => '/' + file.split(sep).map(encodeURIComponent).join('/')))})

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(cacheName).then((cache) =>
    cache.addAll([...assets].map((path) => new Request(path, { cache: 'reload' }))),
  ))
})

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys()
    await Promise.all(keys
      .filter((key) => key.startsWith(cachePrefix) && key !== cacheName)
      .map((key) => caches.delete(key)))
    await self.clients.claim()
  })())
})

self.addEventListener('fetch', (event) => {
  const request = event.request
  const url = new URL(request.url)
  if (request.method !== 'GET' || url.origin !== self.location.origin) return

  // Only serve build files. User input and third-party map requests never enter the cache.
  const path = request.mode === 'navigate' && url.pathname === '/' ? '/index.html' : url.pathname
  if (!assets.has(path) || (url.search && request.mode !== 'navigate')) return

  event.respondWith((async () => {
    const cache = await caches.open(cacheName)
    return (await cache.match(path)) ?? fetch(request)
  })())
})
`

// A data-only update must invalidate the cache too, even if the Vite chunks are identical.
const build = createHash('sha256').update(worker)
for (const file of files) build.update(await readFile(join(dist, file)))
await writeFile(join(dist, 'sw.js'), worker.replace('__BUILD_ID__', build.digest('hex')))
