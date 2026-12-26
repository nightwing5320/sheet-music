import { AlertCircle, CheckCircle2, Loader2 } from 'lucide-react'
import type { OfflineStatus } from '@/hooks/useOfflineSheets'

const CONTENT = {
  saving: { Icon: Loader2, text: '正在存到這台裝置...', className: 'text-(--text-secondary) [&>svg]:animate-spin' },
  ready: { Icon: CheckCircle2, text: '已存在這台裝置，沒有網路也能看譜', className: 'text-[#059669]' },
  failed: { Icon: AlertCircle, text: '有些歌譜沒有存到這台裝置，離線時可能看不到', className: 'text-[#d97706]' },
}

// 歌單的離線狀態說明（個人與團隊歌單共用）
export function OfflineBadge({ status }: { status: OfflineStatus }) {
  if (!status) return null
  const { Icon, text, className } = CONTENT[status]
  return (
    <p className={`flex items-center gap-1.5 mt-0 mb-4 text-[13px] ${className}`}>
      <Icon size={14} className="shrink-0" />
      <span>{text}</span>
    </p>
  )
}
