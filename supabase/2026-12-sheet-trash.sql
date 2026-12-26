-- 樂譜回收區：刪除改成標記 deleted_at，可以還原；只有管理員能永久刪除
-- 可重複執行
alter table public.sheets add column if not exists deleted_at timestamptz;
alter table public.sheets add column if not exists deleted_by_name text;

-- restrictive：在原有的刪除權限之上，再加一道「必須是管理員」的限制
drop policy if exists "Only admins can permanently delete sheets" on public.sheets;
create policy "Only admins can permanently delete sheets"
  on public.sheets as restrictive for delete to authenticated
  using (exists (select 1 from public.profiles where profiles.id = auth.uid() and profiles.is_admin));

-- 圖片也只有管理員能刪。舊版網頁在樂譜刪除被擋下時仍會接著刪圖片，少了這條會只剩歌名、沒有圖
drop policy if exists "Only admins can delete sheet images" on storage.objects;
create policy "Only admins can delete sheet images"
  on storage.objects as restrictive for delete to authenticated
  using (
    bucket_id <> 'music-sheets'
    or exists (select 1 from public.profiles where profiles.id = auth.uid() and profiles.is_admin)
  );
