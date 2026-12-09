// Nhật ký nhận xét của Ban Giám hiệu cho một thực đơn tuần (mọi lần duyệt và yêu cầu chỉnh sửa, mới nhất trước).

export const DECISION_LABEL = {
  APPROVED: "Đã duyệt",
  REVISION_REQUESTED: "Yêu cầu chỉnh sửa",
}

export const decisionLabel = decision => DECISION_LABEL[decision] || "Nhận xét"

/** Sắp mới nhất trước; giữ mọi quyết định (duyệt và yêu cầu chỉnh sửa), không bỏ lần nào. */
export function sortReviewLog(items) {
  return [...(Array.isArray(items) ? items : [])].sort((a, b) =>
    String(b?.reviewedAt ?? "").localeCompare(String(a?.reviewedAt ?? "")),
  )
}

/** Mặc định chỉ hiện lần mới nhất cho gọn; mở rộng thì hiện đủ. */
export const visibleReviewEntries = (items, expanded) => (expanded ? items : items.slice(0, 1))

export const formatReviewTime = iso =>
  iso
    ? new Intl.DateTimeFormat("vi-VN", { dateStyle: "short", timeStyle: "short", timeZone: "Asia/Ho_Chi_Minh" }).format(
        new Date(iso),
      )
    : ""
