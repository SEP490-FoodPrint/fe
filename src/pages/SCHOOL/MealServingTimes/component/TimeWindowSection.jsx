import React from "react"
import { AlertCircle, CheckCircle2 } from "lucide-react"
import styles from "./TimeWindowSection.module.scss"

const BADGES = {
  saved: { className: styles.success, icon: CheckCircle2, label: "Đang áp dụng" },
  changed: { className: styles.warning, icon: AlertCircle, label: "Chưa lưu thay đổi" },
}

/** Một khối cấu hình: tiêu đề + badge trạng thái, ghi chú ngắn và lưới ô nhập. */
function TimeWindowSection({
  icon: Icon,
  title,
  status,
  emptyLabel = "Chưa thiết lập",
  note,
  fieldsLabel,
  wide = false,
  children,
}) {
  const badge = BADGES[status]
  const BadgeIcon = badge?.icon

  return (
    <section className={styles.section}>
      <div className={styles.header}>
        <Icon size={20} aria-hidden="true" className={styles.icon} />
        <h2>{title}</h2>
        <span className={`${styles.badge} ${badge ? badge.className : styles.default}`}>
          {BadgeIcon && <BadgeIcon size={13} aria-hidden="true" />}
          <span>{badge ? badge.label : emptyLabel}</span>
        </span>
      </div>
      {note && <p className={styles.note}>{note}</p>}
      {fieldsLabel && <p className={styles.fieldsLabel}>{fieldsLabel}</p>}
      <div className={`${styles.fields} ${wide ? styles.wide : ""}`}>{children}</div>
    </section>
  )
}

export default TimeWindowSection
