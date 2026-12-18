import React, { useId } from "react"
import { Checkbox, FormControlLabel } from "@mui/material"
import dayjs from "dayjs"
import { Clock } from "lucide-react"
import styles from "./MealGroupPicker.module.scss"

/**
 * Bước chọn bữa của một thẻ ngày. meals đã lọc theo thực đơn/bản ghi,
 * selectableMeals là các bữa được chọn trong chế độ báo hoặc gửi lại hiện tại.
 * selected và onSelect nhận trạng thái chọn theo mã bữa.
 */
function MealGroupPicker({
  meals,
  selectableMeals,
  submissions,
  selected,
  onSelect,
  editing,
  sending,
  registered,
}) {
  const headingId = useId()
  const groups = new Map()
  for (const meal of meals) {
    const schedule = meal.schedule?.nextDay ? meal.schedule : {}
    const { deadline, opened, closed } = schedule
    const key = JSON.stringify([deadline, opened, closed])
    if (!groups.has(key)) groups.set(key, { key, schedule, meals: [] })
    groups.get(key).meals.push(meal)
  }
  const sortedGroups = [...groups.values()].sort(
    (a, b) =>
      (a.schedule.deadline ?? "").localeCompare(b.schedule.deadline ?? ""),
  )
  const selectableTypes = new Set(selectableMeals.map(meal => meal.type))
  const allChosen = selectableMeals.every(meal => selected[meal.type])

  return (
    <div className="meal-report__section" role="group" aria-labelledby={headingId}>
      <div className="meal-report__section-head">
        <span id={headingId} className="meal-report__label">
          {editing ? "1. Chọn bữa muốn gửi lại" : "1. Chọn bữa cần báo"}
        </span>
        {selectableMeals.length > 1 && (
          <button
            type="button"
            className="meal-report__select-all"
            disabled={sending}
            onClick={() =>
              onSelect(
                Object.fromEntries(selectableMeals.map(meal => [meal.type, !allChosen])),
              )
            }
          >
            {allChosen ? "Bỏ chọn" : `Chọn tất cả (${selectableMeals.length})`}
          </button>
        )}
      </div>
      {sortedGroups.map(({ key, schedule, meals: groupMeals }) => {
        const { deadline, opened, closed, opensAt, lastMealName } = schedule
        const cols = groupMeals.length <= 3 ? groupMeals.length : groupMeals.length === 4 ? 2 : 3

        return (
          <div key={key} className={schedule.nextDay ? styles.group : undefined}>
            {deadline && (
              <span className={`meal-report__deadline${closed ? " meal-report__deadline--closed" : ""}`}>
                <Clock size={14} aria-hidden />
                {closed ? "Đã đóng lúc" : "Hạn"} {dayjs(deadline).format("HH:mm [ngày] DD/MM/YYYY")}
              </span>
            )}
            <div className={`meal-report__meals meal-report__meals--cols-${cols}`}>
              {groupMeals.map(meal => {
                const submission = submissions[meal.type]
                const selectable = selectableTypes.has(meal.type)
                const checked = selectable && Boolean(selected[meal.type])
                return (
                  <FormControlLabel
                    key={meal.type}
                    className={`meal-report__meal${checked ? " meal-report__meal--on" : ""}`}
                    control={
                      <Checkbox
                        size="small"
                        checked={checked}
                        disabled={sending || !selectable}
                        onChange={event => onSelect({ [meal.type]: event.target.checked })}
                      />
                    }
                    label={
                      <span>
                        {meal.label}
                        {submission ? (
                          <small>
                            {submission.status === "FINALIZED" ? "Đã gửi" : "Nháp"}{" "}
                            {submission.totalPortions}
                          </small>
                        ) : (
                          <small className="meal-report__meal-idle">Chưa báo</small>
                        )}
                      </span>
                    }
                  />
                )
              })}
            </div>
            {opened === false ? (
              <p className={styles.status}>
                Chưa mở điểm danh. Mở sau{" "}
                {opensAt
                  ? `${dayjs(opensAt).format("HH:mm [ngày] DD/MM/YYYY")} (giờ hoàn thành phân bổ ${lastMealName || "bữa cuối"} của ngày học trước đó)`
                  : "giờ hoàn thành phân bổ của bữa cuối có thực đơn ngày học trước đó"}
                .
              </p>
            ) : closed && (
              <p className={styles.status}>
                Đã quá hạn điểm danh. Hệ thống tự lấy đủ sĩ số bán trú ({registered} suất) cho bữa chưa gửi.
              </p>
            )}
          </div>
        )
      })}
    </div>
  )
}

export default MealGroupPicker
