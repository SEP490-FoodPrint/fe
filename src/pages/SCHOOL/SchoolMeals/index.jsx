import React, { useEffect, useState } from "react"
import { Alert, Button, Dialog, DialogActions, DialogTitle, Paper, Skeleton } from "@mui/material"
import AddIcon from "@mui/icons-material/Add"
import notice from "src/components/Notice"
import { NO_DATA_TEXT } from "src/constants/ui"
import SchoolMealService from "src/services/SchoolMealService"
import SchoolMealCard from "./component/SchoolMealCard"
import SchoolMealForm from "./component/SchoolMealForm"
import { sortMeals } from "./component/schoolMealRules"
import "./style.scss"

const errorMessage = (failure, fallback) => failure?.response?.data?.message || fallback
const loadError = "Không thể tải danh sách bữa ăn."

export default function SchoolMeals() {
  const [meals, setMeals] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [loadVersion, setLoadVersion] = useState(0)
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
      notice({ msg: errorMessage(failure, fallback), isSuccess: false })
    } finally {
      setBusy(false)
    }
  }

  const save = payload => dialog.meal
    ? mutate(() => SchoolMealService.update(dialog.meal.id, payload), "Đã lưu bữa ăn.", "Không thể lưu bữa ăn.")
    : mutate(() => SchoolMealService.create(payload), "Đã thêm bữa ăn.", "Không thể thêm bữa ăn.")

  const remove = () =>
    mutate(() => SchoolMealService.remove(dialog.meal.id), "Đã xóa bữa ăn.", "Không thể xóa bữa ăn.")

  return (
    <div className="school-meals-page">
      <header>
        <nav className="school-meals-page__breadcrumb" aria-label="Đường dẫn trang">
          <span>Ban Giám hiệu</span>
          <span aria-hidden="true">/</span>
          <strong aria-current="page">Bữa ăn</strong>
        </nav>
        <h1>Bữa ăn của trường</h1>
        <p className="school-meals-page__intro">
          Các bữa phát trong ngày, theo thứ tự. Bữa đang được thực đơn sử dụng thì không sửa giờ hoặc xóa được. Bữa trưa và bữa xế là bữa mặc định, không xóa được.
        </p>
      </header>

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
        <>
          {meals.length ? (
            <ul className="school-meals-page__list" aria-label="Danh sách bữa ăn">
              {meals.map(meal => (
                <SchoolMealCard
                  key={meal.id}
                  meal={meal}
                  onEdit={selected => setDialog({ type: "form", meal: selected })}
                  onDelete={selected => setDialog({ type: "delete", meal: selected })}
                />
              ))}
            </ul>
          ) : (
            <Paper variant="outlined" className="school-meals-page__empty">{NO_DATA_TEXT}</Paper>
          )}
          <div className="school-meals-page__footer">
            <Button variant="contained" startIcon={<AddIcon />} onClick={() => setDialog({ type: "form" })}>
              Thêm bữa
            </Button>
          </div>
        </>
      )}

      {dialog?.type === "form" && (
        <SchoolMealForm meal={dialog.meal} meals={meals} busy={busy} onClose={closeDialog} onSave={save} />
      )}
      {dialog?.type === "delete" && (
        <Dialog open onClose={closeDialog} aria-labelledby="school-meal-delete-title" fullWidth maxWidth="xs">
          <DialogTitle id="school-meal-delete-title" className="school-meals-page__delete-title">
            Xóa bữa {dialog.meal.name}?
          </DialogTitle>
          <DialogActions>
            <Button color="inherit" onClick={closeDialog} disabled={busy} autoFocus>Hủy</Button>
            <Button variant="contained" color="error" onClick={remove} disabled={busy}>
              {busy ? "Đang xóa…" : "Xóa"}
            </Button>
          </DialogActions>
        </Dialog>
      )}
    </div>
  )
}
