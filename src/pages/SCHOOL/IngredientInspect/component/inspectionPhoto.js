/** Người duyệt chính và quyết định "Không đạt" bắt buộc ảnh; bộ phận khác chọn "Đạt" thì ảnh tùy chọn (khớp BE). */
export const inspectionPhotoRequired = (tier, decision) => tier === "PRIMARY" || decision === "REJECT"

/** Câu báo khi thiếu ảnh bắt buộc; không thiếu thì trả "". */
export function inspectionPhotoError(tier, decision, photo) {
  if (photo || !inspectionPhotoRequired(tier, decision)) return ""
  return decision === "REJECT"
    ? "Chọn Không đạt phải kèm ảnh nguyên liệu."
    : "Người duyệt chính phải kèm ảnh nguyên liệu."
}
