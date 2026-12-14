export const BATCH1_ORDER_MODES = [
  {
    value: "WEEKLY_AUTO",
    label: "Đặt theo tuần",
    description:
      "Ban quản lý nguyên liệu tạo một yêu cầu Đợt 1 cho cả tuần; mọi ngày dùng chung hạn giao \"Nhận đơn hàng đợt 1\". Đến ngày, nhà cung cấp tự giao, không cần tạo lại.",
  },
  {
    value: "DAILY_MANUAL",
    label: "Đặt theo ngày",
    description:
      "Mỗi ngày học có một đơn Đợt 1 riêng, nên tạo trước mốc \"Tạo yêu cầu nhập hàng đợt 1\" của chính ngày đó; muộn nhất tới giờ \"Nhận đơn hàng đợt 1\". Trường có bữa sáng: điểm danh đóng đúng mốc tạo yêu cầu; tạo đơn trước mốc thì lớp chưa điểm danh bữa sáng được chốt đủ sĩ số bán trú.",
  },
]

export const DEFAULT_BATCH1_ORDER_MODE = "WEEKLY_AUTO"

export const batch1OrderModeLabel = value =>
  BATCH1_ORDER_MODES.find(mode => mode.value === value)?.label || "Chưa thiết lập"

/** Trường có bữa giữa Đợt 1 và Đợt 2 (bữa sáng) chỉ được nhập theo ngày (specs/batch1-auto-send). */
export const WEEKLY_LOCKED_HINT =
  "Không chọn được “Đặt theo tuần” vì trường có bữa sáng. Bữa sáng nấu bằng hàng Đợt 1, nên mỗi ngày Đợt 1 phải đặt theo số suất GVCN vừa chốt. Chỉ cần một khối có bữa sáng là cả trường áp dụng đặt theo ngày; muốn đặt theo tuần thì bỏ bữa sáng ở màn Khung giờ vận hành."

export const autoSendLabel = value => (value ? "Bật" : "Tắt")

/** Nội dung "Nhập tự động" theo cách nhập Đợt 1. */
export function autoSendDescription(mode, enabled) {
  if (!enabled)
    return "Ban quản lý nguyên liệu tự tạo và gửi đơn cho nhà cung cấp."
  return mode === "WEEKLY_AUTO"
    ? "Yêu cầu tuần Đợt 1 vẫn do Ban quản lý nguyên liệu tạo. Đơn Đợt 2 hệ thống tự gửi lúc 2 phút trước mốc \"Tạo yêu cầu nhập hàng đợt 2\"."
    : "Hệ thống tự gửi đơn Đợt 1 của ngày học lúc 2 phút trước mốc \"Tạo yêu cầu nhập hàng đợt 1\" và đơn Đợt 2 lúc 2 phút trước mốc \"Tạo yêu cầu nhập hàng đợt 2\"; sau mốc không gửi nữa. Ban quản lý nguyên liệu vẫn theo dõi đơn như bình thường."
}
