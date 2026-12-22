import React, { useEffect, useMemo, useState } from "react"
import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Skeleton,
} from "@mui/material"
import AddIcon from "@mui/icons-material/Add"
import notice from "src/components/Notice"
import SchoolMealService from "src/services/SchoolMealService"
import SchoolTimeWindowService from "src/services/SchoolTimeWindowService"
import { batchTimes, buildTimelineItems, mealWarnings } from "src/utils/mealTimeline"
import MealTimeline from "./component/MealTimeline"
import SchoolMealForm from "./component/SchoolMealForm"
import { mealServerErrors, sortMeals, validateMealRemoval } from "./component/schoolMealRules"
import { UtensilsCrossed } from "lucide-react"
import { PageTitleBar, listToolbarStyles as lt } from "src/components/ListToolbar"
import "./style.scss"

const errorMessage = (failure, fallback) => failure?.response?.data?.message || fallback
const loadError = "Không thể tải danh sách bữa ăn."

export default function SchoolMeals() {
  const [meals, setMeals] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [loadVersion, setLoadVersion] = useState(0)
  const [times, setTimes] = useState(null)
  const [timesError, setTimesError] = useState(false)
  const [timesVersion, setTimesVersion] = useState(0)
  const [dialog, setDialog] = useState(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    const controller = new AbortController()
    const load = async () => {
      try {
        const response = await SchoolMealService.list(controller.signal)
        if (!Array.isArray(response?.data)) throw new Error(loadError)
        if (!controller.signal.aborted) setMeals(sortMeals(response.data))
      } catch (failure) {
        if (!controller.signal.aborted) setError(errorMessage(failure, loadError))
      } finally {
        if (!controller.signal.aborted) setLoading(false)
      }
    }
    void load()
    return () => controller.abort()
  }, [loadVersion])

  useEffect(() => {
    let active = true
    const load = async () => {
      try {
        const response = await SchoolTimeWindowService.getMine()
        if (!Array.isArray(response?.data?.windows)) throw new Error()
        if (active) setTimes(batchTimes(response.data.windows))
      } catch {
        if (active) setTimesError(true)
      }
    }
    void load()
    return () => { active = false }
  }, [timesVersion])

  const reloadTimes = () => {
    setTimesError(false)
    setTimesVersion(version => version + 1)
  }

  const reload = () => {
    setError("")
    setLoading(true)
    setLoadVersion(version => version + 1)
  }

  const closeDialog = () => {
    if (!busy) setDialog(null)
  }

  const mutate = async (operation, success, fallback) => {
    if (busy) return
    setBusy(true)
    try {
      await operation()
      notice({ msg: success })
      setDialog(null)
      reload()
    } catch (failure) {
      const fields = mealServerErrors(failure)
      const errors = dialog.type === "delete" ? { timeline: fields.timeline } : fields
      if (Object.values(errors).some(Boolean)) {
        setDialog(current => ({ ...current, errors }))
      } else {
        notice({ msg: errorMessage(failure, fallback), isSuccess: false })
      }
    } finally {
      setBusy(false)
    }
  }

  const save = payload => dialog.meal
    ? mutate(() => SchoolMealService.update(dialog.meal.id, payload), "Đã lưu bữa ăn.", "Không thể lưu bữa ăn.")
    : mutate(() => SchoolMealService.create(payload), "Đã thêm bữa ăn.", "Không thể thêm bữa ăn.")

  const timelineItems = useMemo(() => buildTimelineItems(meals, times), [meals, times])
  const warnings = useMemo(() => mealWarnings(meals, times), [meals, times])

  const removalIssues = dialog?.type === "delete" ? validateMealRemoval(meals, dialog.meal, times) : []
  const removalErrors = dialog?.errors?.timeline ?? removalIssues
  const remove = () => {
    if (removalIssues.length) return
    void mutate(() => SchoolMealService.remove(dialog.meal.id), "Đã xóa bữa ăn.", "Không thể xóa bữa ăn.")
  }

  return (
    <div className="school-meals-page">
      <header>
        <PageTitleBar
          icon={<UtensilsCrossed size={20} />}
          title="Khung giờ vận hành"
          actions={
            !loading && !error && (
              <Button variant="contained" disableElevation startIcon={<AddIcon />} onClick={() => setDialog({ type: "form" })}>
                Thêm bữa
              </Button>
            )
          }
        />
        <p className={lt.intro}>
          Thứ tự bữa được tự động xếp theo giờ bắt đầu chế biến. Muốn dừng hẳn một bữa, bấm Sửa và tắt “Đang hoạt động” khi bữa chưa có trong thực đơn từ tuần này trở đi; dữ liệu cũ vẫn giữ nguyên. Sau giờ nhận hàng Đợt 2 phải còn ít nhất một bữa đang hoạt động. Bữa trưa và bữa xế là bữa mặc định, dừng được nhưng không xóa được.
        </p>
      </header>

      {timesError && (
        <Alert severity="warning" action={<Button color="inherit" size="small" onClick={reloadTimes}>Thử lại</Button>}>
          Không tải được lịch nhắc việc, máy chủ sẽ kiểm tra khi lưu.
        </Alert>
      )}

      {loading ? (
        <div className="school-meals-page__list" role="status" aria-label="Đang tải danh sách bữa ăn">
          <Skeleton variant="rounded" className="school-meals-page__skeleton" />
          <Skeleton variant="rounded" className="school-meals-page__skeleton" />
        </div>
      ) : error ? (
        <Alert
          severity="error"
          action={<Button color="inherit" size="small" onClick={reload}>Thử lại</Button>}
        >
          {error}
        </Alert>
      ) : (
        <MealTimeline
          items={timelineItems}
          mealsCount={meals.length}
          warnings={warnings}
          timesLoading={times === null && !timesError}
          onEditMeal={selected => setDialog({ type: "form", meal: selected })}
          onDeleteMeal={selected => setDialog({ type: "delete", meal: selected })}
        />
      )}

      {dialog?.type === "form" && (
        <SchoolMealForm
          meal={dialog.meal}
          meals={meals}
          times={times}
          serverErrors={dialog.errors}
          clearServerErrors={() => setDialog(current => ({ ...current, errors: undefined }))}
          busy={busy}
          onClose={closeDialog}
          onSave={save}
        />
      )}
      {dialog?.type === "delete" && (
        <Dialog open onClose={closeDialog} aria-labelledby="school-meal-delete-title" fullWidth maxWidth="xs">
          <DialogTitle id="school-meal-delete-title" className="school-meals-page__delete-title">
            Xóa bữa {dialog.meal.name}?
          </DialogTitle>
          {removalErrors.length > 0 && (
            <DialogContent>
              <Alert severity="error">
                {removalErrors.map((message, index) => <div key={index}>{message}</div>)}
              </Alert>
            </DialogContent>
          )}
          <DialogActions>
            <Button color="inherit" onClick={closeDialog} disabled={busy} autoFocus>Hủy</Button>
            <Button variant="contained" color="error" onClick={remove} disabled={busy || removalIssues.length > 0}>
              {busy ? "Đang xóa…" : "Xóa"}
            </Button>
          </DialogActions>
        </Dialog>
      )}
    </div>
  )
}
