// Nhật ký thao tác của trường (be/specs/audit-log-management, BC-07). Chỉ có API đọc.
export const apiAuditLogs = "/audit-logs"
export const apiAuditLogFilters = `${apiAuditLogs}/filters`
export const apiAuditLog = id => `${apiAuditLogs}/${encodeURIComponent(id)}`
