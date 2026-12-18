import React, { useCallback, useEffect, useMemo, useRef, useState } from "react"
import {
  Alert,
  Button,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  MenuItem,
  Skeleton,
  TextField,
} from "@mui/material"
import AddRoundedIcon from "@mui/icons-material/AddRounded"
import notice from "src/components/Notice"
import AcademicYearService from "src/services/AcademicYearService"
import DateFieldVN from "src/components/Common/DateFieldVN"
import HolidayEditor from "./component/HolidayEditor"
import { CalendarRange } from "lucide-react"
import { PageTitleBar, listToolbarStyles as lt } from "src/components/ListToolbar"
import "./style.scss"

const emptyForm = {
  academicYear: "",
  startDate: "",
  endDate: "",
  holidays: [],
}
const formatDate = value => (value ? value.split("-").reverse().join("/") : "—")
const NEW_YEAR_VALUE = "__new__"
const errorMessage = (failure, fallback) =>
  failure?.response?.data?.message || fallback
const normalize = value => ({
  academicYear: value?.academicYear || "",
  startDate: value?.startDate || "",
  endDate: value?.endDate || "",
  holidays: (value?.holidays || []).map(holiday => ({
    startDate: holiday.startDate || holiday.date || "",
    endDate: holiday.endDate || holiday.startDate || holiday.date || "",
    reason: holiday.reason || "",
  })),
})

