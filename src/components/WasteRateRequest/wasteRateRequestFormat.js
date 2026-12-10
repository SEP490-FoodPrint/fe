/** "0.2000" → "20%"; "0.1250" → "12,5%" */
export const formatRatePercent = rate => {
  const value = Math.round(Number(rate || 0) * 10000) / 100
  return `${new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 2 }).format(value)}%`
}

export const formatDateTime = iso =>
  iso
    ? new Intl.DateTimeFormat("vi-VN", {
        hour: "2-digit",
        minute: "2-digit",
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
      }).format(new Date(iso))
    : ""

// Bếp tự quản lý: mỗi lần lưu là một dòng lịch sử (APPROVED = Bếp đã lưu). Trạng thái cũ giữ để đọc lịch sử.
export const REQUEST_STATUS = {
  PENDING: { label: "Đang xử lý", tone: "warning" },
  APPROVED: { label: "Đã lưu", tone: "success" },
  REJECTED: { label: "Đã từ chối", tone: "error" },
  CANCELLED: { label: "Đã huỷ", tone: "default" },
}

export const APPLY_STATUS = {
  WAITING: { label: "Chờ bữa đang chạy phân bổ xong rồi tự áp dụng", tone: "warning" },
  APPLIED: { label: "Đã áp dụng", tone: "success" },
  SUPERSEDED: { label: "Không áp dụng", tone: "default" },
}
