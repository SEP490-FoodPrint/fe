import React from "react"
import PropTypes from "prop-types"
import { Button } from "@mui/material"
import { formatDateTimeVi } from "src/components/ComplaintThread"
import {
  DECISION_STATUS_FILTER,
  formatDecisionTarget,
  getDecisionActionMeta,
  getDecisionStatusMeta,
  getTargetTypeLabel,
} from "./decisionMeta"
import styles from "./DecisionListView.module.scss"

const SKELETON_ROWS = [0, 1, 2, 3, 4]

const TONE_CLASS = {
  danger: styles.statusDanger,
  muted: styles.statusMuted,
}

function StatusText({ status }) {
  const meta = getDecisionStatusMeta(status)
  return (
    <span className={`${styles.statusText} ${TONE_CLASS[meta.tone] || styles.statusMuted}`}>
      <span className={styles.statusDot} aria-hidden="true" />
      <span>{meta.label}</span>
    </span>
  )
}

StatusText.propTypes = { status: PropTypes.string }

function DecisionListView({ decisions, loading, statusFilter, pagination, onPageChange }) {
  const currentPage = pagination?.page || 1

  if (loading && decisions.length === 0) {
    return (
      <div
        className={styles.skeletonStack}
        role="status"
        aria-live="polite"
        aria-label="Đang tải danh sách quyết định chế tài"
      >
        {SKELETON_ROWS.map(rowKey => (
          <div key={rowKey} className={styles.skeletonRow}>
            <div className={styles.skeletonBar} />
            <div className={styles.skeletonBar} />
            <div className={styles.skeletonBar} />
            <div className={styles.skeletonBar} />
            <div className={styles.skeletonBar} />
          </div>
        ))}
      </div>
    )
  }

  if (decisions.length === 0) {
    return (
      <div className={styles.emptyState}>
        <p className={styles.emptyTitle}>
          {statusFilter === DECISION_STATUS_FILTER.LIFTED
            ? "Chưa có quyết định nào đã gỡ"
            : "Không có quyết định chế tài đang hiệu lực"}
        </p>
        <p className={styles.emptyDesc}>
          {statusFilter === DECISION_STATUS_FILTER.LIFTED
            ? "Các quyết định đã được gỡ sẽ hiện ở đây."
            : "Nhà cung cấp và các nguồn cung của bạn hiện không bị hạn chế."}
        </p>
      </div>
    )
  }

  return (
    <>
      <div className={styles.tableWrap}>
        <table className={styles.table} aria-label="Danh sách quyết định chế tài">
          <thead>
            <tr>
              <th scope="col">Loại quyết định</th>
              <th scope="col">Đối tượng</th>
              <th scope="col">Lý do</th>
              <th scope="col">Hiệu lực từ</th>
              <th scope="col">Gỡ lúc</th>
              <th scope="col">Trạng thái</th>
            </tr>
          </thead>
          <tbody>
            {decisions.map(item => {
              const actionMeta = getDecisionActionMeta(item.actionType)
              return (
                <tr key={item.id} className={styles.row}>
                  <td>
                    <div className={styles.primaryText}>{actionMeta.label}</div>
                    {actionMeta.blocked ? (
                      <div className={styles.blockedText}>{actionMeta.blocked}</div>
                    ) : null}
                  </td>
                  <td>
                    <div className={styles.subLabel}>{getTargetTypeLabel(item.target?.type)}</div>
                    <div className={styles.primaryText}>{formatDecisionTarget(item.target)}</div>
                  </td>
                  <td className={styles.reasonCell}>{item.reason || "—"}</td>
                  <td className={styles.timeCell}>{formatDateTimeVi(item.effectiveAt, "—")}</td>
                  <td className={styles.timeCell}>{formatDateTimeVi(item.liftedAt, "—")}</td>
                  <td>
                    <StatusText status={item.status} />
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

      <ul className={styles.mobileList} aria-label="Danh sách quyết định chế tài">
        {decisions.map(item => {
          const actionMeta = getDecisionActionMeta(item.actionType)
          return (
            <li key={item.id} className={styles.mobileCard}>
              <div className={styles.mobileTop}>
                <span className={styles.mobileTitle}>{actionMeta.label}</span>
                <StatusText status={item.status} />
              </div>
              <div className={styles.mobileMetaList}>
                <div className={styles.mobileMetaRow}>
                  <span>{getTargetTypeLabel(item.target?.type)}</span>
                  <span className={styles.mobileMetaValue}>{formatDecisionTarget(item.target)}</span>
                </div>
                <div className={styles.mobileMetaRow}>
                  <span>Hiệu lực từ</span>
                  <span className={styles.mobileMetaValue}>
                    {formatDateTimeVi(item.effectiveAt, "—")}
                  </span>
                </div>
                {item.liftedAt ? (
                  <div className={styles.mobileMetaRow}>
                    <span>Gỡ lúc</span>
                    <span className={styles.mobileMetaValue}>{formatDateTimeVi(item.liftedAt, "—")}</span>
                  </div>
                ) : null}
              </div>
              {item.reason ? <p className={styles.mobileReason}>{item.reason}</p> : null}
            </li>
          )
        })}
      </ul>

      <div className={styles.paginationFooter}>
        <span className={styles.paginationInfo}>
          Trang {currentPage} · Hiển thị {decisions.length} quyết định
        </span>
        <div className={styles.paginationActions}>
          <Button
            type="button"
            variant="outlined"
            disabled={currentPage <= 1 || loading}
            onClick={() => onPageChange(currentPage - 1)}
          >
            Trước
          </Button>
          <Button
            type="button"
            variant="outlined"
            disabled={!pagination?.hasNext || loading}
            onClick={() => onPageChange(currentPage + 1)}
          >
            Sau
          </Button>
        </div>
      </div>
    </>
  )
}

DecisionListView.propTypes = {
  decisions: PropTypes.arrayOf(
    PropTypes.shape({
      id: PropTypes.string.isRequired,
      actionType: PropTypes.string,
      target: PropTypes.shape({
        type: PropTypes.string,
        id: PropTypes.string,
        name: PropTypes.string,
        facilityCode: PropTypes.string,
      }),
      reason: PropTypes.string,
      effectiveAt: PropTypes.string,
      liftedAt: PropTypes.string,
      status: PropTypes.string,
    }),
  ).isRequired,
  loading: PropTypes.bool,
  statusFilter: PropTypes.string.isRequired,
  pagination: PropTypes.shape({
    page: PropTypes.number,
    limit: PropTypes.number,
    hasNext: PropTypes.bool,
  }),
  onPageChange: PropTypes.func.isRequired,
}

export default DecisionListView
