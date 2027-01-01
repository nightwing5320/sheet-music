'use client'

import { useState } from 'react'
import { Download } from 'lucide-react'
import { useToast } from '@/components/Toast'
import { Sheet } from '@/types'
import { downloadSetlist } from '@/utils/downloadSetlist'

interface DownloadSetlistButtonProps {
  sheets: Sheet[]
  name: string // 下載檔名（不含 .zip）
}

// 一次下載歌單中所有歌譜圖片（個人與團隊歌單共用）
export function DownloadSetlistButton({ sheets, name }: DownloadSetlistButtonProps) {
  const toast = useToast()
  // 下載進度，例如「3/8」；null 表示沒有在下載
  const [progress, setProgress] = useState<string | null>(null)

  const handleDownload = async () => {
    try {
      const failed = await downloadSetlist(sheets, name, (done, total) => setProgress(`${done}/${total}`))
      if (failed.length > 0) toast.error(`已下載，但這些歌的圖片不完整：${failed.join('、')}`, 8000)
      else toast.success('已下載歌單的所有歌譜')
    } catch (err) {
      toast.error('下載失敗：' + (err as Error).message)
    } finally {
      setProgress(null)
    }
  }

  return (
    <button
      type="button"
      onClick={handleDownload}
      disabled={progress !== null || sheets.length === 0}
      className="inline-flex items-center gap-1.5 h-[34px] px-3 rounded-[8px] text-[13px] font-medium text-(--text-secondary) bg-transparent border border-(--border-color) cursor-pointer transition-all duration-200 enabled:hover:text-[#2563eb] enabled:hover:border-[rgba(37,99,235,0.3)] enabled:hover:bg-[rgba(37,99,235,0.05)] disabled:opacity-60 disabled:cursor-not-allowed"
    >
      <Download size={14} />
      <span>{progress === null ? '下載.zip檔' : `下載中 ${progress}`}</span>
    </button>
  )
}
