/** Số mẫu còn lưu trong tủ (chưa hủy). BE cũ chưa trả `storedSamples` thì đếm mẫu trong chi tiết tủ. */
export function storedSampleCount(unit) {
  const count = Number(unit?.storedSamples ?? unit?.retainedSamples?.length ?? 0)
  return Number.isFinite(count) && count > 0 ? count : 0
}

/** Lý do chưa được sửa tủ; chuỗi rỗng nếu mọi mẫu đã hủy. */
export function storageEditBlock(unit) {
  const count = storedSampleCount(unit)
  return count > 0 ? `Tủ còn ${count} mẫu chưa hủy. Hủy hết mẫu rồi mới sửa tủ.` : ""
}
