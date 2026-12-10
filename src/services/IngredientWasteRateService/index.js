import { readRequest, readRequestList, readWasteRates } from "./adapter"
import http from "../01_axios"
import { apiWasteRateRequests, apiWasteRates } from "./urls"

/**
 * Danh sách nguyên liệu kèm tỷ lệ hao hụt ("0.2000" = 20%), trạng thái khoá
 * và tỷ lệ đã lưu đang chờ mở khoá để áp dụng.
 */
const getWasteRates = () => http.get(apiWasteRates).then(readWasteRates)

/** Lịch sử thay đổi tỷ lệ hao hụt của trường. */
const listRequests = (params = {}) =>
  http.get(apiWasteRateRequests, { params }).then(readRequestList)

/** Bếp lưu thay đổi (áp dụng ngay hoặc chờ mở khoá): items [{ ingredientEntryId, wasteRate (0 <= r < 1) }]; lý do tuỳ chọn. */
const createRequest = (reason, items) =>
  http
    .post(
      apiWasteRateRequests,
      { ...(reason ? { reason } : {}), items },
      { notifyOnError: false },
    )
    .then(readRequest)

const IngredientWasteRateService = {
  getWasteRates,
  listRequests,
  createRequest,
}

export default IngredientWasteRateService
