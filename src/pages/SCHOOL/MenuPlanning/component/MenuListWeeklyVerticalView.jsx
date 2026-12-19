import React, { useState, useEffect, useMemo } from "react"
import { mealLabel, orderMealCodes } from "src/utils/schoolMeals"
import { applicableMeals } from "src/utils/menuMeals"
import {
  Calendar,
  Utensils,
  Coffee,
  Sparkles,
  Eye,
  Edit2,
  AlertTriangle,
  Plus,
  Send,
  CheckCircle2,
  Clock,
  FileEdit,
  AlertCircle,
  CalendarCheck,
  CalendarOff,
  MessageSquareText,
  Trash2,
} from "lucide-react"
import { isDraftMenuDeletable } from "../menuEditable"
import { dayTintStyle } from "src/utils/dayTint"
import styles from "./MenuListWeeklyVerticalView.module.scss"
import useMenuRevisionReview from "src/services/MenuService/useMenuRevisionReview"
import MenuRevisionNotice from "./MenuRevisionNotice"
import MenuReviewLogDialog from "src/components/MenuReviewLog/MenuReviewLogDialog"
import useMenuReviewLog from "src/components/MenuReviewLog/useMenuReviewLog"

export default function MenuListWeeklyVerticalView({
  schoolDays = [],
  menus = [],
  allMenus = menus,
  mealTypeFilter = "all",
  mealTypeFilterCodes = null,
  schoolMeals = [],
  activeMeals = [],
  onViewDetail,
  onEditMenu,
  onNavigateCreate,
  selectedWeekLabel = "",
  weeklyMenuTitle = "",
  targetScope = "",
  isCurrentWeek = false,
  weekStatus: propWeekStatus,
  onSubmitWeeklyMenu,
  onResubmitWeeklyMenu,
  onDeleteWeeklyMenu,
}) {
  // Mobile day switcher: 'ALL' hoặc dayOfWeek (1..5)
  const todayDay = schoolDays.find((d) => d.isToday)
  const [selectedDayOfWeek, setSelectedDayOfWeek] = useState(
    todayDay ? todayDay.dayOfWeek : 1
  )

  useEffect(() => {
    if (todayDay) {
      setSelectedDayOfWeek(todayDay.dayOfWeek)
    }
  }, [todayDay])

  // Trạng thái chung của cả tuần
  const weekStatus = useMemo(() => {
    if (propWeekStatus) return propWeekStatus
    const savedStatus = allMenus[0]?.weeklyStatus
    if (savedStatus) return savedStatus
    const dayStatuses = allMenus.map((m) => m.status).filter(Boolean)
    if (dayStatuses.includes("REVISION_REQUESTED")) return "REVISION_REQUESTED"
    if (dayStatuses.includes("PENDING_APPROVAL")) return "PENDING_APPROVAL"
    if (dayStatuses.includes("DRAFT")) return "DRAFT"
    if (dayStatuses.length > 0) return dayStatuses[0]
    return "DRAFT"
  }, [propWeekStatus, allMenus])

  const weeklyMenuId = allMenus[0]?.weeklyMenuId || allMenus[0]?.id
  // Nút "Nhận xét của BGH": đếm mọi lần duyệt và yêu cầu chỉnh sửa; tải lại khi trạng thái tuần đổi.
  const reviewLog = useMenuReviewLog(weeklyMenuId, weekStatus)
  const [reviewLogOpen, setReviewLogOpen] = useState(false)
  const { review, loading: reviewLoading, error: reviewError, retry: retryReview } =
    useMenuRevisionReview(weeklyMenuId, weekStatus === "REVISION_REQUESTED")

  // Quyền chỉnh sửa: Chỉ tuần DRAFT hoặc REVISION_REQUESTED mới được sửa/thêm
  const canEditWeeklyMenu =
    weekStatus === "DRAFT" || weekStatus === "REVISION_REQUESTED"
  const canDeleteDraft = useMemo(
    () =>
      isDraftMenuDeletable({
        status: weekStatus,
        submittedAt: allMenus.some((menu) => Boolean(menu.submittedAt)),
        reviewCount: reviewLog.items.length,
      }),
    [weekStatus, allMenus, reviewLog.items.length],
  )

  const getWeekStatusLabel = (status) => {
    switch (status) {
      case "REVISION_REQUESTED":
        return "Yêu cầu chỉnh sửa"
      case "PENDING_APPROVAL":
        return "Chờ BGH duyệt"
      case "DRAFT":
        return "Bản nháp"
      case "APPROVED":
      default:
        return "Đã duyệt"
    }
  }

  const menuOptionalMealIds = useMemo(() => {
    const ids = allMenus.flatMap((m) =>
      Array.isArray(m?.optionalMealIds) ? m.optionalMealIds : [],
    )
    return [...new Set(ids)]
  }, [allMenus])

  const menuApplicableMeals = useMemo(() => {
    if (!schoolMeals.length) return activeMeals
    return applicableMeals(schoolMeals, menuOptionalMealIds)
  }, [schoolMeals, activeMeals, menuOptionalMealIds])

  const displayMealCodes = useMemo(() => {
    return orderMealCodes(
      [
        ...menuApplicableMeals.map((m) => m.code),
        ...allMenus.filter((m) => m.dishes?.length > 0).map((m) => m.mealType),
      ],
      schoolMeals,
    )
  }, [menuApplicableMeals, allMenus, schoolMeals])

  const visibleMealCodes = useMemo(
    () =>
      displayMealCodes.filter(
        (code) =>
          mealTypeFilter === "all" ||
          (mealTypeFilterCodes ? mealTypeFilterCodes.includes(code) : mealTypeFilter === code),
      ),
    [displayMealCodes, mealTypeFilter, mealTypeFilterCodes],
  )

  // Đánh giá dữ liệu & tiến độ nhập liệu của từng ngày
  const dayEvaluations = useMemo(() => {
    const map = {}
    schoolDays.forEach((sd) => {
      // 1. Ngày nghỉ theo setup BGH: Không bắt buộc có ca ăn
      if (sd.isHoliday) {
        map[sd.dayOfWeek] = {
          isHoliday: true,
          holidayReason: sd.holidayReason,
          hasAllMeals: false,
          mealsByCode: {},
          progress: {
            type: "HOLIDAY",
            label: "Nghỉ",
            badgeClass: styles.badgeHoliday,
            IconComponent: CalendarOff,
            note: sd.holidayReason,
          },
          hasAllergy: false,
        }
        return
      }

      const dayMenus = menus.filter(
        (m) => m.rawDate === sd.dateISO || m.date === sd.dateVN
      )
      const savedDayMenus = allMenus.filter(m => m.rawDate === sd.dateISO || m.date === sd.dateVN)
      const requiredCodes = menuApplicableMeals.length
        ? menuApplicableMeals.map((m) => m.code)
        : displayMealCodes
      const missingMeals = requiredCodes.filter(
        (code) => !savedDayMenus.some((m) => m.mealType === code && m.dishes?.length),
      )
      const hasAnySavedDish = savedDayMenus.some(m => m.dishes?.length)
      const hasAllMeals = requiredCodes.length > 0 && missingMeals.length === 0

      let progress
      if (!hasAnySavedDish) {
        // Chưa có món: không hiện nhãn ở thứ đó
        progress = null
      } else if (!hasAllMeals) {
        const missingLabel = missingMeals.length === 1
          ? `Thiếu ${mealLabel(missingMeals[0], schoolMeals).toLowerCase()}`
          : `Thiếu ${missingMeals.length} bữa`
        progress = { type: "PARTIAL", label: missingLabel, badgeClass: styles.badgePartial, IconComponent: AlertCircle }
      } else {
        // Mỗi thứ chỉ báo đủ/thiếu bữa; trạng thái duyệt là của cả tuần, không hiện theo ngày.
        progress = { type: "COMPLETED", label: "Đủ bữa", badgeClass: styles.badgeCompleted, IconComponent: CheckCircle2 }
      }

      const mealsByCode = {}
      displayMealCodes.forEach((mealCode) => {
        const dayMenu = dayMenus.find((m) => m.mealType === mealCode) || null
        const savedMenu = savedDayMenus.find((m) => m.mealType === mealCode) || null
        mealsByCode[mealCode] = {
          menu: dayMenu,
          dishes: dayMenu?.dishes || [],
          hasDishes: Boolean(savedMenu?.dishes?.length),
        }
      })

      map[sd.dayOfWeek] = {
        hasAllMeals,
        mealsByCode,
        seasonings: [...new Set(dayMenus.flatMap(menu => menu.seasonings || [])
          .map(item => typeof item === "string" ? item : item.name).filter(Boolean))],
        progress,
        hasAllergy: dayMenus.some((menu) => menu.hasAllergyMenu),
      }
    })
    return map
  }, [schoolDays, menus, allMenus, displayMealCodes, menuApplicableMeals, schoolMeals])

  // Thống kê tiến độ nhập liệu của tuần (bỏ qua ngày nghỉ BGH)
  const weekProgressStats = useMemo(() => {
    let completedDays = 0
    let totalSchoolDays = 0
    schoolDays.forEach((sd) => {
      if (sd.isHoliday) return
      totalSchoolDays += 1
      const dayData = dayEvaluations[sd.dayOfWeek]
      if (dayData && dayData.hasAllMeals) {
        completedDays += 1
      }
    })
    const isAllCompleted = completedDays === totalSchoolDays && totalSchoolDays > 0
    return { completedDays, totalDays: totalSchoolDays, isAllCompleted }
  }, [schoolDays, dayEvaluations])

  // Badge trạng thái của CẢ TUẦN
  const renderWeekStatusBadge = (status) => {
    switch (status) {
      case "REVISION_REQUESTED":
        return (
          <span
            className={`${styles.weekStatusBadge} ${styles.statusRevision}`}
            title="Ban Giám Hiệu yêu cầu chỉnh sửa thực đơn tuần này"
          >
            <AlertTriangle size={13} />
            <span>Yêu cầu sửa</span>
          </span>
        )
      case "PENDING_APPROVAL":
        return (
          <span
            className={`${styles.weekStatusBadge} ${styles.statusPending}`}
            title="Thực đơn tuần này đang chờ BGH phê duyệt"
          >
            <Clock size={13} />
            <span>Chờ BGH duyệt</span>
          </span>
        )
      case "DRAFT":
        return (
          <span
            className={`${styles.weekStatusBadge} ${styles.statusDraft}`}
            title="Thực đơn tuần này đang là bản nháp soạn thảo của Y tế"
          >
            <FileEdit size={13} />
            <span>Bản nháp</span>
          </span>
        )
      case "APPROVED":
      default:
        return (
          <span
            className={`${styles.weekStatusBadge} ${styles.statusApproved}`}
            title="Thực đơn tuần này đã được Ban Giám Hiệu phê duyệt chính thức"
          >
            <CheckCircle2 size={13} />
            <span>Đã duyệt</span>
          </span>
        )
    }
  }

  return (
    <div className={styles.verticalWeeklyContainer}>
      {/* 1. Bar điều khiển tuần: Gọn gàng trên 1 dòng duy nhất */}
      <div className={styles.topControlBar}>
        <div className={styles.menuMetaGroup}>
          <div className={styles.menuIconBadge}>
            <Utensils size={15} />
          </div>

          <h2 className={styles.weeklyMenuTitle}>
            {weeklyMenuTitle || "Thực đơn tuần"}
          </h2>

          <div className={styles.metaDivider} />

          {/* Badge trạng thái tuần */}
          {renderWeekStatusBadge(weekStatus)}

          {/* Đối tượng áp dụng (dạng text tinh gọn) */}
          {targetScope && (
            <span className={styles.targetScopeText}>
              • {targetScope}
            </span>
          )}

          {/* Tiến độ khi DRAFT (dạng text tinh gọn) */}
          {weekStatus === "DRAFT" && (
            <span className={styles.weekProgressText}>
              • Tiến độ: <strong>{weekProgressStats.completedDays}/{weekProgressStats.totalDays} ngày</strong>
            </span>
          )}
        </div>

        {/* Cụm nút thao tác bên phải */}
        <div className={styles.topActionsGroup}>
          {/* Nhận xét của BGH: luôn có, kèm số lần nhận xét (kể cả các lần yêu cầu chỉnh sửa cũ) */}
          {weeklyMenuId && (
            <button
              type="button"
              className={styles.reviewLogBtn}
              onClick={() => setReviewLogOpen(true)}
              title="Xem nhận xét của Ban Giám hiệu cho thực đơn tuần này"
              aria-label={`Nhận xét của BGH, ${reviewLog.items.length} nhận xét`}
            >
              <MessageSquareText size={14} aria-hidden="true" />
              <span>Nhận xét của BGH</span>
              {reviewLog.items.length > 0 && <span className={styles.reviewLogCount}>{reviewLog.items.length}</span>}
            </button>
          )}

          {/* Nút Xóa bản nháp khi DRAFT chưa từng gửi duyệt */}
          {canDeleteDraft && onDeleteWeeklyMenu && (
            <button
              type="button"
              className={styles.deleteWeekBtn}
              onClick={onDeleteWeeklyMenu}
              title="Xóa bản nháp thực đơn tuần này"
            >
              <Trash2 size={13} aria-hidden="true" />
              <span>Xóa bản nháp</span>
            </button>
          )}

          {/* Nút Gửi BGH duyệt khi DRAFT */}
          {weekStatus === "DRAFT" && (
            <button
              type="button"
              className={`${styles.submitWeekBtn} ${weekProgressStats.isAllCompleted ? styles.submitActive : styles.submitDisabled
                }`}
              disabled={!weekProgressStats.isAllCompleted}
              onClick={onSubmitWeeklyMenu}
              title={
                weekProgressStats.isAllCompleted
                  ? "Gửi thực đơn cả tuần cho Ban Giám Hiệu phê duyệt"
                  : `Chưa thể gửi: Còn ${weekProgressStats.totalDays - weekProgressStats.completedDays} ngày chưa hoàn tất`
              }
            >
              <Send size={13} />
              <span>Gửi BGH duyệt</span>
            </button>
          )}

          {/* Nút Gửi lại BGH duyệt khi REVISION_REQUESTED */}
          {weekStatus === "REVISION_REQUESTED" && (
            <button
              type="button"
              className={styles.resubmitWeekBtn}
              disabled={!weekProgressStats.isAllCompleted}
              onClick={onResubmitWeeklyMenu}
              title="Gửi lại thực đơn đã chỉnh sửa cho Ban Giám Hiệu phê duyệt"
            >
              <Send size={13} />
              <span>Gửi lại BGH</span>
            </button>
          )}
        </div>
      </div>

      {weekStatus === "APPROVED" && weekProgressStats.totalDays > 0 && !weekProgressStats.isAllCompleted && (
        <div className={styles.weekFeedbackBanner} role="status">
          <AlertTriangle size={16} className={styles.feedbackIcon} />
          <p className={styles.feedbackText}>Thực đơn đang được ghi nhận đã duyệt nhưng chưa đủ ngày/bữa ăn. Chỉ {weekProgressStats.completedDays}/{weekProgressStats.totalDays} ngày đủ hai bữa; các ngày trống chưa có thực đơn.</p>
        </div>
      )}

      <MenuReviewLogDialog
        open={reviewLogOpen}
        menuId={weeklyMenuId}
        version={weekStatus}
        title={[weeklyMenuTitle, targetScope].filter(Boolean).join(" · ")}
        onClose={() => setReviewLogOpen(false)}
      />

      {/* Banner phản hồi BGH nếu tuần có yêu cầu chỉnh sửa */}
      {weekStatus === "REVISION_REQUESTED" && (
        <MenuRevisionNotice review={review} loading={reviewLoading} error={reviewError} onRetry={retryReview} />
      )}

      {/* 2. Dải chọn ngày trên điện thoại */}
      <div className={styles.mobileDayBar}>
        <div className={styles.mobileDayList}>
          {schoolDays.map((day) => {
            const isSelected = selectedDayOfWeek === day.dayOfWeek
            return (
              <button
                key={day.dayOfWeek}
                type="button"
                className={`${styles.mobileDayPill} ${isSelected ? styles.mobileDayPillActive : ""
                  } ${day.isToday ? styles.mobileDayPillToday : ""} ${day.isHoliday ? styles.mobileDayPillHoliday : ""
                  }`}
                onClick={() => setSelectedDayOfWeek(day.dayOfWeek)}
              >
                <span className={styles.pillIndex}>
                  {day.dayLabel?.slice(0, 7)}
                  {day.isHoliday ? " (Nghỉ)" : ""}
                </span>
                <span className={styles.pillDate}>{day.dateVN?.slice(0, 5)}</span>
                {day.isToday && <span className={styles.pillDot} />}
              </button>
            )
          })}
          <button
            type="button"
            className={`${styles.mobileDayPill} ${selectedDayOfWeek === "ALL" ? styles.mobileDayPillActive : ""
              }`}
            onClick={() => setSelectedDayOfWeek("ALL")}
          >
            <span className={styles.pillIndex}>Cả tuần</span>
            <span className={styles.pillDate}>5 ngày</span>
          </button>
        </div>
      </div>

      {/* 3. LƯỚI 5 CỘT THỰC ĐƠN DỌC - CÁC BỮA THẲNG HÀNG NHAU 100% */}
      <div className={styles.weeklyGridWrapper}>
        <div
          className={`${styles.weeklyGrid} ${mealTypeFilter !== "all" ? styles.singleMealGrid : ""}`}
          style={{ "--menu-grid-rows": visibleMealCodes.length + 2 }}
        >
          {schoolDays.map((sd) => {
            const dayData = dayEvaluations[sd.dayOfWeek] || {}
            const {
              mealsByCode = {},
              seasonings = [],
              progress,
              hasAllergy,
            } = dayData

            const isHiddenOnMobile =
              selectedDayOfWeek !== "ALL" && selectedDayOfWeek !== sd.dayOfWeek

            const ProgressIcon = progress?.IconComponent || CheckCircle2

            return (
              <div
                key={sd.dayOfWeek}
                className={`${styles.dayColItem} ${isHiddenOnMobile ? styles.mobileHidden : ""
                  }`}
              >
                <div
                  className={`${styles.dayCard} ${sd.isToday ? styles.todayDayCard : ""
                    } ${sd.isHoliday ? styles.holidayDayCard : ""}`}
                  style={dayTintStyle(sd.dateISO, { holiday: sd.isHoliday })}
                >
                  {/* HÀNG 1: Header Cột Ngày - CHIỀU CAO CỐ ĐỊNH 64px ĐỒNG BỘ CẢ 5 NGÀY */}
                  <div className={styles.dayHeader}>
                    <div className={styles.dayTitleRow}>
                      <div className={styles.dayTitleLeft}>
                        <span className={styles.dayLabel}>{sd.dayLabel}</span>
                      </div>

                      {progress && (
                        <span
                          className={`${styles.dayProgressBadge} ${progress.badgeClass}`}
                          title={
                            progress.note
                              ? `BGH: ${progress.note}`
                              : `Tiến độ ngày: ${progress.label}`
                          }
                        >
                          <ProgressIcon size={12} />
                          <span>{progress.label}</span>
                        </span>
                      )}
                    </div>

                    <div className={styles.dayDateRow}>
                      <span className={styles.dayDateText}>{sd.dateVN}</span>
                      {hasAllergy && (
                        <span
                          className={styles.allergyTag}
                          title="Có học sinh dị ứng cần thực đơn riêng trong ngày này"
                        >
                          <AlertTriangle size={11} />
                          <span>Dị ứng</span>
                        </span>
                      )}
                    </div>
                  </div>

                  {/* THÂN THỰC ĐƠN HOẶC THẺ NGÀY NGHỈ */}
                  {sd.isHoliday ? (
                    <div className={styles.holidayCardBody}>
                      <div className={styles.holidayIconWrap}>
                        <CalendarOff size={24} className={styles.holidayIcon} />
                      </div>
                      <div className={styles.holidayReasonBox} title={sd.holidayReason || "Ngày nghỉ toàn trường"}>
                        <span className={styles.holidayReasonText}>
                          {sd.holidayReason || "Ngày nghỉ toàn trường"}
                        </span>
                      </div>
                      <span className={styles.holidaySubText}>Không phục vụ ăn bán trú</span>
                    </div>
                  ) : (
                    <div className={styles.dayMealsBody}>
                      {visibleMealCodes.map((mealCode, mealIdx) => {
                          const mealEntry = mealsByCode[mealCode] || { menu: null, dishes: [], hasDishes: false }
                          const resolvedMenu = mealEntry.menu
                          const mealDishes = mealEntry.dishes || []
                          const hasMealDishes = mealEntry.hasDishes
                          const canEditMeal = canEditWeeklyMenu && Boolean(resolvedMenu) && resolvedMenu.status !== "APPROVED"
                          const isPrimaryTone = mealIdx % 2 === 0
                          const MealIcon = isPrimaryTone ? Utensils : Coffee
                          const label = mealLabel(mealCode, schoolMeals, resolvedMenu?.mealName)

                          return (
                            <div key={mealCode} className={styles.mealBlock}>
                              <div className={isPrimaryTone ? styles.lunchBanner : styles.afternoonBanner}>
                                <div className={styles.bannerLeft}>
                                  <MealIcon size={13} className={isPrimaryTone ? styles.lunchIcon : styles.afternoonIcon} />
                                  <span className={isPrimaryTone ? styles.lunchTitle : styles.afternoonTitle}>{label}</span>
                                </div>

                                <div className={styles.bannerActions}>
                                  {hasMealDishes && resolvedMenu && (
                                    <button
                                      type="button"
                                      className={`${styles.mealIconBtn} ${isPrimaryTone ? styles.lunchIconBtn : styles.afternoonIconBtn}`}
                                      onClick={() => onViewDetail(resolvedMenu)}
                                      title={`Xem chi tiết ${label.toLowerCase()}`}
                                      aria-label={`Xem chi tiết ${label.toLowerCase()}`}
                                    >
                                      <Eye size={12} />
                                    </button>
                                  )}
                                  {canEditMeal && (
                                    <button
                                      type="button"
                                      className={`${styles.mealIconBtn} ${isPrimaryTone ? styles.lunchEditBtn : styles.afternoonEditBtn} ${progress?.type === "REVISION_REQUIRED"
                                        ? styles.revisionEditBtn
                                        : ""
                                        }`}
                                      onClick={() => onEditMenu(resolvedMenu)}
                                      title={
                                        progress?.type === "REVISION_REQUIRED"
                                          ? `Sửa thực đơn theo BGH: ${progress.note || "Yêu cầu chỉnh sửa"}`
                                          : `Chỉnh sửa ${label.toLowerCase()}`
                                      }
                                      aria-label={`Chỉnh sửa ${label.toLowerCase()}`}
                                    >
                                      <Edit2 size={12} />
                                    </button>
                                  )}
                                </div>
                              </div>

                              {hasMealDishes ? (
                                <div className={isPrimaryTone ? styles.dishesListLunch : styles.dishesListAfternoon}>
                                  {mealDishes.map((dish) => {
                                    const dishKey = dish.id || dish.dishId
                                    const substitutes = dish.substituteDishes || []

                                    return (
                                      <div
                                        key={dishKey || dish.name}
                                        className={isPrimaryTone ? styles.lunchDishRow : styles.afternoonDishRow}
                                        onClick={() => resolvedMenu && onViewDetail(resolvedMenu)}
                                        title={`Món: ${dish.name} (${label}) — Bấm xem chi tiết`}
                                      >
                                        <div className={styles.dishCol}>
                                          <div className={styles.dishLeftWrap}>
                                            <span className={isPrimaryTone ? styles.dishDotLunch : styles.dishDotAfternoon} />
                                            <span className={styles.dishName}>
                                              {dish.name}
                                            </span>
                                          </div>
                                          {substitutes.map(sub => (
                                            <div key={sub.dishId} className={styles.substituteDishNote}>
                                              ({sub.name})
                                            </div>
                                          ))}
                                          {dish.excludedInGroups?.length > 0 && (
                                            <div className={styles.substituteDishNote}>
                                              (Không dùng cho {dish.excludedInGroups.join(", ")})
                                            </div>
                                          )}
                                        </div>
                                      </div>
                                    )
                                  })}
                                </div>
                              ) : (
                                <div className={isPrimaryTone ? styles.emptySingleMealBox : styles.emptySingleMealBoxSm}>
                                  <span className={styles.emptyMealText}>Chưa có {label.toLowerCase()}</span>
                                </div>
                              )}
                            </div>
                          )
                        })}
                      <div className={styles.mealBlock}>
                        <div className={styles.seasoningBanner}>
                          <div className={styles.bannerLeft}>
                            <Sparkles size={13} className={styles.seasoningIcon} />
                            <span className={styles.seasoningTitle}>GIA VỊ</span>
                          </div>
                        </div>
                        {seasonings.length ? (
                          <div className={styles.seasoningsList}>
                            {seasonings.map(name => (
                              <div key={name} className={styles.seasoningRow}>
                                <span className={styles.dishName} title={name}>{name}</span>
                              </div>
                            ))}
                          </div>
                        ) : (
                          <div className={styles.emptySeasoningsBox}>
                            <span className={styles.emptyMealText}>Không có gia vị</span>
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}
