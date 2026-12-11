export const CORRECTION_WINDOW_DAYS = 2
export const CORRECTION_WINDOW_MS = CORRECTION_WINDOW_DAYS * 24 * 60 * 60 * 1000

/** Kiểm tra mốc thời gian niêm phong/hoàn tất có còn trong cửa sổ điều chỉnh 2 ngày hay không. */
export function isWithinCorrectionWindow(sealedAt, nowMs = Date.now()) {
  if (!sealedAt) return false
  const ms = new Date(sealedAt).getTime()
  if (Number.isNaN(ms)) return false
  return nowMs >= ms && nowMs - ms <= CORRECTION_WINDOW_MS
}
