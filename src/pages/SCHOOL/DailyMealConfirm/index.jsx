import React, { useCallback, useEffect, useMemo, useState } from "react"
import FoodPrintLoading from "src/components/FoodPrintLoading"
import { PageTitleBar } from "src/components/ListToolbar"
import { Alert, Button } from "@mui/material"
import dayjs from "dayjs"
import { ClipboardCheck, Clock, ShieldAlert } from "lucide-react"
import { Link } from "react-router-dom"
import ROUTER from "src/router/ROUTER"
import MealPortionService from "src/services/MealPortionService"
import useSchoolMeals from "src/hooks/useSchoolMeals"
import { mealLabel } from "src/utils/schoolMeals"
import MealReportForm from "./component/MealReportForm"
import RecentDays from "./component/RecentDays"
import "./style.scss"

const WEEKDAYS = [
  "Chủ nhật",
  "Thứ Hai",
  "Thứ Ba",
  "Thứ Tư",
  "Thứ Năm",
  "Thứ Sáu",
  "Thứ Bảy",
]

const dayName = date =>
  `${WEEKDAYS[dayjs(date).day()]} ${dayjs(date).format("DD/MM/YYYY")}`

/**
 * GVCN báo số suất ăn cho bếp theo nhóm bữa cùng cửa sổ điểm danh.
 * Mỗi nhóm có ngày ăn, giờ mở và hạn riêng. Quá hạn, hệ thống tự lấy đủ sĩ số bán trú.
 * Các bữa báo trong ngày và không có hạn hiển thị ở thẻ Hôm nay.
 */
