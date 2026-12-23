'use client'

import { useState } from 'react'

interface SongNoteInputProps {
  songTitle: string
  value: string
  onSave: (note: string) => void
}

// 歌曲列中間空白處的備註欄（個人與團隊歌單共用）：平常只有底線，輸入時才顯示外框；離開欄位或按 Enter 時儲存，手機上自成一行
export function SongNoteInput({ songTitle, value, onSave }: SongNoteInputProps) {
  // 輸入中的內容；null 表示沒有未儲存的修改，直接顯示 value
  const [draft, setDraft] = useState<string | null>(null)

  const handleBlur = () => {
    if (draft === null) return
    const note = draft.trim()
    if (note !== value) onSave(note)
    setDraft(null)
  }

  return (
    <label className="flex flex-1 min-w-0 items-baseline max-sm:order-last max-sm:basis-full text-[14px] max-sm:text-[16px] leading-snug text-(--text-secondary)">
      <span className="shrink-0">備註：</span>
      {/* globals.css 強制輸入框白底黑字，未輸入時以 ! 覆蓋，讓備註融入各主題的背景 */}
      <textarea
        rows={1}
        maxLength={200}
        value={draft ?? value}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={handleBlur}
        onKeyDown={(e) => {
          // 注音等輸入法選字時的 Enter 不算送出
          if (e.key !== 'Enter' || e.nativeEvent.isComposing || e.keyCode === 229) return
          e.preventDefault()
          e.currentTarget.blur()
        }}
        aria-label={`${songTitle} 的備註`}
        className="flex-1 min-w-0 field-sizing-content resize-none box-border px-2 py-1 border border-transparent border-b-(--text-secondary) not-focus:bg-transparent! not-focus:text-(--text-primary)! text-[length:inherit] leading-snug outline-none focus:rounded-[8px] focus:border-[#2563eb]"
      />
    </label>
  )
}
