/**
 * Khóa sửa sau niêm phong (be/specs/sealed-record-lock).
 * API chi tiết trả `seal` (hoặc `declarationSeal`, `inspectionSeal`):
 * { sealed, sealedAt, transactionStatus, transactionHash, explorerUrl }.
 */

export const SEALED_CODE = "SEALED_RECORD"
export const SEALED_MESSAGE = "Dữ liệu đã niêm phong, không thể sửa."

/** Lỗi 409 do bản ghi đã niêm phong. */
export function isSealedError(error) {
  const data = error?.response?.data
  return error?.response?.status === 409 && (data?.error?.code === SEALED_CODE || data?.code === SEALED_CODE)
}

/**
 * Bản ghi đã khóa chưa. Ưu tiên cờ `seal` của backend; backend cũ chưa trả cờ thì dùng `fallback`
 * (suy từ trạng thái nghiệp vụ ở màn hình).
 */
export function isSealed(seal, fallback = false) {
  return typeof seal?.sealed === "boolean" ? seal.sealed : Boolean(fallback)
}

/** Nhãn theo trạng thái gửi giao dịch. */
export function sealLabel(seal) {
  switch (seal?.transactionStatus) {
    case "CONFIRMED":
      return { tone: "success", label: "Đã niêm phong" }
    case "PREPARED":
    case "SUBMITTED":
      return { tone: "info", label: "Đã chốt, đang ghi lên blockchain" }
    case "FAILED":
      return { tone: "warning", label: "Đã chốt, ghi lên blockchain chưa thành công" }
    default:
      return { tone: "neutral", label: "Đã chốt" }
  }
}
