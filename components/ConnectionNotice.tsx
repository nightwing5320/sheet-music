import { RefreshCw, WifiOff } from 'lucide-react'

// 載入或同步失敗的提示列，附重試按鈕
export function ConnectionNotice({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div
      role="alert"
      className="flex items-center flex-wrap gap-3 my-5 px-4 py-3 rounded-[12px] border border-[rgba(217,119,6,0.4)] bg-[rgba(245,158,11,0.12)] text-(--text-primary) text-[14px]"
    >
      <WifiOff size={18} className="shrink-0 text-[#d97706]" />
      <span className="flex-1 min-w-[180px]">{message}</span>
      <button
        type="button"
        onClick={onRetry}
        className="inline-flex items-center gap-1.5 h-[34px] px-3 rounded-[8px] text-[13px] font-semibold text-(--text-primary) bg-(--card-bg) border border-(--border-color) cursor-pointer"
      >
        <RefreshCw size={14} />
        <span>重試</span>
      </button>
    </div>
  )
}
