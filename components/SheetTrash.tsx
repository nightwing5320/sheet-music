'use client'

import { useCallback, useEffect, useState } from 'react'
import { RotateCcw, Trash2 } from 'lucide-react'
import { useToast } from '@/components/Toast'
import { Sheet } from '@/types'
import { createClient } from '@/utils/supabase/client'
import { deleteSheetForever, SHEET_COLUMNS } from '@/utils/sheets'

interface DeletedSheet extends Sheet {
  deleted_at: string
  deleted_by_name: string | null
}

const actionClass =
  'inline-flex items-center gap-1.5 h-[34px] px-3 rounded-[8px] text-[13px] font-medium text-(--text-secondary) bg-transparent border border-(--border-color) cursor-pointer transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed'

// 管理後台的樂譜回收區：還原或永久刪除
export function SheetTrash() {
  const supabase = createClient()
  const toast = useToast()
  const [sheets, setSheets] = useState<DeletedSheet[]>([])
  const [loading, setLoading] = useState(true)
  const [busyId, setBusyId] = useState<number | null>(null)

  const load = useCallback(async () => {
    const { data, error } = await supabase
      .from('sheets')
      .select(`${SHEET_COLUMNS}, deleted_at, deleted_by_name`)
      .not('deleted_at', 'is', null)
      .order('deleted_at', { ascending: false })
    if (error) toast.error('載入回收區失敗：' + error.message)
    else setSheets((data ?? []) as DeletedSheet[])
    setLoading(false)
  }, [supabase, toast])

  useEffect(() => {
    // setState 都在 await 之後執行（規則無法辨識 useCallback 內的 async 流程）
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load()
  }, [load])

  const run = async (sheet: DeletedSheet, action: () => Promise<void>, message: string) => {
    setBusyId(sheet.id)
    try {
      await action()
      setSheets((prev) => prev.filter((item) => item.id !== sheet.id))
      toast.success(message)
    } catch (err) {
      toast.error('操作失敗：' + (err as Error).message)
    } finally {
      setBusyId(null)
    }
  }

  const handleRestore = (sheet: DeletedSheet) =>
    run(
      sheet,
      async () => {
        const { data, error } = await supabase
          .from('sheets')
          .update({ deleted_at: null, deleted_by_name: null })
          .eq('id', sheet.id)
          .select('id')
        if (error) throw error
        if (!data?.length) throw new Error('沒有權限或樂譜已不存在')
      },
      `已還原「${sheet.title}」`
    )

  const handleDeleteForever = (sheet: DeletedSheet) => {
    if (!window.confirm(`確定要永久刪除「${sheet.title}」嗎？歌譜和圖片都無法復原！`)) return
    run(sheet, () => deleteSheetForever(supabase, sheet), `已永久刪除「${sheet.title}」`)
  }

  return (
    <section className="mt-10">
      <div className="flex items-center gap-2 mb-1">
        <Trash2 size={22} className="text-(--text-primary)" />
        <h2 className="m-0 text-[20px] font-bold">樂譜回收區 ({sheets.length})</h2>
      </div>
      <p className="mt-0 mb-4 text-[13px] text-(--text-secondary)">大家刪除的樂譜會先放在這裡，不會自動清除</p>

      {sheets.length === 0 ? (
        <div className="text-center py-8 border border-dashed border-(--border-color) rounded-[12px] text-(--text-secondary)">
          {loading ? '載入中...' : '回收區是空的'}
        </div>
      ) : (
        <div className="flex flex-col gap-2.5">
          {sheets.map((sheet) => (
            <div
              key={sheet.id}
              className="flex items-center flex-wrap gap-3 px-4 py-3 bg-(--card-bg) border border-(--border-color) rounded-[12px]"
            >
              <img
                src={sheet.image_urls?.[0] || sheet.file_url}
                alt=""
                loading="lazy"
                className="w-10 h-13 shrink-0 object-cover object-top rounded-[4px] border border-(--border-color)"
              />
              <div className="flex-1 min-w-[160px]">
                <div className="text-[15px] font-semibold">
                  {sheet.title}
                  {sheet.artist && ` (${sheet.artist})`}
                </div>
                <div className="text-[13px] text-(--text-secondary)">
                  {new Date(sheet.deleted_at).toLocaleDateString('zh-TW')} 由 {sheet.deleted_by_name || '未知使用者'} 刪除
                </div>
              </div>
              <div className="flex gap-2">
                <button
                  onClick={() => handleRestore(sheet)}
                  disabled={busyId !== null}
                  className={`${actionClass} enabled:hover:text-[#059669] enabled:hover:border-[rgba(5,150,105,0.3)] enabled:hover:bg-[rgba(5,150,105,0.05)]`}
                >
                  <RotateCcw size={14} />
                  <span>還原</span>
                </button>
                <button
                  onClick={() => handleDeleteForever(sheet)}
                  disabled={busyId !== null}
                  className={`${actionClass} enabled:hover:text-[#ef4444] enabled:hover:border-[rgba(239,68,68,0.3)] enabled:hover:bg-[rgba(239,68,68,0.05)]`}
                >
                  <Trash2 size={14} />
                  <span>永久刪除</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  )
}
