'use client'

import { useEffect } from 'react'
import { offlineSupported } from '@/utils/offline'

// 啟用離線功能（public/sw.js）
export function ServiceWorkerRegister() {
  useEffect(() => {
    if (!offlineSupported()) return
    navigator.serviceWorker
      .register('/sw.js', { updateViaCache: 'none' })
      .catch((err) => console.error('Failed to register service worker:', err))
  }, [])
  return null
}
