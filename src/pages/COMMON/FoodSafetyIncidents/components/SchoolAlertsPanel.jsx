import React, { useEffect, useState } from "react"
import { Button, CircularProgress } from "@mui/material"
import { BellRing, RefreshCw, ShieldAlert } from "lucide-react"
import FoodSafetyIncidentService, {
  extractApiError,
  formatCode,
  formatDateTimeVi,
  getRelatedSchoolMatchMeta,
} from "src/services/FoodSafetyIncidentService"
import IncidentStatusBadge from "./IncidentStatusBadge"
import styles from "../FoodSafetyIncidents.module.scss"

const DEFAULT_LIMIT = 20

function formatAlertContextSummary(summary) {
  if (!summary) return "—"
  if (typeof summary === "string") return summary
  if (typeof summary === "object") {
    const parts = []
    if (Array.isArray(summary.matchedIngredients) && summary.matchedIngredients.length > 0) {
      parts.push(`Nguyên liệu: ${summary.matchedIngredients.join(", ")}`)
    }
    if (Array.isArray(summary.matchedLots) && summary.matchedLots.length > 0) {
      parts.push(`Lô: ${summary.matchedLots.join(", ")}`)
    }
    if (Array.isArray(summary.matchedSuppliers) && summary.matchedSuppliers.length > 0) {
      parts.push(`NCC: ${summary.matchedSuppliers.join(", ")}`)
    }
    if (Array.isArray(summary.matchedSourceFacilities) && summary.matchedSourceFacilities.length > 0) {
      parts.push(`Nguồn cung: ${summary.matchedSourceFacilities.join(", ")}`)
    }
    return parts.join(" · ") || "—"
  }
  return String(summary)
}