function AcademicYearConfiguration() {
  const [years, setYears] = useState([])
  const [selectedId, setSelectedId] = useState(null)
  const [saved, setSaved] = useState(emptyForm)
  const [form, setForm] = useState(emptyForm)
  const [creating, setCreating] = useState(false)
  const [loadingList, setLoadingList] = useState(true)
  const [loadingDetail, setLoadingDetail] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState("")
  const [pendingAction, setPendingAction] = useState(null)
  const savingRef = useRef(false)

  const changed = useMemo(
    () => JSON.stringify(form) !== JSON.stringify(saved),
    [form, saved],
  )
  const duplicateLabel =
    creating &&
    years.some(
      year =>
        year.academicYear.trim().toLowerCase() ===
        form.academicYear.trim().toLowerCase(),
    )
  const dateRangeInvalid = Boolean(
    form.startDate && form.endDate && form.startDate > form.endDate,
  )
  const holidayRangeInvalid = form.holidays.some(
    holiday =>
      holiday.startDate < form.startDate || holiday.endDate > form.endDate,
  )
  const valid =
    form.academicYear.trim() &&
    form.startDate &&
    form.endDate &&
    !dateRangeInvalid &&
    !holidayRangeInvalid &&
    !duplicateLabel

  const loadDetail = useCallback(async id => {
    setLoadingDetail(true)
    setError("")
    try {
      const response = await AcademicYearService.get(id)
      const value = normalize(response.data)
      setSelectedId(id)
      setCreating(false)
      setSaved(value)
      setForm(value)
    } catch (failure) {
      setError(errorMessage(failure, "Không thể tải cấu hình niên khóa."))
    } finally {
      setLoadingDetail(false)
    }
  }, [])

  const loadList = useCallback(
    async preferredId => {
      setLoadingList(true)
      setError("")
      try {
        const response = await AcademicYearService.list()
        const items = response.data || []
        setYears(items)
        const nextId = preferredId || items[0]?.id
        if (nextId) await loadDetail(nextId)
        else {
          setCreating(true)
          setSelectedId(null)
          setSaved(emptyForm)
          setForm(emptyForm)
        }
      } catch (failure) {
        setError(errorMessage(failure, "Không thể tải danh sách niên khóa."))
      } finally {
        setLoadingList(false)
      }
    },
    [loadDetail],
  )

  useEffect(() => {
    void loadList()
  }, [loadList])
  useEffect(() => {
    const warn = event => {
      if (changed) {
        event.preventDefault()
        event.returnValue = ""
      }
    }
    window.addEventListener("beforeunload", warn)
    return () => window.removeEventListener("beforeunload", warn)
  }, [changed])

  const startCreate = () => {
    setSelectedId(null)
    setCreating(true)
    setSaved(emptyForm)
    setForm(emptyForm)
    setError("")
  }
  const requestAction = action => {
    if (changed) setPendingAction(() => action)
    else action()
  }
  const cancelChanges = () => {
    if (creating) {
      if (years[0]) void loadDetail(years[0].id)
      else startCreate()
    } else setForm(saved)
  }

  const save = async () => {
    if (!valid || !changed || savingRef.current) return
    savingRef.current = true
    setSaving(true)
    try {
      const payload = {
        startDate: form.startDate,
        endDate: form.endDate,
        holidays: form.holidays,
      }
      const response = creating
        ? await AcademicYearService.create({
            academicYear: form.academicYear.trim(),
            ...payload,
          })
        : await AcademicYearService.update(selectedId, payload)
      notice({
        msg: creating ? "Đã thêm niên khóa" : "Đã lưu cấu hình niên khóa",
      })
      const value = normalize(response.data)
      setSaved(value)
      setForm(value)
      setSelectedId(response.data.id)
      setCreating(false)
      await loadList(response.data.id)
    } catch (failure) {
      notice({
        msg: errorMessage(failure, "Không thể lưu cấu hình niên khóa."),
        isSuccess: false,
      })
    } finally {
      savingRef.current = false
      setSaving(false)
    }
  }

  return (
    <div className="academic-year-page">
      <PageTitleBar icon={<CalendarRange size={20} />} title="Thiết lập niên khóa" />
      {error && (
        <Alert
          severity="error"
          action={
            <Button color="inherit" onClick={() => loadList(selectedId)}>
              Thử lại
            </Button>
          }
        >
          {error}
        </Alert>
      )}
      <div className="academic-year-page__toolbar">
        {loadingList ? (
          <Skeleton variant="rounded" width={320} height={40} />
        ) : (
          <TextField
            select
            size="small"
            label="Niên khóa"
            className="academic-year-page__picker"
            value={creating ? NEW_YEAR_VALUE : selectedId || ""}
            disabled={saving || (!years.length && !creating)}
            onChange={event => {
              const id = event.target.value
              if (id !== NEW_YEAR_VALUE && id !== selectedId)
                requestAction(() => loadDetail(id))
            }}
          >
            {creating && (
              <MenuItem value={NEW_YEAR_VALUE} disabled>
                Niên khóa mới (chưa lưu)
              </MenuItem>
            )}
            {years.map(year => (
              <MenuItem key={year.id} value={year.id}>
                {year.academicYear} · {formatDate(year.startDate)} –{" "}
                {formatDate(year.endDate)}
              </MenuItem>
            ))}
          </TextField>
        )}
        <Button
          variant="contained"
          startIcon={<AddRoundedIcon />}
          disabled={saving || loadingList || creating}
          onClick={() => requestAction(startCreate)}
        >
          Thêm niên khóa
        </Button>
        {!loadingList && !years.length && (
          <span className="academic-year-page__empty">
            Chưa có niên khóa. Thêm cấu hình đầu tiên để thiết lập lịch dùng
            chung cho trường.
          </span>
        )}
      </div>
      <section
        className="academic-year-page__form"
        aria-busy={loadingDetail || saving}
      >
        {loadingDetail ? (
          <>
            <Skeleton width="45%" height={38} />
            <Skeleton variant="rounded" height={230} />
            <Skeleton variant="rounded" height={180} />
          </>
        ) : (
          <>
            <div className="academic-year-page__form-heading">
              <div>
                <h2>
                  {creating
                    ? "Thêm niên khóa"
                    : `Niên khóa ${form.academicYear}`}
                </h2>
                <p>
                  {creating
                    ? "Khai báo lịch học chung mới cho toàn trường."
                    : "Cập nhật khoảng thời gian và ngày nghỉ. Tên niên khóa được giữ nguyên để bảo toàn lịch sử."}
                </p>
              </div>
              {!creating && <span>Đã lưu</span>}
            </div>
            <div className="academic-year-page__fields">
              <TextField
                fullWidth
                size="small"
                label="Niên khóa"
                value={form.academicYear}
                disabled={!creating || saving}
                error={duplicateLabel}
                helperText={
                  duplicateLabel
                    ? "Niên khóa này đã tồn tại."
                    : creating
                      ? "Nhập theo dạng năm-năm sau, ví dụ 2027-2028. Khoảng ngày không được chồng niên khóa khác."
                      : undefined
                }
                placeholder="2027-2028"
                slotProps={{ htmlInput: { maxLength: 30 } }}
                onChange={event =>
                  setForm(current => ({
                    ...current,
                    academicYear: event.target.value,
                  }))
                }
              />
              <DateFieldVN
                fullWidth
                size="small"
                label="Ngày bắt đầu"
                value={form.startDate}
                disabled={saving}
                onChange={startDate =>
                  setForm(current => ({
                    ...current,
                    startDate,
                  }))
                }
              />
              <DateFieldVN
                fullWidth
                size="small"
                label="Ngày kết thúc"
                value={form.endDate}
                disabled={saving}
                min={form.startDate}
                error={dateRangeInvalid}
                helperText={
                  dateRangeInvalid
                    ? "Ngày kết thúc phải bằng hoặc sau ngày bắt đầu."
                    : undefined
                }
                onChange={endDate =>
                  setForm(current => ({
                    ...current,
                    endDate,
                  }))
                }
              />
            </div>
            {holidayRangeInvalid && (
              <Alert severity="warning">
                Có kỳ nghỉ nằm ngoài khoảng niên khóa mới. Hãy sửa hoặc xóa
                khoảng đó trước khi lưu.
              </Alert>
            )}
            <HolidayEditor
              holidays={form.holidays}
              startDate={form.startDate}
              endDate={form.endDate}
              disabled={saving}
              onChange={holidays =>
                setForm(current => ({ ...current, holidays }))
              }
            />
            <div className="academic-year-page__actions">
              <p>
                {changed
                  ? "Bạn có thay đổi chưa lưu."
                  : "Dữ liệu đang hiển thị đã được lưu."}
              </p>
              <div>
                <Button
                  disabled={saving || !changed}
                  onClick={() => requestAction(cancelChanges)}
                >
                  Hủy thay đổi
                </Button>
                <Button
                  variant="contained"
                  disabled={saving || !changed || !valid}
                  onClick={save}
                >
                  {saving ? (
                    <>
                      <CircularProgress size={18} color="inherit" /> Đang lưu
                    </>
                  ) : (
                    "Lưu cấu hình"
                  )}
                </Button>
              </div>
            </div>
          </>
        )}
      </section>
      <Dialog
        open={Boolean(pendingAction)}
        onClose={() => setPendingAction(null)}
        maxWidth="xs"
        fullWidth
      >
        <DialogTitle>Bỏ thay đổi chưa lưu?</DialogTitle>
        <DialogContent>
          <DialogContentText>
            Các thay đổi trong biểu mẫu hiện tại sẽ không được lưu lại.
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setPendingAction(null)}>
            Tiếp tục chỉnh sửa
          </Button>
          <Button
            color="error"
            onClick={() => {
              const action = pendingAction
              setPendingAction(null)
              action?.()
            }}
          >
            Bỏ thay đổi
          </Button>
        </DialogActions>
      </Dialog>
    </div>
  )
}

export default AcademicYearConfiguration
