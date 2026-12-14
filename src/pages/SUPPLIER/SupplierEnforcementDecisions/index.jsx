import React, { useEffect, useState } from "react"
import { Button } from "@mui/material"
import { ErrorOutlineOutlined, InfoOutlined, ReplayOutlined } from "@mui/icons-material"
import SupplierEnforcementService, {
  extractApiError,
} from "src/services/SupplierEnforcementService"
import DecisionFilterBar from "./component/DecisionFilterBar"
import DecisionListView from "./component/DecisionListView"
import { DECISION_STATUS_FILTER, normalizeStatusFilter } from "./component/decisionMeta"
import styles from "./SupplierEnforcementDecisions.module.scss"

const DEFAULT_PAGE_SIZE = 20

/**
 * v2.1 (E23): Nhà cung cấp xem quyết định chế tài và hạn chế áp lên chính mình hoặc nguồn cung
 * của mình. Chỉ đọc, không có mã phiếu sự cố.
 */
function SupplierEnforcementDecisions() {
  const [statusFilter, setStatusFilter] = useState(DECISION_STATUS_FILTER.ACTIVE)
  const [decisions, setDecisions] = useState([])
  const [pagination, setPagination] = useState({ page: 1, limit: DEFAULT_PAGE_SIZE, hasNext: false })
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  const [reloadTick, setReloadTick] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    setLoading(true)
    setError(null)

    SupplierEnforcementService.listMyActions(
      { status: statusFilter, page: pagination.page, limit: pagination.limit },
      controller.signal,
    )
      .then(result => {
        if (controller.signal.aborted) return
        setDecisions(result.items)
        setPagination(prev =>
          prev.page === result.pagination.page &&
          prev.limit === result.pagination.limit &&
          prev.hasNext === result.pagination.hasNext
            ? prev
            : result.pagination,
        )
      })
      .catch(err => {
        if (err?.name === "CanceledError" || controller.signal.aborted) return
        setDecisions([])
        setError(extractApiError(err, "Không thể tải danh sách quyết định chế tài."))
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })

    return () => controller.abort()
  }, [statusFilter, pagination.page, pagination.limit, reloadTick])

  const handleStatusChange = value => {
    setStatusFilter(normalizeStatusFilter(value))
    setDecisions([])
    setPagination(prev => ({ ...prev, page: 1, hasNext: false }))
  }

  return (
    <div className={styles.page}>
      <div className={styles.header}>
        <h1>Quyết định chế tài</h1>
      </div>

      <div className={styles.infoNote}>
        <InfoOutlined fontSize="small" aria-hidden="true" />
        <span>
          Các quyết định do cơ quan ATTP áp lên nhà cung cấp hoặc nguồn cung của bạn. Trang chỉ để xem; liên
          hệ cơ quan ATTP nếu cần giải trình.
        </span>
      </div>

      <section className={styles.surface} aria-label="Danh sách quyết định chế tài">
        <DecisionFilterBar
          statusFilter={statusFilter}
          pageCount={decisions.length}
          loading={loading}
          onStatusChange={handleStatusChange}
        />

        {error ? (
          <div className={styles.errorState} role="alert">
            <div className={styles.errorIconWrap} aria-hidden="true">
              <ErrorOutlineOutlined />
            </div>
            <p className={styles.errorTitle}>
              {error.status === 403
                ? "Bạn không có quyền xem quyết định chế tài"
                : "Không thể tải danh sách quyết định chế tài"}
            </p>
            <p className={styles.errorDesc}>{error.message}</p>
            {error.status !== 403 ? (
              <Button
                type="button"
                variant="outlined"
                color="primary"
                startIcon={<ReplayOutlined />}
                className={styles.retryBtn}
                onClick={() => setReloadTick(prev => prev + 1)}
              >
                Thử lại
              </Button>
            ) : null}
          </div>
        ) : (
          <DecisionListView
            decisions={decisions}
            loading={loading}
            statusFilter={statusFilter}
            pagination={pagination}
            onPageChange={nextPage => setPagination(prev => ({ ...prev, page: nextPage }))}
          />
        )}
      </section>
    </div>
  )
}

export default SupplierEnforcementDecisions
