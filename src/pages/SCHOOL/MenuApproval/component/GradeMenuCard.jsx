import React from "react"
import PropTypes from "prop-types"
import { Button } from "@mui/material"
import { CheckCircle2 } from "lucide-react"
import { listToolbarStyles as lt } from "src/components/ListToolbar"
import { menuScopeLabel } from "src/utils/approvalWeek"
import MenuReview from "./MenuReview"
import MenuSchedule from "./MenuSchedule"
import styles from "./GradeMenuCard.module.scss"

const STATUS_CONFIG = {
  PENDING_APPROVAL: { label: "Chờ phê duyệt", className: lt.statusWarn },
  APPROVED: { label: "Đã phê duyệt", className: lt.statusOk },
  REVISION_REQUIRED: { label: "Yêu cầu điều chỉnh", className: lt.statusBad },
}

// Một thực đơn của một (hoặc nhiều) khối: tên khối + thao tác + bảng món tuần
function GradeMenuCard({ menu, schoolMeals = [], position, total, submitting, disabled, onApprove, onReject }) {
  const status = STATUS_CONFIG[menu.status] || { label: "Chưa gửi duyệt", className: "" }
  const scope = menuScopeLabel(menu)
  const titleId = `grade-menu-${menu.id}`
  const meta = [
    menu.title,
    menu.submittedAt && `Gửi đề xuất: ${menu.submittedAt}`,
    menu.summary?.proposer && `Người đề xuất: ${menu.summary.proposer}`,
    menu.summary?.supplier,
  ].filter(Boolean)

  return (
    <article className={styles.card} aria-labelledby={titleId}>
      <header className={styles.head}>
        <div className={styles.identity}>
          <div className={styles.titleRow}>
            <h2 id={titleId} className={styles.title} title={`Thực đơn ${position}/${total}`}>{scope}</h2>
            <span className={`${lt.status} ${status.className} ${styles.statusText}`}>{status.label}</span>
          </div>
          {meta.length > 0 && <p className={styles.meta}>{meta.join(" · ")}</p>}
        </div>

        {menu.canDecide && (
          <div className={styles.actions}>
            <Button color="error" onClick={onReject} disabled={disabled}>
              Yêu cầu chỉnh sửa
            </Button>
            <Button
              variant="contained"
              disableElevation
              startIcon={<CheckCircle2 size={17} />}
              onClick={onApprove}
              disabled={disabled}
            >
              {submitting ? "Đang xử lý..." : "Phê duyệt"}
            </Button>
          </div>
        )}
      </header>

      <MenuSchedule days={menu.days} schoolMeals={schoolMeals} label={`Thực đơn tuần ${scope}`} />

      {/* Chỉ hiện ý kiến BGH khi đã có quyết định; lúc chờ duyệt đã có nhãn trạng thái */}
      {menu.status !== "PENDING_APPROVAL" && menu.approval && (
        <MenuReview approval={menu.approval} status={menu.status} />
      )}
    </article>
  )
}

GradeMenuCard.propTypes = {
  menu: PropTypes.object.isRequired,
  schoolMeals: PropTypes.array,
  position: PropTypes.number.isRequired,
  total: PropTypes.number.isRequired,
  submitting: PropTypes.bool,
  disabled: PropTypes.bool,
  onApprove: PropTypes.func.isRequired,
  onReject: PropTypes.func.isRequired,
}

export default GradeMenuCard
