import React, { useCallback, useEffect, useMemo, useState } from "react"
import FoodPrintLoading from "src/components/FoodPrintLoading"
import MealPauseBanner from "src/components/MealPause/MealPauseBanner"
import { Alert, Button, Chip } from "@mui/material"
import dayjs from "dayjs"
import {
  AlertTriangle,
  ArrowRight,
  CalendarDays,
  MessageSquareText,
  ShieldCheck,
  Users,
} from "lucide-react"
import { Link } from "react-router-dom"
import MealPortionService from "src/services/MealPortionService"
import useSchoolMeals from "src/hooks/useSchoolMeals"
import { mealLabel } from "src/utils/schoolMeals"
import { classMealsForDay } from "src/utils/menuMeals"
import ROUTER from "src/router/ROUTER"
import ClassAllergyDialog from "./component/ClassAllergyDialog"
import {
  allergyGroupLabel,
  groupAllergyRows,
  totalAllergyCount,
} from "src/utils/allergyGroups"
import "./style.scss"

const statusMeta = submission => {
  if (!submission) return { label: "Chưa khai báo", tone: "neutral" }
  if (submission.status === "FINALIZED")
    return { label: "Đã chốt", tone: "success" }
  return { label: "Bản nháp", tone: "warning" }
}

function HomeroomOverview() {
  const today = useMemo(() => dayjs().format("YYYY-MM-DD"), [])
  const {
    meals: configuredMeals,
    activeMeals,
    loading: mealsLoading,
    error: mealsError,
  } = useSchoolMeals()
  const mealList = useMemo(
    () =>
      activeMeals.map(meal => ({
        type: meal.code,
        label: mealLabel(meal.code, configuredMeals),
      })),
    [activeMeals, configuredMeals],
  )
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [allergyDialogOpen, setAllergyDialogOpen] = useState(false)

  const load = useCallback(async () => {
    if (mealsLoading) return
    if (mealsError) {
      setData(null)
      setError(mealsError)
      setLoading(false)
      return
    }
    if (mealList.length === 0) {
      setData(null)
      setLoading(false)
      return
    }
    setLoading(true)
    setError("")
    try {
      const responses = await Promise.all(
        mealList.map(meal =>
          MealPortionService.getMyClassMeal({
            date: today,
            mealType: meal.type,
          }),
        ),
      )
      setData({
        class: responses[0]?.data?.class,
        contexts: Object.fromEntries(
          mealList.map((meal, index) => [meal.type, responses[index]?.data]),
        ),
        submissions: Object.fromEntries(
          mealList.map((meal, index) => [
            meal.type,
            responses[index]?.data?.submission,
          ]),
        ),
      })
    } catch (failure) {
      setData(null)
      setError(
        failure?.response?.data?.message ||
          "Không thể tải thông tin lớp được phân công.",
      )
    } finally {
      setLoading(false)
    }
  }, [today, mealsLoading, mealsError, mealList])

  useEffect(() => {
    load()
  }, [load])

  const allergies = data?.class?.classAllergies || []
  const applicableMeals = useMemo(
    () => (data ? classMealsForDay(mealList, data.contexts) : []),
    [data, mealList],
  )
  const pendingMeals = data
    ? applicableMeals.filter(
        meal => data.submissions[meal.type]?.status !== "FINALIZED",
      ).length
    : 0

  return (
    <div className="homeroom-overview">
      <MealPauseBanner />
      {loading && (
        <div
          className="homeroom-overview__loading"
          role="status"
          aria-live="polite"
        >
          <FoodPrintLoading size="medium" />
        </div>
      )}
      {!loading && error && (
        <Alert
          severity="warning"
          action={
            <Button color="inherit" onClick={load}>
              Thử lại
            </Button>
          }
        >
          {error}
        </Alert>
      )}

      {!loading && data && (
        <>
          <header className="homeroom-overview__header">
            <div className="homeroom-overview__class">
              <span className="homeroom-overview__class-icon">
                <Users size={22} aria-hidden="true" />
              </span>
              <div>
                <h1>{data.class.name}</h1>
                <p>
                  Niên khóa {data.class.academicYear} ·{" "}
                  {data.class.registeredMealPortions} suất đăng ký
                </p>
              </div>
            </div>
            <time className="homeroom-overview__date" dateTime={today}>
              <CalendarDays size={18} aria-hidden="true" />
              <span>{dayjs(today).format("DD/MM/YYYY")}</span>
            </time>
          </header>

          <section className="homeroom-overview__section">
            <div className="homeroom-overview__section-heading">
              <div>
                <h2>Suất ăn hôm nay</h2>
                {applicableMeals.length > 0 && (
                  <p>
                    {pendingMeals
                      ? `${pendingMeals} bữa cần hoàn tất khai báo.`
                      : applicableMeals.length === 2
                        ? "Đã hoàn tất khai báo cho cả hai bữa."
                        : "Đã hoàn tất khai báo tất cả các bữa."}
                  </p>
                )}
              </div>
            </div>
            {applicableMeals.length > 0 ? (
              <Link
                className="homeroom-overview__meal-card"
                aria-label={`Khai báo suất ăn hôm nay: ${
                  pendingMeals
                    ? `${pendingMeals} bữa chưa chốt`
                    : applicableMeals.length === 2
                      ? "đã chốt cả hai bữa"
                      : "đã chốt tất cả các bữa"
                }`}
                to={`${ROUTER.SCHOOL_DAILY_CONFIRM}?date=${today}`}
              >
                <ul className="homeroom-overview__meal-rows">
                  {applicableMeals.map(meal => {
                    const submission = data.submissions[meal.type]
                    const status = statusMeta(submission)
                    return (
                      <li key={meal.type}>
                        <strong>{meal.label}</strong>
                        <span>
                          {submission
                            ? `${submission.totalPortions}/${data.class.registeredMealPortions} suất`
                            : `${data.class.registeredMealPortions} suất đăng ký`}
                        </span>
                        <Chip
                          size="small"
                          label={status.label}
                          className={`homeroom-overview__status homeroom-overview__status--${status.tone}`}
                        />
                      </li>
                    )
                  })}
                </ul>
                <span className="homeroom-overview__meal-link">
                  {pendingMeals ? "Khai báo" : "Xem lại"}
                  <ArrowRight size={18} aria-hidden="true" />
                </span>
              </Link>
            ) : (
              <Alert severity="info">
                Hôm nay lớp chưa có thực đơn đã duyệt.
              </Alert>
            )}
          </section>

          <section
            className={`homeroom-overview__notice ${allergies.length ? "homeroom-overview__notice--warning" : "homeroom-overview__notice--clear"}`}
            aria-label="Thông tin dị ứng của lớp"
          >
            {allergies.length ? (
              <AlertTriangle size={20} aria-hidden="true" />
            ) : (
              <ShieldCheck size={20} aria-hidden="true" />
            )}
            <div className="homeroom-overview__notice-body">
              <div className="homeroom-overview__notice-heading">
                <h2>Dị ứng của lớp</h2>
                <Button
                  size="small"
                  variant="outlined"
                  onClick={() => setAllergyDialogOpen(true)}
                >
                  Cập nhật
                </Button>
              </div>
              <p>
                {allergies.length
                  ? `${totalAllergyCount(allergies)} học sinh dị ứng · ${groupAllergyRows(allergies).length} nhóm.`
                  : "Lớp chưa có nguyên liệu dị ứng được ghi nhận."}
              </p>
              {allergies.length > 0 && (
                <div className="homeroom-overview__allergy-list">
                  {groupAllergyRows(allergies).map(group => (
                    <span key={group.groupNo}>
                      {allergyGroupLabel(group)}: <strong>{group.count}</strong>
                    </span>
                  ))}
                </div>
              )}
            </div>
          </section>

          <ClassAllergyDialog
            open={allergyDialogOpen}
            onClose={() => setAllergyDialogOpen(false)}
            onSaved={() => {
              setAllergyDialogOpen(false)
              load()
            }}
            allergies={allergies}
            maxStudents={data.class.registeredMealPortions}
          />

          <Link
            className="homeroom-overview__feedback"
            to={ROUTER.SCHOOL_MEAL_COMPLAINTS}
            aria-label="Mở trang phản ánh bữa ăn"
          >
            <MessageSquareText size={22} />
            <span>
              <strong>Phản ánh bữa ăn</strong>
              <small>Gửi hoặc theo dõi phản ánh của lớp</small>
            </span>
            <ArrowRight size={20} aria-hidden="true" />
          </Link>
        </>
      )}
    </div>
  )
}

export default HomeroomOverview
