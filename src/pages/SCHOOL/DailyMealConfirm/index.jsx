import React, { useCallback, useEffect, useMemo, useState } from "react"
import FoodPrintLoading from "src/components/FoodPrintLoading"
import { PageTitleBar } from "src/components/ListToolbar"
import { Alert, Button } from "@mui/material"
import dayjs from "dayjs"
import { ClipboardCheck, ShieldAlert } from "lucide-react"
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
 * GVCN báo số suất ăn cho bếp trong một thẻ điểm danh cho mỗi ngày ăn.
 * Mỗi bữa giữ lịch riêng để chia nhóm hạn trong bước chọn bữa.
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
    const days = new Map()
    for (const meal of early) {
      const { configured, date } = meal.schedule
      if (!configured || !date) continue

      if (!days.has(date)) days.set(date, [])
      days.get(date).push(meal)
    }
    return {
      todayMeals,
      attendanceDays: [...days.entries()].sort(([a], [b]) =>
        a.localeCompare(b),
      ),
      unconfigured: early.filter(meal => meal.schedule.configured === false),
      noSchoolDay: early.filter(
        meal => meal.schedule.configured && !meal.schedule.date,
      ),
    }
  }, [schedule, activeMeals, meals])
  const hasTodayForm = !isWeekend && plan.todayMeals.length > 0
  const hasTodayAttendance = plan.attendanceDays.some(([date]) => date === today)
  // Không có thẻ nhập liệu cho hôm nay thì vẫn hiện thẻ "Hôm nay" kèm lý do.
  const todayNotice =
    hasTodayForm || hasTodayAttendance
      ? null
      : isWeekend
        ? "Hôm nay là cuối tuần, lớp không có bữa bán trú."
        : history.some(item => dayjs(item.mealDate).format("YYYY-MM-DD") === today)
          ? "Đã hết hạn điểm danh hôm nay. Bữa nào lớp chưa chốt, hệ thống đã tự lấy đủ sĩ số bán trú. Xem số suất đã gửi ở bảng lịch sử bên dưới."
          : "Hôm nay lớp không có bữa cần điểm danh."
  const hasTodayCard = hasTodayForm || Boolean(todayNotice)
  const dayCardCount = (hasTodayCard ? 1 : 0) + plan.attendanceDays.length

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
            {todayNotice && (
              <section className="meal-report__day" aria-label="Hôm nay">
                <div className="meal-report__day-head">
                  <h2>Hôm nay</h2>
                </div>
                <div className="meal-report__card meal-report__rest">
                  {todayNotice}
                </div>
              </section>
            )}
            {hasTodayForm && (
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
            )}

            {plan.attendanceDays.map(([date, mealList]) => {
              const dayText = dayName(date)
              return (
                <MealReportForm
                  key={date}
                  date={date}
                  dayText={dayText}
                  title={`Điểm danh · ${dayText}`}
                  mealList={mealList}
                  labelOf={labelOf}
                  joinMeals={joinMeals}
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
