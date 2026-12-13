import React, { useMemo } from "react"
import { useNavigate } from "react-router-dom"
import { mealLabel } from "src/utils/schoolMeals"
import styles from "./MenuDetailHeader.module.scss"
import ROUTER from "src/router/ROUTER"
import { isMenuEditable, MENU_PENDING_LOCK_MESSAGE } from "../../menuEditable"
import { getMenuISOWeek } from "src/services/MenuService/adapter"

/**
 * Định dạng tiêu đề thực đơn hiển thị theo tuần (VD: "Thực đơn Tuần 47 (Toàn trường)"),
 * loại bỏ hoàn toàn ngày tháng khỏi tiêu đề theo yêu cầu người dùng.
 */
function formatWeeklyMenuTitle(menu) {
  if (!menu) return "Thực đơn"
  const weekNum = menu.weekNumber || getMenuISOWeek(menu)
  let title = menu.rawWeeklyTitle || menu.name || "Thực đơn"

  if (weekNum) {
    if (/tuần\s+\d{1,2}\/\d{1,2}\s*[-–—]\s*\d{1,2}\/\d{1,2}/i.test(title)) {
      title = title.replace(/tuần\s+\d{1,2}\/\d{1,2}\s*[-–—]\s*\d{1,2}\/\d{1,2}/gi, `Tuần ${weekNum}`)
    } else if (/tuần\s+\d{1,2}\/\d{1,2}/i.test(title)) {
      title = title.replace(/tuần\s+\d{1,2}\/\d{1,2}/gi, `Tuần ${weekNum}`)
    } else if (!/tuần\s+\d+/i.test(title)) {
      const scope = menu.targetScope || (menu.isSchoolWide ? "Toàn trường" : "")
      title = `Thực đơn dinh dưỡng tuần ${weekNum}${scope ? ` (${scope})` : ""}`
    }
  }

  // Đảm bảo không còn ngày tháng sót lại trong cụm từ tuần
  title = title.replace(/\s*\(\d{1,2}\/\d{1,2}\s*[-–—]\s*\d{1,2}\/\d{1,2}\)/g, "")
  // Bỏ phần mô tả phụ sau "Tuần N" (vd. "Thực đơn Tuần 11 - Dinh dưỡng chuẩn Quốc Tế" -> "Thực đơn Tuần 11")
  title = title.replace(/^(.*?tuần\s+\d+)\s*[-–—:]\s+.*$/i, "$1")
  return title
}

function getDayOfWeekLabel(dateISO) {
  if (!dateISO) return ""
  const d = new Date(dateISO)
  if (isNaN(d.getTime())) return ""
  const labels = ["Chủ nhật", "Thứ Hai", "Thứ Ba", "Thứ Tư", "Thứ Năm", "Thứ Sáu", "Thứ Bảy"]
  return labels[d.getDay()] || ""
}

