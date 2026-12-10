/**
 * API tỷ lệ hao hụt nguyên liệu (bếp đề xuất, BGH duyệt — TASK-30)
 */
export const apiWasteRates = "/ingredient-entries/waste-rates"
export const apiWasteRateRequests = "/waste-rate-requests"
export const apiWasteRateRequest = (id, action) =>
  `/waste-rate-requests/${id}${action ? `/${action}` : ""}`
