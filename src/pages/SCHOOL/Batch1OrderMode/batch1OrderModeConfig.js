export const BATCH1_ORDER_MODES = [
  {
    value: "WEEKLY_AUTO",
    label: "Tự động theo tuần",
    description:
      "Ban quản lý nguyên liệu tạo yêu cầu một lần cho cả tuần và đặt giờ giao từng ngày. Đến ngày, nhà cung cấp tự giao theo giờ đã đặt, không cần xác nhận lại.",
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
