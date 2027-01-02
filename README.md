# 樂譜庫 (Sheet Music Library)

小朋友覺得找譜很麻煩，所以寫一個程式幫自己省時間。裡面的譜會不定期更新，譜量還在持續增加中，如果發現譜庫沒有的也可以幫我加上去，謝謝大家。

**網站**：[sheet-music-nu.vercel.app](https://sheet-music-nu.vercel.app)（註冊後需等管理員審核通過才能使用）

---

## 功能

### 找譜
- 用歌名或調性搜尋，不分大小寫、全形半形，也不分「你」和「祢」
- 依調性、快歌／慢歌篩選

### 看譜與寫筆記
- 全螢幕看譜，可翻頁、縮放
- 用 Apple Pencil 或滑鼠直接在譜上寫筆記，手指留給翻頁和縮放，不怕手掌誤觸
- 筆記每個人各自獨立，會同步到自己的其他裝置

### 歌單
- **個人歌單**：自己用的歌單，可調整順序、加備註，也能直接分享成團隊歌單
- **團隊歌單**：整個團隊共用，大家都能加歌、調整順序、寫備註；聚會日期過了就不再顯示在列表
- **下載 .zip 檔**：一次下載整份歌單的歌譜圖片，檔名依歌單順序編號

### 沒有網路也能看
- 打開歌單時會自動把歌譜存在裝置上，出現「已存在這台裝置」後，沒有網路也能看譜
- 每台裝置要各自先連網打開一次；離線時不能修改團隊歌單
- 可以加到手機或平板的主畫面，像 App 一樣使用

### 上傳與管理
- 支援圖片和 PDF，可一次選多頁；PDF 會自動拆成每一頁，圖片會自動壓縮
- 刪除的樂譜會先進回收區，由管理員還原或永久刪除
- 管理員後台：審核帳號、修改使用者資料、管理回收區
- 回報問題：在帳號選單裡直接送出，管理員會收到 Email

另外有六種主題可以換：淺色、深色、米咖、深咖、粉紅、薄荷。

---

## 技術

| 項目 | 使用 |
|---|---|
| 框架 | [Next.js 16](https://nextjs.org/)（App Router）、React 19、TypeScript |
| 樣式 | Tailwind CSS 4、CSS 變數（主題切換） |
| 資料庫、登入、圖片 | [Supabase](https://supabase.com/) |
| 寄信 | [Resend](https://resend.com/) |
| PDF 轉圖片 | pdf.js |
| 離線功能 | Service Worker（`public/sw.js`） |
| 部署 | [Vercel](https://vercel.com/) |

---

## 在自己的電腦上執行

需要 Node.js 20.9 以上，以及一個 Supabase 專案。

```bash
git clone https://github.com/nightwing5320/sheet-music.git
cd sheet-music
npm install
```

在專案資料夾建立 `.env.local`：

| 變數 | 用途 |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase 專案網址 |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase 公開金鑰 |
| `SUPABASE_SERVICE_ROLE_KEY` | 管理員後台與 `scripts/` 使用，**擁有完整權限，不可外流** |
| `RESEND_API_KEY` | 寄送註冊通知與問題回報 |
| `NOTIFY_ADMIN_SECRET` | 驗證 Supabase 的新使用者通知，自訂一組密碼即可 |
| `GEMINI_API_KEY`、`OPENAI_API_KEY` | 選填，只有批次上傳腳本會用到 |

`.env.local` 不會被 commit，請不要把金鑰寫進程式碼。

```bash
npm run dev     # 開發模式：http://localhost:3000
npm run build   # 建立正式版
npm run lint    # 檢查程式碼
```

離線功能只在正式版有作用，要測試請先 `npm run build`，再執行 `npm run start`。

### Supabase

程式會用到這些資料，目前 repo 裡沒有完整的建立語法，需要自行建立：

| 名稱 | 內容 |
|---|---|
| `sheets` | 樂譜（歌名、調性、速度、圖片網址、回收區標記） |
| `profiles` | 使用者（顯示名稱、是否通過審核、是否為管理員、個人歌單） |
| `team_setlists` | 團隊歌單 |
| `sheet_annotations` | 每個人的樂譜筆記 |
| `feedback` | 問題回報 |
| `music-sheets`（Storage） | 樂譜圖片 |

- 樂譜調性存在 `sheets.artist` 欄位
- 回收區的欄位與權限在 `supabase/2026-12-sheet-trash.sql`，可重複執行
- 新使用者通知：用 Database Webhook 在 `profiles` 新增資料時呼叫 `/api/notify-admin`，header 帶上 `Authorization: Bearer <NOTIFY_ADMIN_SECRET>`
- 收通知信的信箱目前寫在 `app/api/` 的 `notify-admin` 和 `feedback` 裡，自行架設時請改成自己的

---

## 腳本

在專案資料夾執行。會直接連到 `.env.local` 設定的 Supabase 專案，執行前請先確認是哪一個。

| 指令 | 用途 |
|---|---|
| `node scripts/auto-upload-free-ai.mjs` | 用 Gemini 辨識 `my-sheet-album/` 裡的圖片並上傳，**成功後會刪除本機圖片** |
| `node scripts/auto-upload.mjs` | 同上，改用 OpenAI，會保留本機圖片 |
| `node scripts/cleanup-orphan-images.mjs` | 列出沒有樂譜使用的圖片；加上 `--delete` 才會真的刪除 |

批次上傳時一張圖片會當成一首歌，多頁的譜請從網站上傳。

---

## 專案結構

```text
├── app/             頁面與 API
│   ├── page.tsx       首頁（搜尋、篩選、個人歌單）
│   ├── team/          團隊歌單
│   ├── upload/        新增樂譜
│   ├── edit/          編輯樂譜
│   ├── profile/       個人設定
│   ├── feedback/      回報問題
│   ├── admin/         管理員後台
│   ├── login/、auth/  登入、註冊、重設密碼
│   └── api/           管理使用者、寄送通知
├── components/      共用元件（看譜、筆記、歌單等）
├── hooks/           資料讀取與同步
├── utils/           工具函式（Supabase、離線、PDF、壓縮等）
├── public/sw.js     離線功能
├── scripts/         本機腳本
├── supabase/        資料庫語法
└── proxy.ts         登入與審核檢查
```