export default function MenuDetailHeader({
  menu,
  menuId,
  schoolMeals = [],
  onSubmitApproval,
  submitting = false,
  onEdit,
  onDeleteDraft,
  canDeleteDraft = false,
  onOpenTrace,
}) {
  const navigate = useNavigate()
  const isApproved = String(menu?.status || "").toUpperCase() === "APPROVED" ||
                     String(menu?.weeklyStatus || "").toUpperCase() === "APPROVED"
  const isPending = menu?.status === "PENDING_APPROVAL" || menu?.weeklyStatus === "PENDING_APPROVAL"
  const canEdit = !isApproved && !isPending && isMenuEditable(menu?.status)
  const canSubmit = menu?.status === "DRAFT" || menu?.status === "REVISION_REQUESTED" || menu?.status === "REVISION_REQUIRED"
  // BGH đã yêu cầu sửa: nhân viên dinh dưỡng sửa xong thì "gửi lại".
  const isRevision = menu?.status === "REVISION_REQUESTED" || menu?.status === "REVISION_REQUIRED"

  const displayTitle = useMemo(() => formatWeeklyMenuTitle(menu), [menu])
  const dayOfWeek = useMemo(() => getDayOfWeekLabel(menu?.rawDate), [menu?.rawDate])

  const getStatusBadge = (status) => {
    switch (status) {
      case "REVISION_REQUESTED":
      case "REVISION_REQUIRED":
        return <span className={`${styles.statusBadge} ${styles.revision}`}>Yêu cầu chỉnh sửa</span>
      case "APPROVED":
        return <span className={`${styles.statusBadge} ${styles.approved}`}>Đã phê duyệt</span>
      case "PENDING_APPROVAL":
        return <span className={`${styles.statusBadge} ${styles.pending}`}>Chờ BGH duyệt</span>
      case "DRAFT":
      default:
        return <span className={`${styles.statusBadge} ${styles.draft}`}>Bản nháp</span>
    }
  }

  return (
    <div className={styles.headerContainer}>
      {/* Hàng trên: Tiêu đề Thực đơn Tuần XX + Trạng thái phê duyệt + Nhóm nút hành động */}
      <div className={styles.titleRow}>
        <div className={styles.titleLeftGroup}>
          <h1 className={styles.pageTitle}>{displayTitle}</h1>
          {getStatusBadge(menu?.status)}
        </div>

        {/* Nút hành động bên phải */}
        <div className={styles.actionButtons}>
          <button
            type="button"
            className={styles.btnSecondary}
            onClick={() => navigate(ROUTER.SCHOOL_MENU_PLANNING)}
          >
            <span className="material-symbols-outlined text-[18px]">arrow_back</span>
            <span>Danh sách</span>
          </button>

          {/* Nút Truy xuất suất ăn */}
          <button
            type="button"
            className={styles.btnTrace}
            onClick={onOpenTrace}
            title="Truy xuất nguồn gốc bữa ăn theo khối"
          >
            <span className="material-symbols-outlined text-[18px]">qr_code_scanner</span>
            <span>Truy xuất theo khối</span>
          </button>

          {canDeleteDraft && onDeleteDraft && (
            <button
              type="button"
              className={styles.btnDanger}
              onClick={onDeleteDraft}
              title="Xóa bản nháp thực đơn tuần này"
            >
              <span className="material-symbols-outlined text-[18px]">delete_outline</span>
              <span>Xóa bản nháp</span>
            </button>
          )}

          {canEdit && onEdit && (
            <button
              type="button"
              className={styles.btnEdit}
              onClick={onEdit}
            >
              <span className="material-symbols-outlined text-[18px]">edit</span>
              <span>Chỉnh sửa</span>
            </button>
          )}

          {isPending && !isApproved && (
            <button
              type="button"
              className={styles.btnPrimary}
              disabled
              title={MENU_PENDING_LOCK_MESSAGE}
            >
              <span className="material-symbols-outlined text-[18px]">schedule</span>
              <span>Chờ BGH duyệt</span>
            </button>
          )}

          {canSubmit && !isPending && (
            <button
              type="button"
              className={styles.btnPrimary}
              onClick={onSubmitApproval}
              disabled={submitting}
              aria-busy={submitting || undefined}
              data-state={submitting ? "sending" : undefined}
            >
              {submitting ? (
                <span className={styles.spinner} aria-hidden="true" />
              ) : (
                <span className="material-symbols-outlined text-[18px]">send</span>
              )}
              <span>{submitting ? "Đang gửi…" : isRevision ? "Gửi lại BGH duyệt" : "Gửi BGH duyệt"}</span>
            </button>
          )}
        </div>
      </div>

      {/* Hàng dưới: Thanh metadata ngày phục vụ, ca ăn gọn gàng (đã bỏ mã theo yêu cầu) */}
      <div className={styles.metaInfoRow}>
        <span className={styles.dateInfo}>
          <span className="material-symbols-outlined text-[16px] text-slate-400">calendar_today</span>
          <span>{dayOfWeek ? `${dayOfWeek}, ${menu?.date}` : menu?.date}</span>
        </span>
        <span className={styles.divider}>•</span>
        <span className={styles.mealBadge}>
          {mealLabel(menu?.mealType, schoolMeals, menu?.mealName || menu?.mealTypeLabel)}
        </span>
      </div>
    </div>
  )
}
