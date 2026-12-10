import React from "react"
import PropTypes from "prop-types"
import { STATUS_LABELS, dateTime, dmy, onOffLabel } from "./policyFormat"
import styles from "./PolicyChangeRow.module.scss"

/** Một lần đổi trong lịch sử: đổi gì, từ ngày nào, ai đặt, vì sao. */
export default function PolicyChangeRow({ change }) {
  const cancelled = change.status === "CANCELLED"
  return (
    <li className={`${styles.row} ${cancelled ? styles.cancelled : ""}`}>
      <div className={styles.head}>
        <span className={styles.title}>
          {onOffLabel(change.enabled)} từ {dmy(change.effectiveFrom)}
        </span>
        <span className={`${styles.status} ${styles[`status_${change.status}`] || ""}`}>
          {STATUS_LABELS[change.status] || change.status}
        </span>
      </div>
      <p className={styles.reason}>{change.reason}</p>
      <p className={styles.meta}>
        {change.requestedBy?.fullName} · {dateTime(change.requestedAt)}
        {cancelled && change.cancelledBy && (
          <>
            {" "}
            · Huỷ bởi {change.cancelledBy.fullName} lúc {dateTime(change.cancelledAt)}
          </>
        )}
      </p>
    </li>
  )
}

PolicyChangeRow.propTypes = {
  change: PropTypes.shape({
    enabled: PropTypes.bool,
    effectiveFrom: PropTypes.string,
    reason: PropTypes.string,
    status: PropTypes.string,
    requestedAt: PropTypes.string,
    requestedBy: PropTypes.shape({ fullName: PropTypes.string }),
    cancelledAt: PropTypes.string,
    cancelledBy: PropTypes.shape({ fullName: PropTypes.string }),
  }).isRequired,
}
