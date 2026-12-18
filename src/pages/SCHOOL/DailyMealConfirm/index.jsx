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
 * GVCN báo số suất ăn cho bếp. Trường không có bữa sáng báo trong ngày; trường có bữa giữa Đợt 1 và Đợt 2
 * (bữa sáng) điểm danh mọi bữa của ngày D: mở sau giờ hoàn thành phân bổ của bữa cuối có thực đơn ở
 * ngày học trước D, đóng đúng mốc "Tạo yêu cầu nhập hàng đợt 1" của chính ngày D theo BGH (specs/next-day-attendance).
 * Quá hạn thì hệ thống tự lấy đủ sĩ số bán trú.
 */
function DailyMealConfirm() {
  const today = useMemo(() => dayjs().format("YYYY-MM-DD"), [])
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

  const [schedule, setSchedule] = useState(null)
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
      setSchedule(scheduleResponse?.data?.meals || [])
      setLoading(false)
    })()
    return () => {
      cancelled = true
    }
  }, [loadHistory])

  const plan = useMemo(() => {
    const byCode = Object.fromEntries(
      (schedule || []).map(row => [row.mealType, row]),
    )
    const all = activeMeals.map(meal => ({
      type: meal.code,
      label: mealLabel(meal.code, meals),
      schedule: byCode[meal.code],
    }))
    const todayMeals = all.filter(meal => !meal.schedule?.nextDay)
    const early = all.filter(meal => meal.schedule?.nextDay)
    return {
      todayMeals,
      // Ngày học kế tiếp: cùng một ngày ăn, một hạn và một lúc mở (theo mốc chung của trường).
      nextDay: early.filter(meal => meal.schedule.configured && meal.schedule.date),
      unconfigured: early.filter(meal => !meal.schedule.configured),
      noSchoolDay: early.filter(
        meal => meal.schedule.configured && !meal.schedule.date,
      ),
    }
  }, [schedule, activeMeals, meals])
  const nextInfo = plan.nextDay[0]?.schedule
  const hasTodayCard = isWeekend || plan.todayMeals.length > 0
  const hasNextCard = Boolean(nextInfo)
  const dayCardCount = (hasTodayCard ? 1 : 0) + (hasNextCard ? 1 : 0)

  const ready = !loading && !mealsLoading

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

      {ready && mealsError && (
        <Alert
          severity="warning"
          action={
            <Button color="inherit" onClick={() => window.location.reload()}>
              Thử lại
            </Button>
          }
        >
          {mealsError}
        </Alert>
      )}

      {ready && !mealsError && (
        <>
          {plan.unconfigured.length > 0 && (
            <Alert severity="warning">
              {plan.unconfigured.map(meal => meal.label).join(", ")} điểm danh từ
              hôm trước nhưng Ban Giám hiệu chưa cấu hình mốc "Tạo yêu cầu nhập
              hàng đợt 1", nên chưa điểm danh được.
            </Alert>
          )}
          {plan.noSchoolDay.length > 0 && (
            <Alert severity="info">
              Chưa có ngày học kế tiếp để điểm danh{" "}
              {plan.noSchoolDay.map(meal => meal.label.toLowerCase()).join(", ")}.
            </Alert>
          )}

          <div
            className={`meal-report__days ${dayCardCount <= 1 ? "meal-report__days--single" : ""}`}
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

            {nextInfo && nextInfo.opened === false && (
              <section
                className="meal-report__day"
                aria-label="Ngày học kế tiếp"
              >
                <div className="meal-report__day-head">
                  <h2>Điểm danh · {dayName(nextInfo.date)}</h2>
                </div>
                <div className="meal-report__card meal-report__rest">
                  Điểm danh các bữa {dayName(nextInfo.date)} mở sau{" "}
                  {nextInfo.opensAt
                    ? `${dayjs(nextInfo.opensAt).format("HH:mm [ngày] DD/MM/YYYY")} (giờ hoàn thành phân bổ ${nextInfo.lastMealName || "bữa cuối"} của ngày học trước đó)`
                    : "giờ hoàn thành phân bổ của bữa cuối có thực đơn ngày học trước đó"}
                  {nextInfo.deadline
                    ? `, hạn ${dayjs(nextInfo.deadline).format("HH:mm [ngày] DD/MM/YYYY")}`
                    : ""}
                  .
                </div>
              </section>
            )}

            {nextInfo && nextInfo.opened !== false && (
              <MealReportForm
                key={nextInfo.date}
                date={nextInfo.date}
                dayText={dayName(nextInfo.date)}
                title={`Điểm danh · ${dayName(nextInfo.date)}`}
                mealList={plan.nextDay}
                labelOf={labelOf}
                joinMeals={joinMeals}
                deadline={nextInfo.deadline}
                closed={nextInfo.closed}
                onClass={setKlass}
                onSent={loadHistory}
              />
            )}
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
