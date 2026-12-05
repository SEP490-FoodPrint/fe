import React from "react"
import { AlertCircle, CheckCircle2 } from "lucide-react"
import styles from "./TimeWindowSection.module.scss"

const BADGES = {
  saved: { className: styles.success, icon: CheckCircle2, label: "Đang áp dụng" },
  changed: { className: styles.warning, icon: AlertCircle, label: "Chưa lưu" },
}

/** Một khối cấu hình 2 cột: tên + trạng thái + ghi chú bên trái, ô nhập bên phải. */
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
      <div className={styles.aside}>
        <div className={styles.header}>
          <Icon size={18} aria-hidden="true" className={styles.icon} />
          <h2>{title}</h2>
        </div>
        <span className={`${styles.badge} ${badge ? badge.className : styles.default}`}>
          {BadgeIcon && <BadgeIcon size={13} aria-hidden="true" />}
          <span>{badge ? badge.label : emptyLabel}</span>
        </span>
        {note && <p className={styles.note}>{note}</p>}
      </div>
      <div className={styles.body}>
        {fieldsLabel && <p className={styles.fieldsLabel}>{fieldsLabel}</p>}
        <div className={`${styles.fields} ${wide ? styles.wide : ""}`}>{children}</div>
      </div>
    </section>
  )
}

export default TimeWindowSection
