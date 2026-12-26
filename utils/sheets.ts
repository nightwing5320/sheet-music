// utils/sheets.ts
import type { SupabaseClient } from '@supabase/supabase-js'
import { Sheet } from '@/types'

const BUCKET = 'music-sheets'
export const SHEET_COLUMNS = 'id, title, artist, tempo, file_url, image_urls, created_at'

// 樂譜庫的所有樂譜（不含回收區），新的在前；失敗時丟出錯誤
export async function fetchSheets(supabase: SupabaseClient) {
  const { data, error } = await supabase
    .from('sheets')
    .select(SHEET_COLUMNS)
    .is('deleted_at', null)
    .order('created_at', { ascending: false })
  if (error) throw error
  return (data ?? []) as Sheet[]
}

// 上傳樂譜圖片，依頁面順序回傳公開網址；失敗時丟出錯誤
export async function uploadSheetPages(supabase: SupabaseClient, files: File[]) {
  const urls: string[] = []
  for (const [index, file] of files.entries()) {
    const extension = file.name.split('.').pop()
    const path = `uploads/${Date.now()}_page${index + 1}_${Math.random().toString(36).substring(2, 7)}.${extension}`

    const { error } = await supabase.storage.from(BUCKET).upload(path, file)
    if (error) throw error
    urls.push(supabase.storage.from(BUCKET).getPublicUrl(path).data.publicUrl)
  }
  return urls
}

// 從公開網址取出 Storage 路徑，例如 .../object/public/music-sheets/uploads/a.jpg → uploads/a.jpg
const getStoragePath = (url: string) => {
  const marker = `/object/public/${BUCKET}/`
  const index = url.indexOf(marker)
  return index === -1 ? null : decodeURIComponent(url.slice(index + marker.length))
}

const getUrls = (sheet: Pick<Sheet, 'file_url' | 'image_urls'>) => [sheet.file_url, ...(sheet.image_urls ?? [])]

// 永久刪除樂譜與圖片（僅管理員；略過仍被其他樂譜使用的圖片）
export async function deleteSheetForever(supabase: SupabaseClient, sheet: Sheet) {
  const { data: others, error: othersError } = await supabase
    .from('sheets')
    .select('file_url, image_urls')
    .neq('id', sheet.id)
  if (othersError) throw othersError

  // 沒有權限時不會回傳錯誤，而是刪除 0 筆，因此要確認真的有刪到
  const { data: deleted, error } = await supabase.from('sheets').delete().eq('id', sheet.id).select('id')
  if (error) throw error
  if (!deleted?.length) throw new Error('沒有權限或樂譜已不存在')

  const usedByOthers = new Set((others as Pick<Sheet, 'file_url' | 'image_urls'>[]).flatMap(getUrls))
  const paths = Array.from(new Set(getUrls(sheet)))
    .filter((url) => url && !usedByOthers.has(url))
    .map(getStoragePath)
    .filter((path): path is string => !!path)

  if (paths.length > 0) {
    const { error: storageError } = await supabase.storage.from(BUCKET).remove(paths)
    if (storageError) console.error('Failed to remove sheet images:', storageError)
  }
}
