import React from "react"
import { ArrowLeft, CalendarDays } from "lucide-react"
import { PageTitleBar } from "src/components/ListToolbar"
import listStyles from "src/components/ListToolbar/ListToolbar.module.scss"
import styles from "./CreateMenuHeader.module.scss"

// Tiêu đề màn tạo/soạn thực đơn: cùng bộ khung với màn danh sách (nút quay lại + biểu tượng + tiêu đề, đoạn mô tả bên dưới).
export default function CreateMenuHeader({ onBack, selectedDayMenu, readOnly = false, statusLabel, title, subtitle, showStatus = true, badge = null, actions = null }) {
  const hasMeal = Boolean(selectedDayMenu?.hasMeal)
  return (
    <div className={styles.headerContainer}>
      <PageTitleBar
        before={
          <button type="button" className={styles.backBtn} onClick={onBack} aria-label="Quay lại danh sách" title="Quay lại danh sách">
            <ArrowLeft size={18} />
          </button>
        }
        icon={<CalendarDays size={20} />}
        actions={actions}
        title={
          <span className={styles.titleText}>
            {title || (readOnly ? "Xem thực đơn" : hasMeal ? "Chỉnh sửa thực đơn" : "Tạo thực đơn")}
            {showStatus && (
              <span className={styles.statusPill}>
                <span className={styles.statusDot}></span>
                {statusLabel || (hasMeal ? "Chỉnh sửa" : "Bản nháp mới")}
              </span>
            )}
            {badge}
          </span>
        }
      />
      {subtitle && (
        <p className={`${listStyles.intro} ${styles.introOffset}`}>{subtitle}</p>
      )}
    </div>
  )
}