function DailyMealConfirm() {
  const [schedule, setSchedule] = useState(null)
  const localToday = useMemo(() => dayjs().format("YYYY-MM-DD"), [])
  const today = schedule?.today ?? localToday
  const isWeekend = [0, 6].includes(dayjs(today).day())
  const {
    meals,
    activeMeals,
    loading: mealsLoading,
    error: mealsError,
  } = useSchoolMeals()

  const labelOf = useCallback(type => mealLabel(type, meals), [meals])
  const joinMeals = useCallback(
    types => {
      const names = types.map(type => {
        const text = labelOf(type)
        return text && text !== type ? text.toLowerCase() : text
      })
      if (names.length <= 1) return names.join("")
      if (names.length === 2) return `${names[0]} và ${names[1]}`
      return `${names.slice(0, -1).join(", ")} và ${names[names.length - 1]}`
    },
    [labelOf],
  )

  const [history, setHistory] = useState([])
  const [loading, setLoading] = useState(true)
  const [klass, setKlass] = useState(null)

  const loadHistory = useCallback(async () => {
    try {
      const response = await MealPortionService.getHistory({ page: 1, limit: 100 })
      setHistory(response.data.items || [])
    } catch {
      setHistory([])
    }
  }, [])

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      setLoading(true)
      const [scheduleResponse] = await Promise.all([
        MealPortionService.getMySchedule().catch(() => null),
        loadHistory(),
      ])
      if (cancelled) return
      setSchedule(scheduleResponse?.data ?? null)
      setLoading(false)
    })()
    return () => {
      cancelled = true
    }
  }, [loadHistory])

  const plan = useMemo(() => {
    const byCode = Object.fromEntries(
      (schedule?.meals ?? []).map(row => [row.mealType, row]),
    )
    const all = activeMeals.map(meal => ({
      type: meal.code,
      label: mealLabel(meal.code, meals),
      schedule: byCode[meal.code],
    }))
    const todayMeals = all.filter(meal => meal.schedule?.nextDay === false)
    const early = all.filter(meal => meal.schedule?.nextDay)
    const groups = new Map()
    for (const meal of early) {
      const { configured, date, deadline, opened } = meal.schedule
      if (!configured || !date) continue

      const key = JSON.stringify([date, deadline, opened])
      if (!groups.has(key)) {
        groups.set(key, { key, schedule: meal.schedule, mealList: [] })
      }
      groups.get(key).mealList.push(meal)
    }
    return {
      todayMeals,
      attendanceGroups: [...groups.values()].sort((a, b) =>
        a.schedule.date.localeCompare(b.schedule.date) ||
        (a.schedule.deadline ?? "").localeCompare(b.schedule.deadline ?? ""),
      ),
      unconfigured: early.filter(meal => meal.schedule.configured === false),
      noSchoolDay: early.filter(
        meal => meal.schedule.configured && !meal.schedule.date,
      ),
    }
  }, [schedule, activeMeals, meals])
  const hasTodayCard = isWeekend || plan.todayMeals.length > 0
  const dayCardCount = (hasTodayCard ? 1 : 0) + plan.attendanceGroups.length

  const ready = !loading && !mealsLoading
  const loadError =
    mealsError || (!schedule && "Chưa tải được lịch điểm danh. Vui lòng thử lại.")

  return (
    <div className="meal-report">
      <PageTitleBar
        icon={<ClipboardCheck size={20} />}
        title="Báo Suất Ăn"
        actions={
          <>
            <span className="meal-report__header-meta">
              {klass ? (
                <>
                  <strong>{klass.name}</strong> · <strong>{klass.registeredMealPortions}</strong> suất ·{" "}
                </>
              ) : null}
              Hôm nay <strong>{dayName(today)}</strong>
            </span>
            <Button
              component={Link}
              to={ROUTER.SCHOOL_HOMEROOM_ALLERGIES}
              variant="outlined"
              startIcon={<ShieldAlert size={16} aria-hidden="true" />}
            >
              Dị ứng của lớp
            </Button>
          </>
        }
      />

      {!ready && (
        <div className="meal-report__loading" role="status">
          <FoodPrintLoading size="medium" />
        </div>
      )}

      {ready && loadError && (
        <Alert
          severity="warning"
          action={
            <Button color="inherit" onClick={() => window.location.reload()}>
              Thử lại
            </Button>
          }
        >
          {loadError}
        </Alert>
      )}

      {ready && !loadError && (
        <>
          {plan.unconfigured.length > 0 && (
            <Alert severity="warning">
              Chưa thể điểm danh {joinMeals(plan.unconfigured.map(meal => meal.type))}{" "}
              vì Ban Giám hiệu chưa cấu hình mốc "Tạo yêu cầu nhập hàng đợt 1".
            </Alert>
          )}
          {plan.noSchoolDay.length > 0 && (
            <Alert severity="info">
              Chưa có ngày học kế tiếp để điểm danh{" "}
              {plan.noSchoolDay.map(meal => meal.label.toLowerCase()).join(", ")}.
            </Alert>
          )}

          <div
            className={`meal-report__days${dayCardCount === 1 ? " meal-report__days--single" : ""}`}
          >
            {isWeekend ? (
              <section className="meal-report__day" aria-label="Hôm nay">
                <div className="meal-report__day-head">
                  <h2>Hôm nay</h2>
                </div>
                <div className="meal-report__card meal-report__rest">
                  Hôm nay là cuối tuần, lớp không có bữa bán trú.
                </div>
              </section>
            ) : (
              plan.todayMeals.length > 0 && (
                <MealReportForm
                  date={today}
                  dayText="hôm nay"
                  title={`Hôm nay · ${dayName(today)}`}
                  mealList={plan.todayMeals}
                  labelOf={labelOf}
                  joinMeals={joinMeals}
                  onClass={setKlass}
                  onSent={loadHistory}
                />
              )
            )}

            {plan.attendanceGroups.map(({ key, schedule: window, mealList }) => {
              const { date, deadline, opened, closed, opensAt, lastMealName } = window
              const dayText = dayName(date)
              const title = `Điểm danh ${joinMeals(mealList.map(meal => meal.type))} · ${dayText}`

              if (opened === false) {
                return (
                  <section key={key} className="meal-report__day" aria-label={title}>
                    <div className="meal-report__day-head">
                      <h2>{title}</h2>
                      {deadline && (
                        <span className="meal-report__deadline">
                          <Clock size={14} aria-hidden />
                          Hạn điểm danh {dayjs(deadline).format("HH:mm [ngày] DD/MM/YYYY")}
                        </span>
                      )}
                    </div>
                    <div className="meal-report__card meal-report__rest">
                      Chưa mở điểm danh. Mở sau{" "}
                      {opensAt
                        ? `${dayjs(opensAt).format("HH:mm [ngày] DD/MM/YYYY")} (giờ hoàn thành phân bổ ${lastMealName || "bữa cuối"} của ngày học trước đó)`
                        : "giờ hoàn thành phân bổ của bữa cuối có thực đơn ngày học trước đó"}
                      .
                    </div>
                  </section>
                )
              }

              return (
                <MealReportForm
                  key={key}
                  date={date}
                  dayText={dayText}
                  title={title}
                  mealList={mealList}
                  labelOf={labelOf}
                  joinMeals={joinMeals}
                  deadline={deadline}
                  closed={closed}
                  onClass={setKlass}
                  onSent={loadHistory}
                />
              )
            })}
          </div>
        </>
      )}

      {ready && (
        <RecentDays
          items={history}
          today={today}
          meals={meals}
          activeMeals={activeMeals}
        />
      )}
    </div>
  )
}

export default DailyMealConfirm
