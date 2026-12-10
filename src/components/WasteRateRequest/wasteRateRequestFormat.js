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

export const REQUEST_STATUS = {
  PENDING: { label: "Chờ BGH duyệt", tone: "warning" },
  APPROVED: { label: "Đã duyệt", tone: "success" },
  REJECTED: { label: "Đã từ chối", tone: "error" },
  CANCELLED: { label: "Bếp đã huỷ", tone: "default" },
}

export const APPLY_STATUS = {
  WAITING: { label: "Chờ mở khoá để áp dụng", tone: "warning" },
  APPLIED: { label: "Đã áp dụng", tone: "success" },
  SUPERSEDED: { label: "Không áp dụng", tone: "default" },
}
