import React, { useEffect, useMemo, useState } from "react"
import { Alert, Button, Divider, InputAdornment, MenuItem, Paper, Skeleton, TextField } from "@mui/material"
import {
  AlertCircle,
  CalendarClock,
  CheckCircle2,
  ClipboardCheck,
  PackageCheck,
  RotateCcw,
  Truck,
  Utensils,
} from "lucide-react"
import notice from "src/components/Notice"
import SchoolTimeWindowService from "src/services/SchoolTimeWindowService"
import TimeWindowSection from "./component/TimeWindowSection"
import {
  DAY_OF_WEEK_OPTIONS,
  DEFAULT_SHELF_DAYS,
  PROCESS_LABELS,
  SECTION_PROCESSES,
  SHELF_DAYS_FIELD,
  WEEKLY_PROCESS,
  buildPayload,
  fieldKey,
  hasAnyConfigured,
  isFormChanged,
  labelsFrom,
  parseSaveError,
  sectionStatus,
  shelfDaysStatus,
  toForm,
  validateForm,
} from "./component/timeWindowConfig"
import "./style.scss"

const errorMessage = (failure, fallback) => failure?.response?.data?.message || fallback

function MealServingTimes() {
  const [labels, setLabels] = useState(PROCESS_LABELS)
  const [saved, setSaved] = useState(() => toForm(null))
  const [form, setForm] = useState(() => toForm(null))
  const [serverErrors, setServerErrors] = useState({})
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState("")

  const applyResponse = data => {
    const next = toForm(data)
    setLabels(labelsFrom(data))
    setSaved(next)
    setForm(next)
    setServerErrors({})
  }

  useEffect(() => {
    let active = true
    const load = async () => {
      try {
        const response = await SchoolTimeWindowService.getMine()
        if (active) applyResponse(response?.data)
      } catch (failure) {
        if (active) setError(errorMessage(failure, "Không thể tải khung giờ vận hành."))
      } finally {
        if (active) setLoading(false)
      }
    }
    void load()
    return () => {
      active = false
    }
  }, [])

  const clientErrors = useMemo(() => validateForm(form), [form])
  const errors = { ...serverErrors, ...clientErrors }
  const hasClientErrors = Object.keys(clientErrors).length > 0
  const changed = isFormChanged(form, saved)
  const hasConfigured = hasAnyConfigured(saved)
  const canSave = !saving && changed && !hasClientErrors

  const updateForm = update => {
    setServerErrors({})
    setForm(update)
  }

  const setWindow = (process, part, value) =>
    updateForm(current => ({
      ...current,
      windows: { ...current.windows, [process]: { ...current.windows[process], [part]: value } },
    }))

  const reset = () => {
    setServerErrors({})
    setForm(saved)
  }

  const save = async event => {
    event.preventDefault()
    if (!canSave) return
    setSaving(true)
    try {
      const response = await SchoolTimeWindowService.updateMine(buildPayload(form))
      if (Array.isArray(response?.data?.windows)) applyResponse(response.data)
      else setSaved(form)
      notice({ msg: "Đã lưu khung giờ vận hành" })
    } catch (failure) {
      const { message, fields } = parseSaveError(failure, "Không thể lưu khung giờ vận hành.")
      setServerErrors(fields)
      notice({ msg: message, isSuccess: false })
    } finally {
      setSaving(false)
    }
  }

  const timeField = (process, label = labels[process]) => {
    const key = fieldKey(process, "time")
    return (
      <TextField
        key={key}
        type="time"
        label={label}
        value={form.windows[process].time}
        disabled={saving}
        error={Boolean(errors[key])}
        helperText={errors[key]}
        onChange={event => setWindow(process, "time", event.target.value)}
        slotProps={{ inputLabel: { shrink: true } }}
      />
    )
  }

  const menuDayKey = fieldKey(WEEKLY_PROCESS, "dayOfWeek")

  return (
    <div className="meal-times-page">
      <header>
        <nav className="meal-times-page__breadcrumb" aria-label="Đường dẫn trang">
          <span>Ban Giám hiệu</span>
          <span>/</span>
          <strong>Khung giờ vận hành</strong>
        </nav>
        <h1>Khung giờ vận hành</h1>
        <p className="meal-times-page__intro">
          Các mốc dưới đây chỉ dùng để gửi email nhắc trước giờ, không mở hay chặn thao tác nào. Để trống mốc nào thì
          không nhắc mốc đó. Mốc hằng ngày chỉ nhắc vào ngày học từ Thứ Hai đến Thứ Sáu.
        </p>
      </header>

      {loading && <Skeleton variant="rounded" height={480} />}

      {!loading && error && <Alert severity="error">{error}</Alert>}

      {!loading && !error && (
        <Paper component="form" variant="outlined" className="meal-times-page__card" onSubmit={save} noValidate>
          <TimeWindowSection
            icon={CalendarClock}
            title="Thực đơn"
            status={sectionStatus(SECTION_PROCESSES.menu, form, saved)}
            fieldsLabel="Hạn mong muốn nộp thực đơn"
            note="Đây là mốc nhắc trong tuần liền trước tuần áp dụng; quá mốc vẫn sửa được thực đơn. Thực đơn chỉ khoá sau hết Chủ nhật của tuần trước tuần áp dụng, mốc khoá này cố định."
          >
            <TextField
              select
              label="Thứ"
              value={form.windows[WEEKLY_PROCESS].dayOfWeek}
              disabled={saving}
              error={Boolean(errors[menuDayKey])}
              helperText={errors[menuDayKey]}
              onChange={event => setWindow(WEEKLY_PROCESS, "dayOfWeek", event.target.value)}
              slotProps={{ inputLabel: { shrink: true }, select: { displayEmpty: true } }}
            >
              <MenuItem value="">Không đặt mốc</MenuItem>
              {DAY_OF_WEEK_OPTIONS.map(option => (
                <MenuItem key={option.value} value={option.value}>
                  {option.label}
                </MenuItem>
              ))}
            </TextField>
            {timeField(WEEKLY_PROCESS, "Giờ")}
          </TimeWindowSection>

          <Divider className="meal-times-page__divider" />

          <TimeWindowSection
            icon={Truck}
            title="Nhập hàng & nhận hàng"
            status={sectionStatus(SECTION_PROCESSES.supply, form, saved)}
            note="Nhắc nhận đơn hàng được gửi cho nhà cung cấp có đơn giao đúng đợt trong ngày."
          >
            {SECTION_PROCESSES.supply.map(process => timeField(process))}
          </TimeWindowSection>

          <Divider className="meal-times-page__divider" />

          <TimeWindowSection
            icon={ClipboardCheck}
            title="Điểm danh"
            status={sectionStatus(SECTION_PROCESSES.attendance, form, saved)}
          >
            {SECTION_PROCESSES.attendance.map(process => timeField(process))}
          </TimeWindowSection>

          <Divider className="meal-times-page__divider" />

          <TimeWindowSection
            icon={Utensils}
            title="Bữa ăn"
            status={sectionStatus(SECTION_PROCESSES.meals, form, saved)}
            note="Giờ ăn trưa còn dùng để chia ca bếp: sau giờ này bếp chỉ xử lý lô bữa xế."
          >
            {SECTION_PROCESSES.meals.map(process => timeField(process))}
          </TimeWindowSection>

          <Divider className="meal-times-page__divider" />

          <TimeWindowSection
            icon={PackageCheck}
            title="Hạn dùng khi nhập kho"
            status={shelfDaysStatus(form, saved)}
            emptyLabel={`Mặc định ${DEFAULT_SHELF_DAYS} ngày`}
            note="Lô đồ lưu kho phải còn ít nhất số ngày hạn dùng này. Áp dụng khi kho tiếp nhận và khi nhà cung cấp khai lô giao cho trường."
            wide
          >
            <TextField
              label="Số ngày hạn dùng còn lại tối thiểu của đồ lưu kho"
              value={form[SHELF_DAYS_FIELD]}
              placeholder={String(DEFAULT_SHELF_DAYS)}
              disabled={saving}
              error={Boolean(errors[SHELF_DAYS_FIELD])}
              helperText={errors[SHELF_DAYS_FIELD] || `Để trống để dùng mặc định ${DEFAULT_SHELF_DAYS} ngày.`}
              onChange={event => {
                const value = event.target.value
                updateForm(current => ({ ...current, [SHELF_DAYS_FIELD]: value }))
              }}
              slotProps={{
                inputLabel: { shrink: true },
                htmlInput: { inputMode: "numeric", autoComplete: "off" },
                input: { endAdornment: <InputAdornment position="end">ngày</InputAdornment> },
              }}
            />
          </TimeWindowSection>

          <div className="meal-times-page__footer">
            <div className="meal-times-page__status-info">
              {changed && hasClientErrors && (
                <span className="meal-times-page__status-text warning">
                  <AlertCircle size={16} /> Kiểm tra lại các ô báo lỗi trước khi lưu.
                </span>
              )}
              {changed && !hasClientErrors && (
                <span className="meal-times-page__status-text warning">
                  <AlertCircle size={16} /> Có thay đổi chưa lưu. Nhấn &quot;Lưu cấu hình&quot; để áp dụng.
                </span>
              )}
              {!changed && hasConfigured && (
                <span className="meal-times-page__status-text success">
                  <CheckCircle2 size={16} /> Cấu hình đã lưu đang được áp dụng.
                </span>
              )}
              {!changed && !hasConfigured && <span>Chưa có mốc nào được thiết lập.</span>}
            </div>
            <div className="meal-times-page__actions">
              {changed && (
                <Button
                  type="button"
                  variant="outlined"
                  color="inherit"
                  disabled={saving}
                  startIcon={<RotateCcw size={15} />}
                  onClick={reset}
                >
                  Hủy thay đổi
                </Button>
              )}
              <Button
                type="submit"
                variant="contained"
                disabled={!canSave}
                startIcon={!changed && hasConfigured ? <CheckCircle2 size={16} /> : undefined}
              >
                {saving ? "Đang lưu..." : !changed && hasConfigured ? "Đã lưu cấu hình" : "Lưu cấu hình"}
              </Button>
            </div>
          </div>
        </Paper>
      )}
    </div>
  )
}

export default MealServingTimes
