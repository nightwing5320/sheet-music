// utils/sheetPages.ts
import { Sheet } from '@/types'

// 樂譜的所有頁面圖片（舊樂譜只有 file_url）
export const getPages = (sheet: Sheet) =>
  (sheet.image_urls && sheet.image_urls.length > 0) ? sheet.image_urls : [sheet.file_url]
