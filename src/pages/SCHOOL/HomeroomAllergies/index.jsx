import React, { useCallback, useEffect, useMemo, useState } from "react"
import { Alert, Button } from "@mui/material"
import dayjs from "dayjs"
import { ArrowRight, ShieldAlert } from "lucide-react"
import { Link } from "react-router-dom"
import FoodPrintLoading from "src/components/FoodPrintLoading"
import { PageTitleBar } from "src/components/ListToolbar"
import notice from "src/components/Notice"
import useSchoolMeals from "src/hooks/useSchoolMeals"
import ROUTER from "src/router/ROUTER"
import MealPortionService from "src/services/MealPortionService"
import { groupAllergyRows, totalAllergyCount } from "src/utils/allergyGroups"
import ClassAllergyEditor from "./component/ClassAllergyEditor"
import "./style.scss"

function HomeroomAllergies() {
  const today = useMemo(() => dayjs().format("YYYY-MM-DD"), [])
  const {
    activeMeals,
    loading: mealsLoading,
    error: mealsError,
  } = useSchoolMeals()

  const primaryMealCode = activeMeals[0]?.code || ""
  const [klass, setKlass] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [liveSummary, setLiveSummary] = useState(null)

  const load = useCallback(async () => {
    if (mealsLoading) return
    if (mealsError) {
      setKlass(null)
      setError(mealsError)
      setLoading(false)
      return
    }
    if (!primaryMealCode) {
      setKlass(null)
      setLoading(false)
      return
    }
    setLoading(true)
    setError("")
    try {
      const response = await MealPortionService.getMyClassMeal({
        date: today,
        mealType: primaryMealCode,
      })
      setKlass(response?.data?.class || null)
    } catch (failure) {
      setKlass(null)
      setError(
        failure?.response?.data?.message ||
          "Không thể tải hồ sơ dị ứng của lớp được phân công.",
      )
    } finally {
      setLoading(false)
    }
  }, [today, primaryMealCode, mealsLoading, mealsError])

  useEffect(() => {
    load()
  }, [load])

  const allergies = klass?.classAllergies || []
  const registered = Number(klass?.registeredMealPortions || 0)
  const savedTotal = totalAllergyCount(allergies)
  const savedGroupsCount = groupAllergyRows(allergies).length

  const displayTotal = liveSummary?.total ?? savedTotal
  const displayGroupCount = liveSummary?.groupCount ?? savedGroupsCount
  const regularMax = Math.max(0, registered - displayTotal)

  return (
    <div className="homeroom-allergies">
      {loading && (
        <div
          className="homeroom-allergies__loading"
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

      {!loading && !error && !klass && (
        <Alert severity="info">
          Chưa tìm thấy lớp phụ trách để cập nhật hồ sơ dị ứng.
        </Alert>
      )}

      {!loading && klass && (
        <>
          <PageTitleBar
            icon={<ShieldAlert size={20} />}
            title="Dị ứng của lớp"
            actions={
              <>
                <span className="homeroom-allergies__class-pill">
                  {klass.name} · {registered} suất
                </span>
                <Button
                  component={Link}
                  to={`${ROUTER.SCHOOL_DAILY_CONFIRM}?date=${today}`}
                  variant="outlined"
                  endIcon={<ArrowRight size={15} aria-hidden="true" />}
                >
                  Báo suất ăn
                </Button>
              </>
            }
          />

          <section className="homeroom-allergies__summary" aria-label="Tóm tắt sĩ số và dị ứng">
            <div className="homeroom-allergies__summary-item">
              <span className="homeroom-allergies__summary-label">Học sinh dị ứng</span>
              <strong
                className={`homeroom-allergies__summary-value ${
                  displayTotal > 0 ? "homeroom-allergies__summary-value--amber" : ""
                }`}
              >
                {displayTotal} <small>/ {registered} em</small>
              </strong>
            </div>

            <div className="homeroom-allergies__summary-item">
              <span className="homeroom-allergies__summary-label">Số nhóm tránh</span>
              <strong className="homeroom-allergies__summary-value">
                {displayGroupCount} <small>nhóm</small>
              </strong>
            </div>

            <div className="homeroom-allergies__summary-item">
              <span className="homeroom-allergies__summary-label">Suất thường tối đa</span>
              <strong className="homeroom-allergies__summary-value homeroom-allergies__summary-value--green">
                {regularMax} <small>suất / bữa</small>
              </strong>
            </div>
          </section>

          <ClassAllergyEditor
            active
            variant="page"
            allergies={allergies}
            maxStudents={registered}
            onSummaryChange={setLiveSummary}
            onSaved={() => {
              notice({ msg: "Đã cập nhật hồ sơ dị ứng của lớp", isSuccess: true })
              load()
            }}
          />
        </>
      )}
    </div>
  )
}

export default HomeroomAllergies
