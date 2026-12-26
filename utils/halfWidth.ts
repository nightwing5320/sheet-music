// utils/halfWidth.ts
// 全形英數字與符號轉半形並去除前後空白，例如「Ｇ」→「G」
export const toHalfWidth = (text: string) => text.normalize('NFKC').trim()
