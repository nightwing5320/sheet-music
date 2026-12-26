// public/sw.js
// 離線看譜：連得上網路時一律用最新內容，連不上才用存在裝置上的版本。
// 歌譜圖片與頁面由 utils/offline.ts 存入，快取名稱需與該檔一致
const IMAGE_CACHE = 'sheet-images-v1'
const PAGE_CACHE = 'pages-v1'
const STATIC_CACHE = 'static-v1'
const CACHES = [IMAGE_CACHE, PAGE_CACHE, STATIC_CACHE]

// 網路很慢時，等這麼久就先顯示存好的頁面
const PAGE_TIMEOUT_MS = 5000

const OFFLINE_HTML = `<!doctype html><html lang="zh-TW"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>目前沒有網路</title>
<body style="font-family:-apple-system,sans-serif;text-align:center;padding:20vh 24px;background:#f4f5f7;color:#1e293b">
<h1 style="font-size:22px">目前沒有網路</h1><p>這個頁面沒有存在這台裝置上</p>
<p><a href="/" style="color:#2563eb">回樂譜庫</a></p></body></html>`

self.addEventListener('install', () => self.skipWaiting())

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((names) => Promise.all(names.filter((name) => !CACHES.includes(name)).map((name) => caches.delete(name))))
      .then(() => self.clients.claim())
  )
})

async function respondWithPage(request) {
  const cached = await (await caches.open(PAGE_CACHE)).match(request, { ignoreSearch: true, ignoreVary: true })
  const network = fetch(request)
  if (!cached) {
    return network.catch(
      () => new Response(OFFLINE_HTML, { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8' } })
    )
  }
  const timeout = new Promise((resolve) => setTimeout(() => resolve(cached), PAGE_TIMEOUT_MS))
  // 伺服器暫時出錯（5xx）時也用存好的頁面
  const page = network.then((response) => (response.status >= 500 ? cached : response)).catch(() => cached)
  return Promise.race([page, timeout])
}

// 檔名含內容雜湊或不會重複使用，存過就可以直接用
async function cacheFirst(request, cacheName, save) {
  const cache = await caches.open(cacheName)
  const cached = await cache.match(request.url, { ignoreVary: true })
  if (cached) return cached
  const response = await fetch(request)
  if (save && response.ok) await cache.put(request.url, response.clone()).catch(() => {})
  return response
}

self.addEventListener('fetch', (event) => {
  const { request } = event
  if (request.method !== 'GET') return
  const url = new URL(request.url)

  if (url.pathname.includes('/storage/v1/object/public/music-sheets/')) {
    event.respondWith(cacheFirst(request, IMAGE_CACHE, false))
  } else if (url.origin !== self.location.origin) {
    return
  } else if (request.mode === 'navigate') {
    event.respondWith(respondWithPage(request))
  } else if (url.pathname.startsWith('/_next/static/')) {
    event.respondWith(cacheFirst(request, STATIC_CACHE, true))
  }
})
