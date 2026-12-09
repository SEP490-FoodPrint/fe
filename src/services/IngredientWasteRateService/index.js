import { readRequest, readRequestList, readWasteRates } from "./adapter"
import http from "../01_axios"
import { apiWasteRateRequest, apiWasteRateRequests, apiWasteRates } from "./urls"

/**
 * Danh sách nguyên liệu kèm tỷ lệ hao hụt ("0.2000" = 20%), trạng thái khoá,
 * tỷ lệ đang chờ duyệt và tỷ lệ đã duyệt chờ áp dụng.
 */
const getWasteRates = () => http.get(apiWasteRates).then(readWasteRates)

/** Lịch sử đề xuất; status: PENDING | APPROVED | REJECTED | CANCELLED. */
const listRequests = (params = {}) =>
  http.get(apiWasteRateRequests, { params }).then(readRequestList)

/** Bếp gửi đề xuất: items [{ ingredientEntryId, wasteRate (0 <= r < 1) }]. */
const createRequest = (reason, items) =>
  http
    .post(apiWasteRateRequests, { reason, items }, { notifyOnError: false })
    .then(readRequest)

const cancelRequest = id =>
  http.post(apiWasteRateRequest(id, "cancel"), {}, { notifyOnError: false }).then(readRequest)

const approveRequest = (id, note) =>
  http
    .post(apiWasteRateRequest(id, "approve"), note ? { note } : {}, { notifyOnError: false })
    .then(readRequest)

const rejectRequest = (id, note) =>
  http.post(apiWasteRateRequest(id, "reject"), { note }, { notifyOnError: false }).then(readRequest)

const IngredientWasteRateService = {
  getWasteRates,
  listRequests,
  createRequest,
  cancelRequest,
  approveRequest,
  rejectRequest,
}

export default IngredientWasteRateService
