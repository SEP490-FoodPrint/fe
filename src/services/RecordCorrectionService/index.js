import http from "../01_axios"
import {
  apiApproveCorrection,
  apiCorrectionHistory,
  apiRecordCorrections,
  apiRejectCorrection,
} from "./urls"

/** Keeps the HTTP status so the page can explain 403 and 409 in its own words. */
function wrap(error) {
  const wrapped = new Error(
    error?.response?.data?.message || error?.message || "Không thể kết nối máy chủ. Vui lòng thử lại.",
  )
  wrapped.status = error?.response?.status ?? null
  return wrapped
}

const payload = response => {
  if (response?.success === false) throw new Error(response.message || "Yêu cầu không thành công.")
  return response?.data
}

const call = async request => {
  try {
    return payload(await request())
  } catch (error) {
    throw wrap(error)
  }
}

const quiet = signal => ({ signal, notifyOnError: false })

const RecordCorrectionService = {
  /** status: PENDING | APPROVED | REJECTED | WITHDRAWN; trống = tất cả. */
  list: ({ status, page = 1, limit = 20 } = {}, { signal } = {}) =>
    call(() =>
      http.get(apiRecordCorrections, {
        ...quiet(signal),
        params: { ...(status ? { status } : {}), page: String(page), limit: String(limit) },
      }),
    ).then(data => ({
      items: Array.isArray(data?.items) ? data.items : [],
      hasNext: Boolean(data?.pagination?.hasNext),
    })),

  history: (kind, recordId, { signal } = {}) => call(() => http.get(apiCorrectionHistory(kind, recordId), quiet(signal))),

  approve: id => call(() => http.post(apiApproveCorrection(id), {}, { notifyOnError: false })),

  reject: (id, note) => call(() => http.post(apiRejectCorrection(id), { note }, { notifyOnError: false })),
}

export default RecordCorrectionService
