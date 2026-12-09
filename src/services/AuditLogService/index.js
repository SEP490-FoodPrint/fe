import http from "../01_axios"
import { apiAuditLog, apiAuditLogFilters, apiAuditLogs } from "./urls"

/** Giữ mã HTTP để màn hình tự giải thích 403 bằng lời của mình. */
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

const AuditLogService = {
  /**
   * Bộ lọc trống thì bỏ qua. from/to là ngày YYYY-MM-DD theo giờ Việt Nam, bao gồm cả hai đầu.
   */
  list: ({ action, entityType, actorUserId, q, from, to, page = 1, limit = 20 } = {}, { signal } = {}) =>
    call(() =>
      http.get(apiAuditLogs, {
        ...quiet(signal),
        params: {
          ...(action ? { action } : {}),
          ...(entityType ? { entityType } : {}),
          ...(actorUserId ? { actorUserId } : {}),
          ...(q ? { q } : {}),
          ...(from ? { from } : {}),
          ...(to ? { to } : {}),
          page: String(page),
          limit: String(limit),
        },
      }),
    ).then(data => ({
      items: Array.isArray(data?.items) ? data.items : [],
      total: data?.pagination?.total ?? 0,
      totalPages: data?.pagination?.totalPages ?? 1,
    })),

  /** Danh mục hành động, loại đối tượng và người đã có thao tác trong trường. */
  filters: ({ signal } = {}) =>
    call(() => http.get(apiAuditLogFilters, quiet(signal))).then(data => ({
      actions: Array.isArray(data?.actions) ? data.actions : [],
      entityTypes: Array.isArray(data?.entityTypes) ? data.entityTypes : [],
      actors: Array.isArray(data?.actors) ? data.actors : [],
    })),

  /** Một dòng kèm từng trường đã đổi và các dòng khác của cùng thao tác. */
  get: (id, { signal } = {}) => call(() => http.get(apiAuditLog(id), quiet(signal))),
}

export default AuditLogService
