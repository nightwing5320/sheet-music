// hooks/useOfflineSheets.ts
'use client'

import { useEffect, useState } from 'react'
import { Sheet } from '@/types'
import { offlineSupported, saveImagesOffline, savePageOffline, waitForServiceWorker } from '@/utils/offline'
import { getPages } from '@/utils/sheetPages'

export type OfflineStatus = 'saving' | 'ready' | 'failed' | null

// 自動把歌單的歌譜與這個頁面存在裝置上；null 表示沒有歌曲或不支援
export function useOfflineSheets(sheets: Sheet[], path: string, enabled = true): OfflineStatus {
  const [result, setResult] = useState<{ key: string; status: OfflineStatus } | null>(null)
  const key = enabled ? sheets.flatMap(getPages).join('\n') : ''

  useEffect(() => {
    if (!enabled || !offlineSupported()) return
    let cancelled = false

    const save = async () => {
      try {
        const [failed] = await Promise.all([
          saveImagesOffline(key ? key.split('\n') : []),
          savePageOffline(path),
          waitForServiceWorker(),
        ])
        if (!cancelled) setResult({ key, status: failed > 0 ? 'failed' : 'ready' })
      } catch (err) {
        console.error('Failed to save for offline use:', err)
        if (!cancelled) setResult({ key, status: 'failed' })
      }
    }

    // 沒有網路時不重存；先前存好的仍可使用，恢復連線後再補存
    if (navigator.onLine) save()
    window.addEventListener('online', save)
    return () => {
      cancelled = true
      window.removeEventListener('online', save)
    }
  }, [key, path, enabled])

  if (!key || !result) return null
  return result.key === key ? result.status : 'saving'
}
