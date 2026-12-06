// TASK-24: trường nấu riêng có bước kho xác nhận lưu mẫu ở Đợt 2, và ở Đợt 1 khi đơn có món bữa trước Đợt 2
// (chuyến Đợt 1 khi đó được BE đặt ở bước khai báo lô, nên `awaitingWarehouse` bật).
const CLOSED_STATUSES = ["RECEIVED", "COMPLETED", "CANCELLED"]

export const batchNoOf = item => (item?.batchType === "BATCH_1" ? 1 : 2)

/** Khóa tra trạng thái bổ sung lưu mẫu theo ngày giao và đợt: "YYYY-MM-DD|1" hoặc "YYYY-MM-DD|2". */
export const sampleTopUpKey = item =>
  `${String(item?.deliveryDate || "").slice(0, 10)}|${batchNoOf(item)}`

/** Phiếu còn mở có bước kho xác nhận lưu mẫu (chỉ áp dụng cho trường nấu riêng). */
export const hasSampleStep = (item, cookingMode) =>
  cookingMode === "SEPARATE_BY_LOT" &&
  Boolean(item?.deliveryDate) &&
  !CLOSED_STATUSES.includes(item?.status) &&
  (item?.batchType === "BATCH_2" ||
    (item?.batchType === "BATCH_1" && Boolean(item?.awaitingWarehouse)))
