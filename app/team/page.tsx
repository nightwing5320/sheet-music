'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { createClient } from '@/utils/supabase/client'
import { useToast } from '@/components/Toast'
import { SheetViewerModal } from '@/components/SheetViewerModal'
import { ConnectionNotice } from '@/components/ConnectionNotice'
import { useOfflineSheets } from '@/hooks/useOfflineSheets'
import { useSheetViewer } from '@/hooks/useSheetViewer'
import { Sheet, TeamSetlist } from '@/types'
import {
  createTeamSetlist,
  defaultSetlistTitle,
  formatServiceDate,
  isPastDate,
  openDatePicker,
  setlistTitlePlaceholder,
  todayString,
} from '@/utils/teamSetlists'
import { fetchSheets } from '@/utils/sheets'
import { failFast, readLibrary, readTeamSetlists, saveLibrary, saveTeamSetlists } from '@/utils/offline'
import {
  backLinkClass,
  pageTitleRowClass,
  pageTitleClass,
  cardClass,
  labelClass,
  inputClass,
  submitButtonClass,
  loadingTextClass,
} from '@/utils/ui'
import { ArrowLeft, Users, Plus, CalendarDays, Music, ChevronRight, Maximize2 } from 'lucide-react'

// 單一歌單卡片：點擊進入編輯，右側可直接放大檢視整份歌單
function SetlistRow({
  setlist,
  songCount,
  onView,
}: {
  setlist: TeamSetlist
  songCount: number
  onView: (setlist: TeamSetlist) => void
}) {
  return (
    <div className="flex items-center gap-2 pr-3 rounded-[12px] bg-(--card-bg) border border-(--border-color) transition-all duration-200 hover:border-(--text-secondary)">
      <Link
        href={`/team/${setlist.id}`}
        className="flex-1 min-w-0 pl-4 pr-1 py-3.5 no-underline text-(--text-primary)"
      >
        <div className="min-w-0">
          <div className="text-[16px] font-bold truncate">{setlist.title}</div>
          <div className="flex items-center flex-wrap gap-x-3 mt-0.5 text-[13px] text-(--text-secondary)">
            <span className="inline-flex items-center gap-1">
              <CalendarDays size={14} />
              {formatServiceDate(setlist.service_date)}
            </span>
            <span className="inline-flex items-center gap-1">
              <Music size={14} />
              {songCount} 首
            </span>
            {setlist.created_by_name && <span>建立者：{setlist.created_by_name}</span>}
          </div>
        </div>
      </Link>

      {songCount > 0 && (
        <button
          onClick={() => onView(setlist)}
          className="inline-flex items-center gap-1 h-[34px] px-2.5 shrink-0 rounded-[8px] border border-(--border-color) bg-transparent text-(--text-secondary) text-[13px] font-medium cursor-pointer transition-all duration-200 hover:text-[#2563eb] hover:border-[rgba(37,99,235,0.3)] hover:bg-[rgba(37,99,235,0.05)]"
        >
          <Maximize2 size={14} />
          <span>放大檢視</span>
        </button>
      )}

      <Link href={`/team/${setlist.id}`} tabIndex={-1} aria-hidden className="self-stretch flex items-center pl-1">
        <ChevronRight size={18} className="text-(--text-secondary)" />
      </Link>
    </div>
  )
}

