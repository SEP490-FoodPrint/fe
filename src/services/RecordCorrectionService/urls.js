// Điều chỉnh dữ liệu đã niêm phong blockchain cho 4 quy trình (be/specs/foodprint-updates)
export const apiRecordCorrections = "/record-corrections"
export const apiCorrectionSummary = `${apiRecordCorrections}/summary`
export const apiRecordCorrection = id => `${apiRecordCorrections}/${encodeURIComponent(id)}`
export const apiApproveCorrection = id => `${apiRecordCorrection(id)}/approve`
export const apiRejectCorrection = id => `${apiRecordCorrection(id)}/reject`
export const apiWithdrawCorrection = id => `${apiRecordCorrection(id)}/withdraw`

export const CORRECTION_KINDS = [
  "DELIVERY_DECLARATION",
  "DELIVERY_INSPECTION",
  "RETAINED_SAMPLE",
  "MEAL_DISTRIBUTION",
]
export const apiCorrectionHistory = (kind, recordId) => {
  if (!CORRECTION_KINDS.includes(kind)) throw new Error("Loại bản ghi không hợp lệ.")
  return `${apiRecordCorrections}/records/${kind}/${encodeURIComponent(recordId)}`
}
