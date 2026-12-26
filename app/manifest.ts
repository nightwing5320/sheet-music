import type { MetadataRoute } from 'next'

// 加入主畫面後的網頁應用程式設定；standalone：滿版開啟，不顯示網址列與分頁
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: '/',
    name: '樂譜庫｜Sheet Music Library',
    short_name: '樂譜庫',
    description: 'Private Worship Sheet Music Library',
    start_url: '/',
    scope: '/',
    display: 'standalone',
    background_color: '#f4f5f7',
    theme_color: '#f4f5f7',
    icons: [
      { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
    ],
  }
}
