'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { createClient } from '@/utils/supabase/client'
import { useToast } from '@/components/Toast'
import {
  formPageClass,
  backLinkClass,
  pageTitleRowClass,
  pageTitleClass,
  labelClass,
  inputClass,
  selectClass,
  submitButtonClass,
} from '@/utils/ui'
import { SheetFilePicker } from '@/components/SheetFilePicker'
import { uploadSheetPages } from '@/utils/sheets'
import { toHalfWidth } from '@/utils/halfWidth'
import { 
  ArrowLeft, 
  PlusCircle, 
  Upload
} from 'lucide-react'

export default function UploadPage() {
  const router = useRouter()
  const toast = useToast()
  const supabase = createClient()
  const [title, setTitle] = useState('')
  const [keyName, setKeyName] = useState('')
  const [tempo, setTempo] = useState<string>('')
  const [files, setFiles] = useState<File[]>([])
  const [uploading, setUploading] = useState(false)
  const [processing, setProcessing] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (files.length === 0 || !title) {
      toast.info('請填寫樂譜名稱並至少選擇一張樂譜圖片或 PDF！')
      return
    }

    try {
      setUploading(true)
      const uploadedUrls = await uploadSheetPages(supabase, files)

      const { error: dbError } = await supabase
        .from('sheets')
        .insert([{ 
          title, 
          artist: toHalfWidth(keyName), // 調性統一存成半形
          tempo: tempo || null,
          file_url: uploadedUrls[0], 
          image_urls: uploadedUrls 
        }])

      if (dbError) throw dbError

      toast.success('樂譜上傳成功！')
      router.push('/')
      router.refresh()
    } catch (error) {
      toast.error('上傳失敗：' + ((error as Error).message || '未知錯誤'))
    } finally {
      setUploading(false)
    }
  }

  return (
    <main className={formPageClass}>
      {/* 返回樂譜庫按鈕 */}
      <Link href="/" className={backLinkClass}>
        <ArrowLeft size={16} />
        <span>返回樂譜庫</span>
      </Link>

      {/* 頁面標題 */}
      <div className={pageTitleRowClass}>
        <PlusCircle size={26} className="text-(--text-primary)" />
        <h1 className={pageTitleClass}>新增樂譜</h1>
      </div>

      <form onSubmit={handleSubmit} className="flex flex-col gap-5">
        {/* 樂譜名稱 */}
        <div>
          <label className={labelClass}>
            樂譜名稱 *
          </label>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
            placeholder="例如：主我在此敬拜"
            className={`${inputClass} text-[15px]`}
          />
        </div>

        {/* 調性 */}
        <div>
          <label className={labelClass}>
            調性 (Key)
          </label>
          <input
            type="text"
            value={keyName}
            onChange={(e) => setKeyName(e.target.value)}
            placeholder="例如：C, G, D, Am"
            className={`${inputClass} text-[15px]`}
          />
        </div>

        {/* 速度分類 */}
        <div>
          <label className={labelClass}>
            速度分類
          </label>
          <select
            value={tempo}
            onChange={(e) => setTempo(e.target.value)}
            className={`${selectClass} text-[15px]`}
          >
            <option value="">未分類</option>
            <option value="fast">快歌</option>
            <option value="slow">慢歌</option>
          </select>
        </div>

        {/* 上傳區域 */}
        <div>
          <label className={labelClass}>
            樂譜圖片 / PDF *
          </label>
          <SheetFilePicker
            required
            onBusyChange={setProcessing}
            onChange={(pages, pdfName) => {
              setFiles(pages)
              // 尚未填寫名稱時，以 PDF 檔名作為預設樂譜名稱
              if (pdfName) setTitle((prev) => prev || pdfName)
            }}
          />
        </div>

        {/* 提交按鈕 */}
        <button
          type="submit"
          disabled={uploading || processing}
          className={`${submitButtonClass} mt-2.5 shadow-[0_2px_8px_rgba(0,0,0,0.08)]`}
        >
          <Upload size={18} />
          <span>{uploading ? `上傳中 (${files.length} 頁)...` : '確認上傳'}</span>
        </button>
      </form>
    </main>
  )
}
