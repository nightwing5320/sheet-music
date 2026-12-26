// hooks/useSetlist.ts
'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import type { SupabaseClient } from '@supabase/supabase-js'
import { Sheet } from '@/types'
import { failFast, readLastUser, saveLastUser } from '@/utils/offline'
import { SHEET_COLUMNS } from '@/utils/sheets'

const STORAGE_KEY = 'worship_setlist'
// 有修改還沒存到雲端時，記錄是哪個帳號的，下次連上後補存
const UNSYNCED_KEY = 'worship_setlist_unsynced'

// 個人歌單：本機暫存 + 雲端（profiles.setlist）跨裝置同步
export function useSetlist(supabase: SupabaseClient) {
  const [setlist, setSetlist] = useState<Sheet[]>([])

  // 雲端歌單載入完成前不回寫，避免頁面初次載入時用空歌單覆蓋雲端資料
  const setlistLoadedRef = useRef(false)
  // 使用者是否改過歌單（用來區分載入時的更新）
  const editedRef = useRef(false)
  const currentSetlistRef = useRef<Sheet[]>([])
  // 雲端歌單載入失敗（不是還在載入）時，才以這台裝置的修改為準
  const loadFailedRef = useRef(false)
  const [syncFailed, setSyncFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const retrySync = useCallback(() => setAttempt((prev) => prev + 1), [])

  useEffect(() => {
    // 歌單存的是樂譜複本：對照樂譜庫，移除已刪除的樂譜並更新名稱、調性等資料
    const refreshSetlist = async (saved: Sheet[]) => {
      const savedIds = saved.map((sheet) => sheet.id)
      if (savedIds.length === 0) return

      const { data, error } = await supabase
        .from('sheets')
        .select(SHEET_COLUMNS)
        .is('deleted_at', null)
        .in('id', savedIds)

      if (error) {
        console.error('Failed to refresh setlist:', error)
        return
      }

      const latest = new Map((data as Sheet[]).map((sheet) => [sheet.id, sheet]))
      // 載入期間才加入的歌曲不在 savedIds 內，維持原樣
      setSetlist((prev) =>
        prev.flatMap((sheet) => {
          if (!savedIds.includes(sheet.id)) return [sheet]
          const current = latest.get(sheet.id)
          // 備註只存在歌單複本中，更新樂譜資料時要保留
          return current ? [{ ...current, note: sheet.note }] : []
        })
      )
    }

    const fetchCloudSetlist = async () => {
      try {
        const { data: { user }, error: userError } = await failFast(supabase.auth.getUser())
        if (userError) throw userError
        if (!user) return
        saveLastUser(user.id)

        const { data: profile, error: profileError } = await supabase
          .from('profiles')
          .select('setlist')
          .eq('id', user.id)
          .single()
        if (profileError) throw profileError

        // 上次有修改沒存到雲端：以這台裝置的歌單為準，接著由下方的同步存上去
        if (localStorage.getItem(UNSYNCED_KEY) === user.id) {
          const local = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]') as Sheet[]
          setlistLoadedRef.current = true
          setSetlist([...local])
          await refreshSetlist(local)
          return
        }

        if (profile) {
          setSyncFailed(false)
          if (profile.setlist && Array.isArray(profile.setlist)) {
            setSetlist(profile.setlist)
            localStorage.setItem(STORAGE_KEY, JSON.stringify(profile.setlist))
          }

          setlistLoadedRef.current = true

          if (profile.setlist && Array.isArray(profile.setlist)) await refreshSetlist(profile.setlist)
        }
      } catch (err) {
        console.error('Error fetching cloud setlist:', err)
        loadFailedRef.current = true
        // 等待連線期間已經改過歌單：把修改留在這台裝置
        const userId = readLastUser()
        if (editedRef.current && userId) {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(currentSetlistRef.current))
          localStorage.setItem(UNSYNCED_KEY, userId)
        }
        setSyncFailed(true)
      }
    }

    fetchCloudSetlist()

    // 先顯示本機暫存的歌單，雲端資料載入後會覆蓋。
    // 歌單數量會顯示在 Header，必須在 hydration 後才讀 localStorage，否則伺服器與瀏覽器渲染結果不一致
    const savedSetlist = localStorage.getItem(STORAGE_KEY)
    if (savedSetlist) {
      try {
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setSetlist(JSON.parse(savedSetlist))
      } catch (e) {
        console.error('Failed to load local setlist', e)
      }
    }
  }, [supabase, attempt])

  // 恢復連線時自動重試
  useEffect(() => {
    if (!syncFailed) return
    window.addEventListener('online', retrySync)
    return () => window.removeEventListener('online', retrySync)
  }, [syncFailed, retrySync])

  useEffect(() => {
    currentSetlistRef.current = setlist
    if (!setlistLoadedRef.current) {
      // 還沒連上雲端：修改先存在這台裝置，連上後補存
      const userId = readLastUser()
      if (loadFailedRef.current && editedRef.current && userId) {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(setlist))
        localStorage.setItem(UNSYNCED_KEY, userId)
      }
      return
    }

    localStorage.setItem(STORAGE_KEY, JSON.stringify(setlist))

    const syncSetlistToCloud = async () => {
      try {
        const { data: { user }, error: userError } = await supabase.auth.getUser()
        if (userError) throw userError
        if (!user) return

        const { error } = await supabase
          .from('profiles')
          .update({ setlist })
          .eq('id', user.id)
        if (error) throw error

        // 存檔期間又有新修改時，由較新的那次同步負責清除
        if (currentSetlistRef.current === setlist) {
          localStorage.removeItem(UNSYNCED_KEY)
          setSyncFailed(false)
        }
      } catch (err) {
        console.error('Failed to sync setlist to cloud:', err)
        const userId = readLastUser()
        if (userId) localStorage.setItem(UNSYNCED_KEY, userId)
        setSyncFailed(true)
      }
    }

    syncSetlistToCloud()
  }, [setlist, supabase])

  const isInSetlist = (id: number) => setlist.some((item) => item.id === id)

  const editSetlist = (change: (prev: Sheet[]) => Sheet[]) => {
    editedRef.current = true
    setSetlist(change)
  }

  // 已在歌單中時回傳 false
  const addToSetlist = (sheet: Sheet) => {
    if (isInSetlist(sheet.id)) return false
    editSetlist((prev) => [...prev, sheet])
    return true
  }

  const removeFromSetlist = (id: number) => {
    editSetlist((prev) => prev.filter((sheet) => sheet.id !== id))
  }

  const updateSetlistNote = (id: number, note: string) => {
    editSetlist((prev) => prev.map((sheet) => (sheet.id === id ? { ...sheet, note: note || undefined } : sheet)))
  }

  const moveSetlistTrack = (index: number, direction: 'up' | 'down') => {
    const newSetlist = [...setlist]
    const targetIndex = direction === 'up' ? index - 1 : index + 1
    if (targetIndex < 0 || targetIndex >= newSetlist.length) return
    const temp = newSetlist[index]
    newSetlist[index] = newSetlist[targetIndex]
    newSetlist[targetIndex] = temp
    editSetlist(() => newSetlist)
  }

  const clearSetlist = () => {
    if (setlist.length === 0) return
    if (window.confirm('確定要清除個人歌單嗎？')) editSetlist(() => [])
  }

  return { setlist, isInSetlist, addToSetlist, removeFromSetlist, updateSetlistNote, moveSetlistTrack, clearSetlist, syncFailed, retrySync }
}
