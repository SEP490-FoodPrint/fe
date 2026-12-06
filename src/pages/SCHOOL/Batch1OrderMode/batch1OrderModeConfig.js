export const BATCH1_ORDER_MODES = [
  {
    value: "WEEKLY_AUTO",
    label: "Tự động theo tuần",
    description:
      "Ban quản lý nguyên liệu tạo yêu cầu một lần cho cả tuần; mọi ngày dùng chung hạn giao \"Nhận đơn hàng đợt 1\". Đến ngày, nhà cung cấp tự giao, không cần xác nhận lại.",
  },
  {
    value: "DAILY_MANUAL",
    label: "Xác nhận từng ngày",
    description:
      "Mỗi ngày Ban quản lý nguyên liệu vào tạo và xác nhận đơn Đợt 1; nhà cung cấp tiếp nhận từng đơn.",
  },
]

export const DEFAULT_BATCH1_ORDER_MODE = "WEEKLY_AUTO"

export const batch1OrderModeLabel = value =>
  BATCH1_ORDER_MODES.find(mode => mode.value === value)?.label || "Chưa thiết lập"

/** Trường có bữa giữa Đợt 1 và Đợt 2 (bữa sáng) chỉ được nhập theo ngày (specs/batch1-auto-send). */
export const WEEKLY_LOCKED_HINT =
  "Trường có bữa giữa Đợt 1 và Đợt 2 (bữa sáng) nên Đợt 1 phải nhập theo ngày để đặt đủ nguyên liệu theo điểm danh."

export const autoSendLabel = value => (value ? "Bật" : "Tắt")

/** Nội dung "Nhập tự động" theo cách nhập Đợt 1. */
export function autoSendDescription(mode, enabled) {
  if (!enabled)
    return "Ban quản lý nguyên liệu tự bấm tạo và gửi đơn cho nhà cung cấp như hiện tại."
  return mode === "WEEKLY_AUTO"
    ? "Yêu cầu tuần Đợt 1 vẫn do Ban quản lý nguyên liệu tạo. Đơn Đợt 2 hệ thống tự gửi đúng mốc \"Tạo yêu cầu nhập hàng đợt 2\"."
    : "Hệ thống tự gửi đơn Đợt 1 đúng mốc \"Tạo yêu cầu nhập hàng đợt 1\" (cho ngày học kế tiếp) và đơn Đợt 2 đúng mốc \"Tạo yêu cầu nhập hàng đợt 2\". Ban quản lý nguyên liệu vẫn theo dõi đơn như bình thường."
}
