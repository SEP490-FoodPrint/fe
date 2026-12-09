import React, { useState } from "react"
import PropTypes from "prop-types"
import { MessageSquareText } from "lucide-react"
import useMenuReviewLog from "./useMenuReviewLog"
import { decisionLabel, formatReviewTime, visibleReviewEntries } from "./reviewLog"
import styles from "./MenuReviewLog.module.scss"

/**
 * Nhật ký nhận xét của Ban Giám hiệu, hiện gọn ở màn duyệt (BGH) và chi tiết thực đơn (nhân viên dinh dưỡng).
 * Luôn giữ lại sau khi gửi lại, khi đã duyệt, và khi bị yêu cầu chỉnh sửa lại. Chưa có nhận xét nào thì không hiện.
 * `version` (thường là trạng thái thực đơn) đổi thì tải lại.
 */
function MenuReviewLog({ menuId, version, hint, showEmpty = false, className = "" }) {
  const { items, loading, error, retry } = useMenuReviewLog(menuId, version)
  const [expanded, setExpanded] = useState(false)

  if (!menuId) return null
  if (loading && !items.length)
    return (
      <p className={styles.status} role="status">
        Đang tải nhận xét của Ban Giám hiệu…
      </p>
    )
  if (error)
    return (
      <p className={styles.status} role="alert">
        {error}{" "}
        <button type="button" className={styles.link} onClick={retry}>
          Thử lại
        </button>
      </p>
    )
  if (!items.length)
    return showEmpty ? (
      <section className={`${styles.log} ${className}`} aria-label="Nhận xét của Ban Giám hiệu">
        <header className={styles.head}>
          <MessageSquareText size={15} aria-hidden="true" className={styles.icon} />
          <span className={styles.title}>Nhận xét của Ban Giám hiệu</span>
          <span className={styles.count}>0</span>
        </header>
        <p className={styles.empty}>Ban Giám hiệu chưa có nhận xét nào cho thực đơn này.</p>
      </section>
    ) : null

  const visible = visibleReviewEntries(items, expanded)
  return (
    <section className={`${styles.log} ${className}`} aria-label="Nhận xét của Ban Giám hiệu">
      <header className={styles.head}>
        <MessageSquareText size={15} aria-hidden="true" className={styles.icon} />
        <span className={styles.title}>Nhận xét của Ban Giám hiệu</span>
        <span className={styles.count}>{items.length}</span>
        {items.length > 1 && (
          <button type="button" className={styles.link} onClick={() => setExpanded(value => !value)} aria-expanded={expanded}>
            {expanded ? "Thu gọn" : `Xem ${items.length - 1} lần trước`}
          </button>
        )}
      </header>
      <ol className={`${styles.list} ${expanded ? styles.scroll : ""}`}>
        {visible.map((item, index) => {
          const tone = item.decision === "APPROVED" ? styles.ok : styles.warn
          return (
            <li key={item.id} className={`${styles.item} ${index === 0 ? tone : ""}`}>
              <div className={styles.meta}>
                <span className={`${styles.badge} ${tone}`}>{decisionLabel(item.decision)}</span>
                {item.menuDayId && <span className={styles.tag}>Theo ngày</span>}
                <span className={styles.by}>
                  {[item.reviewer?.fullName, formatReviewTime(item.reviewedAt)].filter(Boolean).join(" · ")}
                </span>
              </div>
              {item.feedback && <p className={styles.text}>{item.feedback}</p>}
            </li>
          )
        })}
      </ol>
      {hint && <p className={styles.hint}>{hint}</p>}
    </section>
  )
}

MenuReviewLog.propTypes = {
  menuId: PropTypes.string,
  version: PropTypes.string,
  hint: PropTypes.string,
  showEmpty: PropTypes.bool,
  className: PropTypes.string,
}

export default MenuReviewLog
