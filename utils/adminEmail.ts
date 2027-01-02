// utils/adminEmail.ts
// 管理員接收通知信的信箱，設定在環境變數（僅伺服器端使用，不寫進程式碼）；未設定時丟出錯誤
export function getAdminEmail() {
  const email = process.env.ADMIN_EMAIL?.trim()
  if (!email) throw new Error('ADMIN_EMAIL is missing.')
  return email
}
