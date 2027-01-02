// utils/searchText.ts
import { toHalfWidth } from '@/utils/halfWidth'

// 搜尋與比對用的文字：不分全形半形、大小寫，也不分「你」與「祢」
export const toSearchText = (text: string) => toHalfWidth(text).toLowerCase().replaceAll('祢', '你')
