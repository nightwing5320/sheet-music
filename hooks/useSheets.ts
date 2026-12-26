// hooks/useSheets.ts
'use client'

import { useCallback, useEffect, useState } from 'react'
import type { SupabaseClient } from '@supabase/supabase-js'
import { Sheet } from '@/types'
import { failFast, readLibrary, saveLibrary } from '@/utils/offline'
import { fetchSheets } from '@/utils/sheets'
import { getMyName } from '@/utils/teamSetlists'

// 樂譜庫資料：載入全部樂譜、將樂譜移到回收區
export function useSheets(supabase: SupabaseClient) {
  const [sheets, setSheets] = useState<Sheet[]>([])
  const [loading, setLoading] = useState(true)
  const [loadFailed, setLoadFailed] = useState(false)

  const reload = useCallback(async () => {
    try {
      const data = await failFast(fetchSheets(supabase))
      setSheets(data)
      setLoadFailed(false)
      saveLibrary(data)
    } catch (err) {
      console.error('Error fetching sheets:', err)
      // 連不上時先顯示上次載入的樂譜庫
      setSheets((prev) => (prev.length > 0 ? prev : readLibrary() ?? []))
      setLoadFailed(true)
    } finally {
      setLoading(false)
    }
  }, [supabase])

  useEffect(() => {
    // setState 都在 await 之後執行（規則無法辨識 useCallback 內的 async 流程）
    // eslint-disable-next-line react-hooks/set-state-in-effect
    reload()
  }, [reload])

  // 移到回收區（管理員可在後台還原）；失敗時會丟出錯誤，由呼叫端顯示提示
  const deleteSheet = async (id: number) => {
    const { data, error } = await supabase
      .from('sheets')
      .update({ deleted_at: new Date().toISOString(), deleted_by_name: await getMyName(supabase) })
      .eq('id', id)
      .select('id')
    if (error) throw error
    if (!data?.length) throw new Error('沒有權限或樂譜已不存在')

    setSheets((prev) => prev.filter((sheet) => sheet.id !== id))
  }

  return { sheets, loading, loadFailed, reload, deleteSheet }
}