export default function TeamSetlistsPage() {
  const router = useRouter()
  const toast = useToast()
  const supabase = createClient()

  const [setlists, setSetlists] = useState<TeamSetlist[]>([])
  const [library, setLibrary] = useState<Sheet[]>([])
  // 連不上時顯示上次載入的內容
  const [loadFailed, setLoadFailed] = useState(false)
  const [loading, setLoading] = useState(true)
  const [serviceDate, setServiceDate] = useState(todayString)
  const [title, setTitle] = useState(() => defaultSetlistTitle(todayString()))
  const [creating, setCreating] = useState(false)
  const [viewingSongs, setViewingSongs] = useState<Sheet[]>([])

  const viewer = useSheetViewer(viewingSongs)

  // 過去的歌單已在載入時刪除，若刪除失敗也不顯示
  const today = todayString()
  const upcoming = setlists.filter((s) => !s.service_date || s.service_date >= today)
  const sheetsById = new Map(library.map((sheet) => [sheet.id, sheet]))

  // 依歌單順序對應到樂譜（已被刪除的樂譜自動略過）
  const getSongs = (setlist: TeamSetlist) =>
    setlist.sheet_ids.map((sheetId) => sheetsById.get(sheetId)).filter((sheet): sheet is Sheet => !!sheet)

  // 即將到來的歌單自動存在裝置上，離線時可從這一頁放大檢視
  useOfflineSheets(upcoming.flatMap(getSongs), '/team', !loading && !loadFailed)

  useEffect(() => {
    const fetchSetlists = async () => {
      try {
        // 聚會日期已過的歌單自動刪除（當天仍保留；未設定日期的不會刪）
        const { error: cleanupError } = await failFast(supabase
          .from('team_setlists')
          .delete()
          .lt('service_date', todayString()))
        if (cleanupError) console.error('Failed to delete past team setlists:', cleanupError)

        const [setlistsResult, sheets] = await failFast(Promise.all([
          supabase.from('team_setlists').select('*').order('service_date', { ascending: true, nullsFirst: false }),
          fetchSheets(supabase),
        ]))

        if (setlistsResult.error) throw setlistsResult.error
        const loaded = (setlistsResult.data ?? []) as TeamSetlist[]
        setSetlists(loaded)
        setLibrary(sheets)
        saveTeamSetlists(loaded)
        saveLibrary(sheets)
      } catch (err) {
        console.error('Failed to load team setlists:', err)
        setSetlists(readTeamSetlists() ?? [])
        setLibrary(readLibrary() ?? [])
        setLoadFailed(true)
      } finally {
        setLoading(false)
      }
    }

    fetchSetlists()
  }, [supabase])

  // 日期改變時，若名稱仍是預設格式則一併更新
  const handleDateChange = (value: string) => {
    if (isPastDate(value)) {
      toast.info('聚會日期不能選過去的日期')
      return
    }
    if (title === defaultSetlistTitle(serviceDate) && value) setTitle(defaultSetlistTitle(value))
    setServiceDate(value)
  }

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!title.trim()) {
      toast.info('請填寫歌單名稱！')
      return
    }
    if (serviceDate && serviceDate < todayString()) {
      toast.info('聚會日期不能選過去的日期')
      return
    }

    try {
      setCreating(true)
      const id = await createTeamSetlist(supabase, { title: title.trim(), serviceDate: serviceDate || null })
      router.push(`/team/${id}`)
    } catch (err) {
      toast.error('建立失敗：' + (err as Error).message)
      setCreating(false)
    }
  }

  // 從第一首開始放大檢視
  const handleView = (setlist: TeamSetlist) => {
    const songs = getSongs(setlist)
    if (songs.length === 0) {
      toast.info('這份歌單的樂譜都已被刪除')
      return
    }

    setViewingSongs(songs)
    viewer.openSheet(songs[0], 0)
  }

  if (loading) {
    return <div className={loadingTextClass}>載入團隊歌單中...</div>
  }

  return (
    <main className="w-full max-w-[640px] mx-auto my-10 p-6 text-(--text-primary)">
      <Link href="/" className={backLinkClass}>
        <ArrowLeft size={16} />
        <span>返回樂譜庫</span>
      </Link>

      <div className={pageTitleRowClass}>
        <Users size={26} className="text-(--text-primary)" />
        <h1 className={pageTitleClass}>團隊歌單</h1>
      </div>
      <p className="-mt-3 mb-6 text-[14px] text-(--text-secondary)">這是與整個團隊共用的聚會歌單，大家都能查看、加入歌曲及調整順序</p>

      {loadFailed && (
        <ConnectionNotice
          message="目前連不上網路，顯示的是上次載入的團隊歌單"
          onRetry={() => window.location.reload()}
        />
      )}

      {/* 新增歌單 */}
      <form onSubmit={handleCreate} className={`${cardClass} mb-8 flex flex-col gap-4`}>
        <div className="flex items-center gap-2">
          <Plus size={20} className="text-(--text-primary)" />
          <h2 className="m-0 text-[18px] font-bold">新增團隊歌單</h2>
        </div>

        <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,11rem)] gap-3 max-[480px]:grid-cols-1">
          <div className="min-w-0">
            <label className={labelClass}>歌單名稱</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
              placeholder={setlistTitlePlaceholder(serviceDate)}
              className={`${inputClass} text-[15px]`}
            />
          </div>
          <div className="min-w-0">
            <label className={labelClass}>聚會日期</label>
            <input
              type="date"
              value={serviceDate}
              min={today}
              onChange={(e) => handleDateChange(e.target.value)}
              onClick={openDatePicker}
              className={`${inputClass} text-[15px] w-full min-w-0 appearance-none cursor-pointer`}
            />
          </div>
        </div>

        <button type="submit" disabled={creating} className={submitButtonClass}>
          <Plus size={18} />
          <span>{creating ? '建立中...' : '建立並加入歌曲'}</span>
        </button>
      </form>

      {/* 即將到來 */}
      <h2 className="text-[18px] font-bold mt-0 mb-3">即將到來</h2>
      {upcoming.length === 0 ? (
        <div className="text-center py-8 border border-dashed border-(--border-color) rounded-[12px] text-(--text-secondary)">
          目前沒有即將到來的團隊歌單
        </div>
      ) : (
        <div className="flex flex-col gap-2.5">
          {upcoming.map((s) => (
            <SetlistRow
              key={s.id}
              setlist={s}
              // 已從樂譜庫刪除的歌不計入
              songCount={getSongs(s).length}
              onView={handleView}
            />
          ))}
        </div>
      )}

      {/* 樂譜檢視器（依團隊歌單順序翻頁） */}
      {viewer.activeSheetImages.length > 0 && viewer.selectedSheet && (
        <SheetViewerModal
          selectedSheet={viewer.selectedSheet}
          activeSheetImages={viewer.activeSheetImages}
          currentImageIndex={viewer.currentImageIndex}
          currentSetlistIndex={viewer.currentSetlistIndex}
          setlist={viewingSongs}
          annotations={viewer.annotations}
          onUpdateAnnotations={viewer.updateAnnotations}
          onClose={viewer.closeSheet}
          onPrev={viewer.goToPrevPageOrTrack}
          onNext={viewer.goToNextPageOrTrack}
          onTouchStart={viewer.handleTouchStart}
          onTouchEnd={viewer.handleTouchEnd}
        />
      )}
    </main>
  )
}
