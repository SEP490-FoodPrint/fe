import React from "react"
import PropTypes from "prop-types"
import { Chip } from "@mui/material"
import {
  APPLY_STATUS,
  REQUEST_STATUS,
  formatDateTime,
  formatRatePercent,
} from "./wasteRateRequestFormat"
import styles from "./WasteRateRequestCard.module.scss"

/** Một đề xuất đổi tỷ lệ hao hụt: ai gửi / duyệt, khi nào, từng nguyên liệu cũ → mới (TASK-30). */
function WasteRateRequestCard({ request, actions }) {
  const status = REQUEST_STATUS[request.status] || REQUEST_STATUS.PENDING
  return (
    <article className={styles.card}>
      <div className={styles.head}>
        <div>
          <p className={styles.meta}>
            {request.requestedBy.fullName} gửi lúc {formatDateTime(request.requestedAt)}
          </p>
          {request.reviewedBy && (
            <p className={styles.meta}>
              {request.reviewedBy.fullName}{" "}
              {request.status === "REJECTED" ? "từ chối" : "duyệt"} lúc{" "}
              {formatDateTime(request.reviewedAt)}
            </p>
          )}
        </div>
        <Chip size="small" color={status.tone} label={status.label} />
      </div>
      <p className={styles.reason}>
        <strong>Lý do:</strong> {request.reason}
      </p>
      {request.reviewNote && (
        <p className={styles.reason}>
          <strong>Ghi chú BGH:</strong> {request.reviewNote}
        </p>
      )}
      <table className={styles.items}>
        <thead>
          <tr>
            <th>Nguyên liệu</th>
            <th>Tỷ lệ cũ</th>
            <th>Tỷ lệ đề xuất</th>
            {request.status === "APPROVED" && <th>Áp dụng</th>}
          </tr>
        </thead>
        <tbody>
          {request.items.map(item => {
            const apply = APPLY_STATUS[item.applyStatus]
            return (
              <tr key={item.id}>
                <td>{item.ingredientName}</td>
                <td>{formatRatePercent(item.oldRate)}</td>
                <td>{formatRatePercent(item.newRate)}</td>
                {request.status === "APPROVED" && (
                  <td>
                    {apply?.label}
                    {item.appliedAt ? ` · ${formatDateTime(item.appliedAt)}` : ""}
                    {item.note ? ` · ${item.note}` : ""}
                  </td>
                )}
              </tr>
            )
          })}
        </tbody>
      </table>
      {actions && <div className={styles.actions}>{actions}</div>}
    </article>
  )
}

WasteRateRequestCard.propTypes = {
  request: PropTypes.shape({
    status: PropTypes.string.isRequired,
    reason: PropTypes.string.isRequired,
    requestedAt: PropTypes.string.isRequired,
    requestedBy: PropTypes.shape({ fullName: PropTypes.string }).isRequired,
    reviewedBy: PropTypes.shape({ fullName: PropTypes.string }),
    reviewedAt: PropTypes.string,
    reviewNote: PropTypes.string,
    items: PropTypes.arrayOf(PropTypes.object).isRequired,
  }).isRequired,
  actions: PropTypes.node,
}

export default WasteRateRequestCard
