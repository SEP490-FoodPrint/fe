import React, { useCallback, useEffect, useMemo, useState } from "react"
import FoodPrintLoading from "src/components/FoodPrintLoading"
import MealPauseBanner from "src/components/MealPause/MealPauseBanner"
import { PageTitleBar } from "src/components/ListToolbar"
import {
  Alert,
  Button,
  Chip,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
} from "@mui/material"
import dayjs from "dayjs"
import {
  ArrowRight,
  CheckCircle2,
  ClipboardCheck,
  MessageSquareText,
  PencilLine,
  ShieldAlert,
  ShieldCheck,
  Users,
  Utensils,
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

const WEEKDAYS = [
  "Chủ nhật",
  "Thứ Hai",
  "Thứ Ba",
  "Thứ Tư",
  "Thứ Năm",
  "Thứ Sáu",
  "Thứ Bảy",
]

const statusMeta = submission => {
  if (!submission) return { label: "Chưa khai báo", tone: "neutral" }
  if (submission.status === "FINALIZED")
    return { label: "Đã chốt", tone: "success" }
  return { label: "Bản nháp", tone: "warning" }
}

function HomeroomOverview() {
  const today = useMemo(() => dayjs().format("YYYY-MM-DD"), [])
  const todayLabel = `${WEEKDAYS[dayjs(today).day()]}, ${dayjs(today).format("DD/MM/YYYY")}`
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
  const allergyGroups = useMemo(() => groupAllergyRows(allergies), [allergies])
  const allergyCount = useMemo(() => totalAllergyCount(allergies), [allergies])

  const applicableMeals = useMemo(
    () => (data ? classMealsForDay(mealList, data.contexts) : []),
    [data, mealList],
  )
  const finalizedMeals = data
    ? applicableMeals.filter(
        meal => data.submissions[meal.type]?.status === "FINALIZED",
      ).length
    : 0
  const pendingMeals = Math.max(0, applicableMeals.length - finalizedMeals)
  const registered = Number(data?.class?.registeredMealPortions || 0)
  const regularMax = Math.max(0, registered - allergyCount)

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
          <PageTitleBar
            icon={<Users size={20} />}
            title={`Tổng Quan ${data.class.name}`}
            actions={
              <>
                <span className="homeroom-overview__meta-text">
                  Niên khóa <strong>{data.class.academicYear}</strong> ·{" "}
                  <strong>{todayLabel}</strong>
                </span>
                <Button
                  component={Link}
                  to={`${ROUTER.SCHOOL_DAILY_CONFIRM}?date=${today}`}
                  variant="contained"
                  disableElevation
                  endIcon={<ArrowRight size={16} aria-hidden="true" />}
                >
                  {pendingMeals > 0 ? "Khai báo suất ăn" : "Báo suất ăn"}
                </Button>
              </>
            }
          />

          <section className="homeroom-overview__kpi-grid" aria-label="Tóm tắt trong ngày">
            <div className="homeroom-overview__kpi-card">
              <div className="homeroom-overview__kpi-top">
                <div className="homeroom-overview__kpi-meta">
                  <span className="homeroom-overview__kpi-label">Sĩ số bán trú</span>
                  <div className="homeroom-overview__kpi-value-row">
                    <span className="homeroom-overview__kpi-value">
                      {String(registered).padStart(2, "0")}
                    </span>
                    <span className="homeroom-overview__kpi-unit">suất đăng ký</span>
                  </div>
                </div>
                <div className="homeroom-overview__kpi-icon homeroom-overview__kpi-icon--green">
                  <Utensils size={20} aria-hidden="true" />
                </div>
              </div>
              <div className="homeroom-overview__kpi-bottom">
                <span className="homeroom-overview__sub-item">
                  <span className="homeroom-overview__dot homeroom-overview__dot--green" />
                  <strong>{regularMax}</strong> suất thường tối đa
                </span>
                <span className="homeroom-overview__sub-item">
                  <span className="homeroom-overview__dot homeroom-overview__dot--amber" />
                  <strong>{allergyCount}</strong> suất tránh dị ứng
                </span>
              </div>
            </div>

            <div className="homeroom-overview__kpi-card">
              <div className="homeroom-overview__kpi-top">
                <div className="homeroom-overview__kpi-meta">
                  <span className="homeroom-overview__kpi-label">Báo suất hôm nay</span>
                  <div className="homeroom-overview__kpi-value-row">
                    <span className="homeroom-overview__kpi-value homeroom-overview__kpi-value--blue">
                      {applicableMeals.length > 0
                        ? `${finalizedMeals}/${applicableMeals.length}`
                        : "00"}
                    </span>
                    <span className="homeroom-overview__kpi-unit">
                      {applicableMeals.length > 0 ? "bữa đã chốt" : "chưa có thực đơn"}
                    </span>
                  </div>
                </div>
                <div className="homeroom-overview__kpi-icon homeroom-overview__kpi-icon--blue">
                  {pendingMeals > 0 || applicableMeals.length === 0 ? (
                    <ClipboardCheck size={20} aria-hidden="true" />
                  ) : (
                    <CheckCircle2 size={20} aria-hidden="true" />
                  )}
                </div>
              </div>
              <div className="homeroom-overview__kpi-bottom">
                <span className="homeroom-overview__sub-item">
                  <span className="homeroom-overview__dot homeroom-overview__dot--green" />
                  <strong>{finalizedMeals}</strong> đã chốt
                </span>
                <span className="homeroom-overview__sub-item">
                  <span className="homeroom-overview__dot homeroom-overview__dot--amber" />
                  <strong>{pendingMeals}</strong> chờ khai báo
                </span>
              </div>
            </div>

            <div className="homeroom-overview__kpi-card">
              <div className="homeroom-overview__kpi-top">
                <div className="homeroom-overview__kpi-meta">
                  <span className="homeroom-overview__kpi-label">Dị ứng của lớp</span>
                  <div className="homeroom-overview__kpi-value-row">
                    <span
                      className={`homeroom-overview__kpi-value ${
                        allergyCount > 0 ? "homeroom-overview__kpi-value--amber" : ""
                      }`}
                    >
                      {String(allergyCount).padStart(2, "0")}
                    </span>
                    <span className="homeroom-overview__kpi-unit">học sinh</span>
                  </div>
                </div>
                <div
                  className={`homeroom-overview__kpi-icon ${
                    allergyCount > 0
                      ? "homeroom-overview__kpi-icon--amber"
                      : "homeroom-overview__kpi-icon--green"
                  }`}
                >
                  {allergyCount > 0 ? (
                    <ShieldAlert size={20} aria-hidden="true" />
                  ) : (
                    <ShieldCheck size={20} aria-hidden="true" />
                  )}
                </div>
              </div>
              <div className="homeroom-overview__kpi-bottom">
                <span className="homeroom-overview__sub-item">
                  <span className="homeroom-overview__dot homeroom-overview__dot--slate" />
                  <strong>{allergyGroups.length}</strong> nhóm nguyên liệu
                </span>
                <Link
                  to={ROUTER.SCHOOL_HOMEROOM_ALLERGIES}
                  className="homeroom-overview__inline-link"
                >
                  Xem trang dị ứng →
                </Link>
              </div>
            </div>
          </section>

          <div className="homeroom-overview__panels">
            <section className="homeroom-overview__panel" aria-label="Suất ăn hôm nay">
              <div className="homeroom-overview__panel-head">
                <div>
                  <h2>Suất ăn hôm nay</h2>
                  <p>
                    {applicableMeals.length === 0
                      ? "Hôm nay lớp chưa có thực đơn đã duyệt."
                      : pendingMeals
                        ? `${pendingMeals} bữa cần hoàn tất khai báo cho bếp.`
                        : "Đã hoàn tất khai báo tất cả các bữa hôm nay."}
                  </p>
                </div>
                <Button
                  component={Link}
                  to={`${ROUTER.SCHOOL_DAILY_CONFIRM}?date=${today}`}
                  size="small"
                  variant={pendingMeals > 0 ? "contained" : "outlined"}
                  disableElevation
                  endIcon={<ArrowRight size={15} aria-hidden="true" />}
                >
                  {pendingMeals > 0 ? "Khai báo" : "Xem chi tiết"}
                </Button>
              </div>

              {applicableMeals.length > 0 ? (
                <TableContainer className="homeroom-overview__table-wrap">
                  <Table size="small" aria-label="Danh sách bữa ăn hôm nay">
                    <TableHead className="homeroom-overview__table-head">
                      <TableRow>
                        <TableCell>Bữa ăn</TableCell>
                        <TableCell>Số suất</TableCell>
                        <TableCell align="right">Trạng thái</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {applicableMeals.map(meal => {
                        const submission = data.submissions[meal.type]
                        const status = statusMeta(submission)
                        return (
                          <TableRow key={meal.type} className="homeroom-overview__table-row">
                            <TableCell>
                              <strong className="homeroom-overview__cell-primary">
                                {meal.label}
                              </strong>
                            </TableCell>
                            <TableCell>
                              <span className="homeroom-overview__cell-num">
                                {submission
                                  ? `${submission.totalPortions} / ${registered} suất`
                                  : `${registered} suất đăng ký`}
                              </span>
                            </TableCell>
                            <TableCell align="right">
                              <Chip
                                size="small"
                                label={status.label}
                                className={`homeroom-overview__status homeroom-overview__status--${status.tone}`}
                              />
                            </TableCell>
                          </TableRow>
                        )
                      })}
                    </TableBody>
                  </Table>
                </TableContainer>
              ) : (
                <div className="homeroom-overview__empty-box">
                  Hôm nay lớp chưa có thực đơn đã duyệt. Bạn vẫn có thể xem lịch sử hoặc điểm danh ngày kế tiếp ở màn Báo suất ăn.
                </div>
              )}
            </section>

            <section className="homeroom-overview__panel" aria-label="Thông tin dị ứng của lớp">
              <div className="homeroom-overview__panel-head">
                <div>
                  <h2>Dị ứng của lớp</h2>
                  <p>
                    {allergyGroups.length
                      ? `${allergyCount} học sinh cần tránh theo ${allergyGroups.length} nhóm nguyên liệu.`
                      : "Lớp chưa có nguyên liệu dị ứng được ghi nhận."}
                  </p>
                </div>
                <div className="homeroom-overview__panel-actions">
                  <Button
                    size="small"
                    variant="outlined"
                    startIcon={<PencilLine size={15} aria-hidden="true" />}
                    onClick={() => setAllergyDialogOpen(true)}
                  >
                    Cập nhật
                  </Button>
                  <Button
                    component={Link}
                    to={ROUTER.SCHOOL_HOMEROOM_ALLERGIES}
                    size="small"
                    variant="contained"
                    disableElevation
                    endIcon={<ArrowRight size={15} aria-hidden="true" />}
                  >
                    Trang dị ứng
                  </Button>
                </div>
              </div>

              {allergyGroups.length > 0 ? (
                <TableContainer className="homeroom-overview__table-wrap">
                  <Table size="small" aria-label="Bảng nhóm dị ứng của lớp">
                    <TableHead className="homeroom-overview__table-head">
                      <TableRow>
                        <TableCell>Nhóm</TableCell>
                        <TableCell>Nguyên liệu cần tránh</TableCell>
                        <TableCell align="right">Học sinh</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {allergyGroups.map(group => (
                        <TableRow key={group.groupNo} className="homeroom-overview__table-row">
                          <TableCell>
                            <span className="homeroom-overview__group-chip">
                              Nhóm {group.groupNo}
                            </span>
                          </TableCell>
                          <TableCell>
                            <strong className="homeroom-overview__cell-primary">
                              {allergyGroupLabel(group)}
                            </strong>
                          </TableCell>
                          <TableCell align="right">
                            <span className="homeroom-overview__count-text">
                              {group.count} em
                            </span>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </TableContainer>
              ) : (
                <div className="homeroom-overview__empty-box">
                  Chưa ghi nhận học sinh dị ứng. Bấm <strong>Cập nhật</strong> hoặc mở trang <strong>Dị ứng của lớp</strong> để khai báo khi có phát sinh.
                </div>
              )}
            </section>
          </div>

          <ClassAllergyDialog
            open={allergyDialogOpen}
            onClose={() => setAllergyDialogOpen(false)}
            onSaved={() => {
              setAllergyDialogOpen(false)
              load()
            }}
            allergies={allergies}
            maxStudents={registered}
          />

          <div className="homeroom-overview__footer-card">
            <div className="homeroom-overview__footer-lead">
              <span className="homeroom-overview__footer-icon" aria-hidden="true">
                <MessageSquareText size={18} />
              </span>
              <div>
                <strong>Khiếu nại bữa ăn</strong>
                <p>Gửi hoặc theo dõi phản ánh về chất lượng bữa ăn của lớp tới Ban Giám hiệu</p>
              </div>
            </div>
            <Button
              component={Link}
              to={ROUTER.SCHOOL_MEAL_COMPLAINTS}
              variant="outlined"
              size="small"
              endIcon={<ArrowRight size={15} aria-hidden="true" />}
            >
              Mở khiếu nại bữa ăn
            </Button>
          </div>
        </>
      )}
    </div>
  )
}

export default HomeroomOverview
