'use client'

import { useState } from 'react'
import { Layers, Loader2, UploadCloud } from 'lucide-react'
import { useToast } from '@/components/Toast'
import { compressImage } from '@/utils/compressImage'
import { isPdfFile, pdfToImages } from '@/utils/pdfToImages'

interface SheetFilePickerProps {
  // 處理完成後的每一頁圖片；選到 PDF 時附上檔名（不含 .pdf）
  onChange: (pages: File[], pdfName?: string) => void
  onBusyChange: (busy: boolean) => void
  required?: boolean
}

// 選擇樂譜圖片或 PDF：PDF 拆成每頁圖片、圖片先縮小，並顯示預覽（上傳與編輯頁共用）
export function SheetFilePicker({ onChange, onBusyChange, required = false }: SheetFilePickerProps) {
  const toast = useToast()
  const [previewUrls, setPreviewUrls] = useState<string[]>([])
  // PDF 轉換或圖片壓縮進度，例如「轉換 PDF 中 (2/5)…」；null 表示未在處理
  const [convertingText, setConvertingText] = useState<string | null>(null)

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFiles = Array.from(e.target.files || [])
    if (selectedFiles.length === 0) return

    // 依選取順序展開
    const pages: File[] = []
    let pdfName: string | undefined
    onBusyChange(true)
    try {
      for (const [index, file] of selectedFiles.entries()) {
        if (isPdfFile(file)) {
          setConvertingText('轉換 PDF 中...')
          const images = await pdfToImages(file, (page, total) => setConvertingText(`轉換 PDF 中 (${page}/${total})...`))
          pages.push(...images)
          pdfName ??= file.name.replace(/\.pdf$/i, '')
        } else {
          setConvertingText(`處理圖片中 (${index + 1}/${selectedFiles.length})...`)
          pages.push(await compressImage(file))
        }
      }
    } catch (err) {
      console.error('PDF conversion failed:', err)
      const message = (err as Error).name === 'PasswordException' ? '此 PDF 有密碼保護，無法轉換' : (err as Error).message
      toast.error('PDF 轉換失敗：' + message)
      return
    } finally {
      setConvertingText(null)
      onBusyChange(false)
    }

    previewUrls.forEach((url) => URL.revokeObjectURL(url))
    setPreviewUrls(pages.map((file) => URL.createObjectURL(file)))
    onChange(pages, pdfName)
  }

  return (
    <>
      <label
        htmlFor="file-upload"
        className={`flex flex-col items-center justify-center px-4 py-8 border-2 border-dashed border-(--border-color) rounded-[16px] bg-(--card-bg) text-center transition-all duration-200 box-border ${
          convertingText ? 'cursor-wait opacity-70' : 'cursor-pointer hover:border-[#2563eb] hover:bg-[rgba(37,99,235,0.03)]'
        }`}
      >
        {convertingText ? (
          <Loader2 size={38} className="text-[#2563eb] mb-2.5 animate-spin" />
        ) : (
          <UploadCloud size={38} className="text-(--text-secondary) mb-2.5" />
        )}
        <span className="text-[15px] font-semibold text-[#2563eb] mb-1">
          {convertingText ?? '點擊選擇樂譜圖片或 PDF'}
        </span>
        <span className="text-[12px] text-(--text-secondary)">
          支援多頁上傳：可複選多張圖片，PDF 會自動拆成每一頁
        </span>
        <input
          id="file-upload"
          type="file"
          accept="image/*,application/pdf,.pdf"
          multiple
          onChange={handleFileChange}
          required={required && previewUrls.length === 0}
          disabled={!!convertingText}
          className="hidden"
        />
      </label>

      {/* 預覽選擇的頁數 */}
      {previewUrls.length > 0 && (
        <div className="mt-5">
          <div className="flex items-center gap-1.5 mb-2.5">
            <Layers size={15} className="text-(--text-secondary)" />
            <p className="m-0 text-[13px] font-semibold text-(--text-secondary)">
              已選取 {previewUrls.length} 頁樂譜：
            </p>
          </div>
          <div className="grid grid-cols-[repeat(auto-fill,minmax(90px,1fr))] gap-2.5">
            {previewUrls.map((url, index) => (
              <div key={url} className="relative border border-(--border-color) rounded-[8px] overflow-hidden">
                <img src={url} alt={`頁面 ${index + 1}`} className="w-full h-[90px] object-cover block" />
                <span className="absolute bottom-1 right-1 bg-[rgba(15,23,42,0.75)] text-white px-1.5 py-0.5 rounded-[4px] text-[10px] font-bold backdrop-blur-[4px]">
                  P.{index + 1}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </>
  )
}
