import React, { useMemo, useState } from "react"
import { dayTintStyle } from "src/utils/dayTint"
import { isPastMenuDay } from "src/utils/menuDays"
import { mealLabel, orderMealCodes } from "src/utils/schoolMeals"
import { mealHasContent } from "src/utils/menuMeals"
import {
  Utensils,
  Coffee,
  Sparkles,
  Plus,
  Pencil,
  ChevronDown,
  ChevronUp,
  CheckCircle2,
  AlertCircle,
  CalendarOff,
} from "lucide-react"
import styles from "./CreateMenuWeeklyGrid.module.scss"

export default function CreateMenuWeeklyGrid({
  schoolDays = [],
  weeklyMeals = {},
  schoolMeals = [],
  activeMeals = [],
  onOpenDayModal,
  readOnly = false,
}) {
  // Thu/mở cả hàng để giữ các tiêu đề thẳng nhau và thu gọn hết khoảng trống.
  const [collapsedMeals, setCollapsedMeals] = useState({})

  const displayMealCodes = useMemo(() => {
    const dataCodes = Object.values(weeklyMeals).flatMap((day) => {
      const candidateCodes = [
        ...(day?.mealOrder || []),
        ...Object.keys(day?.meals || {}),
      ]
      return candidateCodes.filter((code) => mealHasContent(day, code))
    })
    return orderMealCodes(
      [...activeMeals.map((m) => m.code), ...dataCodes],
      schoolMeals,
    )
  }, [activeMeals, weeklyMeals, schoolMeals])

  const toggleCollapse = (mealType) => {
    setCollapsedMeals((prev) => ({
      ...prev,
      [mealType]: !prev[mealType],
    }))
  }

  return (
    <div className={styles.weeklyGridWrapper}>
      <div
        className={styles.weeklyGrid}
        style={{ "--menu-grid-rows": displayMealCodes.length + 2 }}
      >
        {schoolDays.map((sd) => {
          const dayMeals = weeklyMeals[sd.dateISO] || {}
          const canEdit = !readOnly && !sd.isHoliday && !isPastMenuDay(sd.dateISO) && dayMeals.canEdit !== false && dayMeals.approvalStatus !== "APPROVED" && dayMeals.weeklyStatus !== "APPROVED"
          const openDay = mealType => { if (canEdit) onOpenDayModal(sd, mealType, "DISHES") }
          const seasonings = dayMeals.seasoningsByMeal
            ? (() => {
                const map = new Map()
                for (const mealType of displayMealCodes) {
                  for (const s of dayMeals.seasoningsByMeal[mealType] || []) {
                    const key = s.ingredientEntryId || s.name || s.id
                    if (!map.has(key)) {
                      map.set(key, {
                        ...s,
                        id: s.ingredientEntryId || s.id || key,
                        name: (s.name || "").replace(/^(Bữa trưa|Bữa xế)\s*[·•-]\s*/i, "").trim(),
                      })
                    }
                  }
                }
                return Array.from(map.values())
              })()
            : Array.isArray(dayMeals.seasonings)
            ? dayMeals.seasonings.map(s => ({
                ...s,
                name: (s.name || "").replace(/^(Bữa trưa|Bữa xế)\s*[·•-]\s*/i, "").trim(),
              }))
            : []

          const missingMealLabels = displayMealCodes
            .filter((code) => !(Array.isArray(dayMeals[code]) && dayMeals[code].length > 0))
            .map((code) => mealLabel(code, schoolMeals, dayMeals.mealNames?.[code]).toLowerCase())
          const hasAnyDishes = displayMealCodes.some((code) => Array.isArray(dayMeals[code]) && dayMeals[code].length > 0)
          const hasSeasonings = seasonings.length > 0

          // Tiến độ ngày: "Nghỉ", "Thiếu <tên bữa>", "Đủ bữa"; chưa có món thì không hiện nhãn
          let progress = null
          if (sd.isHoliday) {
            progress = {
              label: "Nghỉ",
              badgeClass: styles.badgeHoliday,
              IconComponent: CalendarOff,
            }
          } else if (hasAnyDishes && displayMealCodes.length > 0 && missingMealLabels.length === 0) {
            progress = {
              label: "Đủ bữa",
              badgeClass: styles.badgeCompleted,
              IconComponent: CheckCircle2,
            }
          } else if (hasAnyDishes && missingMealLabels.length > 0) {
            progress = {
              label: missingMealLabels.length === 1 ? `Thiếu ${missingMealLabels[0]}` : `Thiếu ${missingMealLabels.length} bữa`,
              badgeClass: styles.badgePartial,
              IconComponent: AlertCircle,
            }
          }

          const ProgressIcon = progress?.IconComponent
          const isSeasoningCollapsed = !!collapsedMeals.SEASONINGS

          return (
            <div key={sd.dateISO} className={styles.dayColItem}>
              <div
                className={`${styles.dayCard} ${
                  sd.isToday ? styles.todayDayCard : ""
                } ${sd.isHoliday ? styles.holidayDayCard : ""}`}
                style={dayTintStyle(sd.dateISO, { holiday: sd.isHoliday })}
              >
                {/* HÀNG 1: HEADER CỘT NGÀY - CÓ 1 DẤU "+" DUY NHẤT ĐỂ THÊM/SỬA MENU CHO THỨ NÀY */}
                <div className={styles.dayHeader}>
                  <div className={styles.dayTitleRow}>
                    <div className={styles.dayTitleLeft}>
                      <span className={styles.dayLabel}>{sd.dayLabel}</span>
                    </div>

                    {/* Nút + duy nhất để mở menu cho mỗi thứ (không hiển thị nếu là ngày nghỉ) */}
                    {/* Ngày đã có món/gia vị (dù đủ bữa hay chưa): bút chì (sửa); ngày chưa có món: dấu + (thêm) */}
                    {canEdit && !sd.isHoliday && (() => {
                      const statusText = {
                        DRAFT: "bản nháp",
                        PENDING_APPROVAL: "đang chờ BGH duyệt",
                        REVISION_REQUIRED: "BGH yêu cầu chỉnh sửa",
                        REVISION_REQUESTED: "BGH yêu cầu chỉnh sửa",
                      }
                      const status = [dayMeals.approvalStatus, dayMeals.weeklyStatus].find(value => statusText[value])
                      const editable = hasAnyDishes || hasSeasonings
                      const title = editable
                        ? status
                          ? `Sửa thực đơn ${sd.dayLabel} (${statusText[status]})`
                          : `Sửa thực đơn ${sd.dayLabel}`
                        : `Thêm thực đơn ${sd.dayLabel}`
                      return (
                        <button
                          type="button"
                          className={styles.dayAddBtn}
                          onClick={() => openDay(displayMealCodes[0] || "")}
                          title={title}
                          aria-label={editable ? "Sửa thực đơn ngày" : "Thêm thực đơn ngày"}
                        >
                          {editable ? <Pencil size={13} /> : <Plus size={14} />}
                        </button>
                      )
                    })()}
                  </div>

                  <div className={styles.dayDateRow}>
                    <span className={styles.dayDateText}>{sd.dateVN}</span>

                    {/* Tiến độ ngày: "Đủ bữa", "Thiếu bữa xế", "Thiếu bữa trưa" (chưa có món thì không hiện) */}
                    {progress && (
                      <span
                        className={`${styles.dayProgressBadge} ${progress.badgeClass}`}
                        title={`Tiến độ ngày: ${progress.label}`}
                      >
                        <ProgressIcon size={11} />
                        <span>{progress.label}</span>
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
                    {displayMealCodes.map((mealCode, mealIdx) => {
                      const dishes = Array.isArray(dayMeals[mealCode]) ? dayMeals[mealCode] : []
                      const hasDishes = dishes.length > 0
                      const isCollapsed = !!collapsedMeals[mealCode]
                      const isPrimaryTone = mealIdx % 2 === 0
                      const MealIcon = isPrimaryTone ? Utensils : Coffee
                      const label = mealLabel(mealCode, schoolMeals, dayMeals.mealNames?.[mealCode])

                      return (
                        <div key={mealCode} className={styles.mealBlock}>
                          <div
                            className={isPrimaryTone ? styles.lunchBanner : styles.afternoonBanner}
                            onClick={() => toggleCollapse(mealCode)}
                            title={isCollapsed ? `Mở rộng ${label.toLowerCase()} cả tuần` : `Thu gọn ${label.toLowerCase()} cả tuần`}
                          >
                            <div className={styles.bannerLeft}>
                              <MealIcon size={13} className={isPrimaryTone ? styles.lunchIcon : styles.afternoonIcon} />
                              <span className={isPrimaryTone ? styles.lunchTitle : styles.afternoonTitle}>{label}</span>
                              {hasDishes && (
                                <span className={styles.mealCountBadge}>
                                  ({dishes.length})
                                </span>
                              )}
                            </div>

                            <div className={styles.bannerActions}>
                              <button
                                type="button"
                                className={styles.collapseToggleBtn}
                                aria-expanded={!isCollapsed}
                                aria-label={
                                  isCollapsed ? `Mở rộng ${label.toLowerCase()} cả tuần` : `Thu gọn ${label.toLowerCase()} cả tuần`
                                }
                              >
                                {isCollapsed ? (
                                  <ChevronDown size={14} />
                                ) : (
                                  <ChevronUp size={14} />
                                )}
                              </button>
                            </div>
                          </div>

                          {!isCollapsed && (
                            <div className={styles.collapsibleContent}>
                              {hasDishes ? (
                                <div className={isPrimaryTone ? styles.dishesListLunch : styles.dishesListAfternoon}>
                                  {dishes.map((dish, idx) => {
                                    const dishKey = dish.dishId || dish.id
                                    const sub =
                                      dish.substituteDish ||
                                      dayMeals.substitutesByMeal?.[mealCode]?.[dishKey] ||
                                      (dayMeals.substituteDish?.substituteForDishId === dishKey
                                        ? dayMeals.substituteDish
                                        : null)

                                    return (
                                      <div
                                        key={dishKey || idx}
                                        className={isPrimaryTone ? styles.lunchDishRow : styles.afternoonDishRow}
                                        onClick={() => openDay(mealCode)}
                                        title={`Món: ${dish.name} — Bấm để chỉnh sửa`}
                                      >
                                        <div className={styles.dishCol}>
                                          <div className={styles.dishLeftWrap}>
                                            <span className={isPrimaryTone ? styles.dishDotLunch : styles.dishDotAfternoon} />
                                            <span className={styles.dishName}>
                                              {dish.name}
                                            </span>
                                          </div>
                                          {sub && (
                                            <div className={styles.substituteDishNote}>
                                              ({sub.name})
                                            </div>
                                          )}
                                        </div>
                                      </div>
                                    )
                                  })}
                                </div>
                              ) : (
                                <div
                                  className={isPrimaryTone ? styles.emptySingleMealBox : styles.emptySingleMealBoxSm}
                                  onClick={() => openDay(mealCode)}
                                  title={`Bấm để thêm món (${label})`}
                                >
                                  <span className={styles.emptyMealText}>
                                    Chưa có món ({label})
                                  </span>
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      )
                    })}

                  {/* ========================================================
                      KHỐI GIA VỊ: BANNER CÓ MŨI TÊN SỔ LÊN / SỔ XUỐNG
                      ======================================================== */}
                  <div className={styles.mealBlock}>
                    <div
                      className={styles.seasoningBanner}
                      onClick={() => toggleCollapse("SEASONINGS")}
                      title={isSeasoningCollapsed ? "Mở rộng gia vị cả tuần" : "Thu gọn gia vị cả tuần"}
                    >
                      <div className={styles.bannerLeft}>
                        <Sparkles size={13} className={styles.seasoningIcon} />
                        <span className={styles.seasoningTitle}>GIA VỊ</span>
                        {hasSeasonings && (
                          <span className={styles.mealCountBadge}>
                            ({seasonings.length})
                          </span>
                        )}
                      </div>

                      <div className={styles.bannerActions}>
                        <button
                          type="button"
                          className={styles.collapseToggleBtn}
                          aria-expanded={!isSeasoningCollapsed}
                          aria-label={
                            isSeasoningCollapsed
                              ? "Mở rộng gia vị cả tuần"
                              : "Thu gọn gia vị cả tuần"
                          }
                        >
                          {isSeasoningCollapsed ? (
                            <ChevronDown size={14} />
                          ) : (
                            <ChevronUp size={14} />
                          )}
                        </button>
                      </div>
                    </div>

                    {!isSeasoningCollapsed && (
                      <div className={styles.collapsibleContent}>
                        {hasSeasonings ? (
                          <div className={styles.dishesListSeasoning}>
                            {seasonings.map((s, idx) => (
                              <div
                                key={s.id || idx}
                                className={styles.seasoningDishRow}
                                onClick={() =>
                                  openDay(displayMealCodes[0] || "")
                                }
                                title={`Gia vị: ${s.name}`}
                              >
                                <div className={styles.dishLeftWrap}>
                                  <span className={styles.dishDotSeasoning} />
                                  <span className={styles.seasoningNameText}>
                                    {s.name.replace(/\(.*?\)/g, "").trim()}
                                  </span>
                                </div>
                              </div>
                            ))}
                          </div>
                        ) : (
                          <div
                            className={styles.emptySingleMealBoxSm}
                            onClick={() => {
                              if (displayMealCodes[0]) openDay(displayMealCodes[0])
                            }}
                            title="Tự động tính từ các món ăn"
                          >
                            <span className={styles.emptyMealText}>
                              Tự động tính theo món ăn
                            </span>
                          </div>
                        )}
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
  )
}