function SchoolAlertsPanel() {
  const [alerts, setAlerts] = useState([])
  const [pagination, setPagination] = useState({
    page: 1,
    limit: DEFAULT_LIMIT,
    hasNext: false,
  })
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")
  const [reloadTick, setReloadTick] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    setLoading(true)
    setError("")

    FoodSafetyIncidentService.listSchoolAlerts(
      { page: pagination.page, limit: pagination.limit },
      controller.signal,
    )
      .then(result => {
        if (controller.signal.aborted) return
        setAlerts(result.items || [])
        setPagination(result.pagination)
      })
      .catch(err => {
        if (err?.name === "CanceledError" || controller.signal.aborted) return
        setError(
          extractApiError(
            err,
            "Không thể tải danh sách cảnh báo ATTP gửi tới nhà trường.",
          ).message,
        )
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })

    return () => controller.abort()
  }, [pagination.page, pagination.limit, reloadTick])

  return (
    <section className={styles.surface} aria-label="Cảnh báo an toàn thực phẩm từ cơ quan ATTP">
      <div className={styles.sectionHeader}>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <BellRing size={18} color="#d97706" aria-hidden="true" />
          <h2 className={styles.sectionTitle}>Cảnh báo liên đới từ cơ quan ATTP</h2>
        </div>
        <Button
          type="button"
          size="small"
          variant="outlined"
          color="inherit"
          startIcon={<RefreshCw size={14} />}
          onClick={() => setReloadTick(prev => prev + 1)}
          disabled={loading}
        >
          Làm mới
        </Button>
      </div>

      {error ? (
        <div className={styles.stateBox} role="alert">
          <div className={`${styles.stateIcon} ${styles.stateIconError}`}>
            <ShieldAlert size={22} />
          </div>
          <p className={styles.stateTitle}>Không thể tải danh sách cảnh báo ATTP</p>
          <p className={styles.stateDesc}>{error}</p>
          <Button
            type="button"
            variant="outlined"
            size="small"
            onClick={() => setReloadTick(prev => prev + 1)}
          >
            Thử lại
          </Button>
        </div>
      ) : loading && alerts.length === 0 ? (
        <div className={styles.stateBox} role="status">
          <CircularProgress size={26} />
          <p className={styles.stateDesc}>Đang tải cảnh báo ATTP...</p>
        </div>
      ) : alerts.length === 0 ? (
        <div className={styles.stateBox}>
          <div className={styles.stateIcon}>
            <BellRing size={22} />
          </div>
          <p className={styles.stateTitle}>Chưa có cảnh báo nào từ cơ quan ATTP</p>
          <p className={styles.stateDesc}>
            Khi cơ quan ATTP phát hiện lô hàng, nguồn cung hoặc nhà cung cấp liên quan đến thực phẩm nhà trường đã nhập, cảnh báo (mã FP-SA) sẽ hiển thị tại đây.
          </p>
        </div>
      ) : (
        <>
          <div className={styles.tableWrap}>
            <table className={styles.table} aria-label="Bảng cảnh báo ATTP">
              <thead>
                <tr>
                  <th scope="col">Mã cảnh báo</th>
                  <th scope="col">Mức liên đới</th>
                  <th scope="col">Nguyên liệu / Lô / NCC / Nguồn liên quan</th>
                  <th scope="col">Lời nhắn từ ATTP</th>
                  <th scope="col">Thời điểm gửi</th>
                </tr>
              </thead>
              <tbody>
                {alerts.map(alert => {
                  const matchMeta = getRelatedSchoolMatchMeta(alert.matchLevel)
                  return (
                    <tr key={alert.id}>
                      <td>
                        <span className={styles.codeChip}>
                          {formatCode(alert.code)}
                        </span>
                      </td>
                      <td>
                        {alert.matchLevel ? (
                          <IncidentStatusBadge
                            label={matchMeta.label}
                            tone={matchMeta.tone}
                          />
                        ) : (
                          <span className={styles.mutedText}>Cảnh báo ATTP</span>
                        )}
                      </td>
                      <td style={{ maxWidth: 320 }}>
                        <div className={styles.contextSummaryText}>
                          {formatAlertContextSummary(alert.contextSummary)}
                        </div>
                      </td>
                      <td style={{ maxWidth: 360 }}>
                        <p className={styles.proseText}>{alert.message || "—"}</p>
                      </td>
                      <td className={styles.tabularNum}>
                        {formatDateTimeVi(alert.sentAt || alert.createdAt)}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>

          <div className={styles.mobileList}>
            {alerts.map(alert => {
              const matchMeta = getRelatedSchoolMatchMeta(alert.matchLevel)
              return (
                <div key={alert.id} className={styles.mobileCard}>
                  <div className={styles.mobileCardTop}>
                    <span className={styles.codeChip}>{formatCode(alert.code)}</span>
                    {alert.matchLevel ? (
                      <IncidentStatusBadge
                        label={matchMeta.label}
                        tone={matchMeta.tone}
                      />
                    ) : null}
                  </div>
                  {alert.contextSummary ? (
                    <div className={styles.contextSummaryText}>
                      {formatAlertContextSummary(alert.contextSummary)}
                    </div>
                  ) : null}
                  <p className={styles.proseText}>{alert.message || "—"}</p>
                  <div className={styles.mutedText}>
                    {formatDateTimeVi(alert.sentAt || alert.createdAt)}
                  </div>
                </div>
              )
            })}
          </div>

          <div className={styles.paginationFooter}>
            <span className={styles.paginationInfo}>
              Trang {pagination.page} · {alerts.length} cảnh báo
            </span>
            <div className={styles.paginationActions}>
              <Button
                type="button"
                variant="outlined"
                size="small"
                disabled={pagination.page <= 1 || loading}
                onClick={() =>
                  setPagination(prev => ({ ...prev, page: prev.page - 1 }))
                }
              >
                Trang trước
              </Button>
              <Button
                type="button"
                variant="outlined"
                size="small"
                disabled={!pagination.hasNext || loading}
                onClick={() =>
                  setPagination(prev => ({ ...prev, page: prev.page + 1 }))
                }
              >
                Trang sau
              </Button>
            </div>
          </div>
        </>
      )}
    </section>
  )
}

export default SchoolAlertsPanel
