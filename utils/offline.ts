// utils/offline.ts
// 把歌單的歌譜、頁面與資料存在這台裝置上，沒有網路時也能看譜（搭配 public/sw.js）
import { Sheet, TeamSetlist } from '@/types'

// 快取名稱需與 public/sw.js 一致
const IMAGE_CACHE = 'sheet-images-v1'
const PAGE_CACHE = 'pages-v1'
const STATIC_CACHE = 'static-v1'

// 超過時刪除最早存的檔案，避免佔用太多空間（歌譜每張約 0.3 MB）
const MAX_IMAGES = 300
const MAX_STATIC_FILES = 400

const LIBRARY_KEY = 'offline_library'
const TEAM_SETLISTS_KEY = 'offline_team_setlists'
const LAST_USER_KEY = 'offline_last_user'

// 開發模式的檔案一直在變，不使用離線功能
export const offlineSupported = () =>
  process.env.NODE_ENV === 'production' && typeof window !== 'undefined' && 'caches' in window && 'serviceWorker' in navigator

// 離線且登入憑證過期時，Supabase 會重試約 30 秒才失敗；沒有網路就立刻放棄，網路很差時最多等 10 秒
export async function failFast<T>(request: PromiseLike<T>): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error('連線逾時')), navigator.onLine ? 10000 : 0)
  })
  try {
    return await Promise.race([request, timeout])
  } finally {
    clearTimeout(timer)
  }
}

// 確認 service worker 已啟用；沒有它，存好的檔案離線時也用不到
export async function waitForServiceWorker() {
  const timeout = new Promise<never>((_, reject) =>
    setTimeout(() => reject(new Error('Service worker is not active')), 15000)
  )
  await Promise.race([navigator.serviceWorker.ready, timeout])
}

async function trimCache(cache: Cache, max: number, keep: Set<string> = new Set()) {
  const extra = (await cache.keys()).filter((request) => !keep.has(request.url))
  const removeCount = extra.length + keep.size - max
  if (removeCount > 0) await Promise.all(extra.slice(0, removeCount).map((request) => cache.delete(request)))
}

// 存歌譜圖片，已存過的略過；回傳沒有存成功的張數
export async function saveImagesOffline(urls: string[]) {
  const cache = await caches.open(IMAGE_CACHE)
  let failed = 0
  let next = 0
  const worker = async () => {
    while (next < urls.length) {
      const url = urls[next++]
      try {
        if (await cache.match(url, { ignoreVary: true })) continue
        const response = await fetch(url)
        if (!response.ok) throw new Error(`HTTP ${response.status}`)
        await cache.put(url, response)
      } catch (err) {
        failed++
        console.error('Failed to save sheet image offline:', url, err)
      }
    }
  }
  await Promise.all(Array.from({ length: 4 }, worker))
  await trimCache(cache, MAX_IMAGES, new Set(urls))
  return failed
}

// 存頁面與它用到的程式、樣式、字型檔
export async function savePageOffline(path: string) {
  const response = await fetch(path)
  // 被轉到登入頁時不存
  if (!response.ok || response.redirected) throw new Error(`Cannot save page ${path}`)

  const html = await response.clone().text()
  const files = Array.from(new Set(html.match(/\/_next\/static\/[^"'\\\s<>)]+/g) ?? []))
    .map((file) => new URL(file.replaceAll('&amp;', '&'), location.origin).href)
    .filter((file) => /\.(js|css|woff2?)(\?|$)/.test(file))

  const cache = await caches.open(STATIC_CACHE)
  await Promise.all(files.map(async (file) => (await cache.match(file, { ignoreVary: true })) || cache.add(file)))
  await trimCache(cache, MAX_STATIC_FILES, new Set(files))
  // 檔案都存好才存頁面，避免離線時開出壞掉的頁面
  await (await caches.open(PAGE_CACHE)).put(path, response)
}

function read<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key)
    return raw ? (JSON.parse(raw) as T) : null
  } catch {
    return null
  }
}

function write(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch (err) {
    console.error(`Failed to save ${key}:`, err)
  }
}

export const readLibrary = () => read<Sheet[]>(LIBRARY_KEY)
export const saveLibrary = (sheets: Sheet[]) => write(LIBRARY_KEY, sheets)

export const readTeamSetlists = () => read<TeamSetlist[]>(TEAM_SETLISTS_KEY)
export const saveTeamSetlists = (setlists: TeamSetlist[]) => write(TEAM_SETLISTS_KEY, setlists)
export const saveTeamSetlist = (setlist: TeamSetlist) =>
  saveTeamSetlists([...(readTeamSetlists() ?? []).filter((item) => item.id !== setlist.id), setlist])

// 離線時登入憑證可能已過期而讀不到帳號，記住最後登入的人才能顯示他的筆記
export const readLastUser = () => read<string>(LAST_USER_KEY)
export const saveLastUser = (userId: string) => write(LAST_USER_KEY, userId)

// 登出時清除，避免下一個使用這台裝置的人看到
export async function clearOfflineData() {
  for (const key of [LIBRARY_KEY, TEAM_SETLISTS_KEY, LAST_USER_KEY]) localStorage.removeItem(key)
  if ('caches' in window) await Promise.all([IMAGE_CACHE, PAGE_CACHE].map((name) => caches.delete(name)))
}
