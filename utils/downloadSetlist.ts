// utils/downloadSetlist.ts
import { Sheet } from '@/types'
import { createZip, ZipEntry } from '@/utils/createZip'
import { getPages } from '@/utils/sheetPages'

const CONCURRENT_DOWNLOADS = 4

const EXTENSIONS: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/gif': 'gif',
  'image/webp': 'webp',
}

// 移除檔名不允許的字元，例如「11/1 聚會歌單」→「11-1 聚會歌單」
const safeFileName = (name: string) => name.replace(/[\\/:*?"<>|\u0000-\u001f]/g, '-').trim()

// 下載歌單所有歌譜圖片並存成一個 ZIP，檔名依歌單順序編號；回傳沒有下載成功的歌名
export async function downloadSetlist(
  sheets: Sheet[],
  name: string,
  onProgress: (done: number, total: number) => void
) {
  const digits = Math.max(2, String(sheets.length).length)
  const pages = sheets.flatMap((sheet, index) => {
    const urls = getPages(sheet)
    const key = sheet.artist?.trim()
    const base = `${String(index + 1).padStart(digits, '0')} ${sheet.title}${key ? ` (${key})` : ''}`
    return urls.map((url, page) => ({
      url,
      title: sheet.title,
      name: safeFileName(urls.length > 1 ? `${base}-${page + 1}` : base),
    }))
  })

  const entries: (ZipEntry | null)[] = pages.map(() => null)
  let next = 0
  let done = 0
  onProgress(0, pages.length)

  const worker = async () => {
    while (next < pages.length) {
      const i = next++
      try {
        const response = await fetch(pages[i].url)
        if (!response.ok) throw new Error(`HTTP ${response.status}`)
        const type = response.headers.get('content-type')?.split(';')[0] ?? ''
        entries[i] = {
          name: `${pages[i].name}.${EXTENSIONS[type] ?? 'jpg'}`,
          data: new Uint8Array(await response.arrayBuffer()),
        }
      } catch (err) {
        console.error('Failed to download sheet image:', pages[i].url, err)
      }
      onProgress(++done, pages.length)
    }
  }
  await Promise.all(Array.from({ length: CONCURRENT_DOWNLOADS }, worker))

  const downloaded = entries.filter((entry): entry is ZipEntry => entry !== null)
  if (downloaded.length === 0) throw new Error('無法取得歌譜圖片，請檢查網路後再試一次')

  const url = URL.createObjectURL(createZip(downloaded))
  const link = document.createElement('a')
  link.href = url
  link.download = `${safeFileName(name) || '歌單'}.zip`
  document.body.appendChild(link)
  link.click()
  link.remove()
  // 部分瀏覽器（iPad Safari）會先詢問是否下載，晚一點才釋放
  setTimeout(() => URL.revokeObjectURL(url), 60_000)

  return Array.from(new Set(pages.filter((_, i) => !entries[i]).map((page) => page.title)))
}
