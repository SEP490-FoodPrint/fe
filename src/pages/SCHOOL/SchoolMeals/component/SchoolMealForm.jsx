import React, { useState } from "react"
import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControl,
  FormControlLabel,
  FormHelperText,
  Link,
  Switch,
  TextField,
} from "@mui/material"
import { Link as RouterLink } from "react-router-dom"
import ROUTER from "src/router/ROUTER"
import {
  INVALID_TIME_MESSAGE,
  MEAL_NAME_MAX_LENGTH,
  buildMealPayload,
  toMealForm,
  validateMeal,
} from "./schoolMealRules"
import styles from "./SchoolMealForm.module.scss"

const timeFields = [
  { name: "servingStart", label: "Giờ bắt đầu chế biến" },
  { name: "servingEnd", label: "Giờ hoàn thành phân bổ" },
]

export default function SchoolMealForm({ meal, meals, times, serverErrors, clearServerErrors, busy, onClose, onSave }) {
  const [form, setForm] = useState(() => toMealForm(meal))
  // Bữa đang được thực đơn dùng: chỉ điền giờ còn trống, các trường khác khóa.
  const fillOnly = Boolean(meal?.inUse)
  const locked = name => fillOnly && (name === "name" || name === "isActive" || Boolean(meal?.[name]))
  const [submitted, setSubmitted] = useState(false)
  const [invalidTimes, setInvalidTimes] = useState({})
  const clientErrors = submitted ? { ...validateMeal(form, meals, meal, times), ...invalidTimes } : {}
  const errors = { ...clientErrors, ...serverErrors }

  const change = (name, value) => {
    if (serverErrors) clearServerErrors()
    setForm(current => ({ ...current, [name]: value }))
  }

  const submit = event => {
    event.preventDefault()
    if (busy) return

    const nextInvalidTimes = {}
    for (const { name } of timeFields) {
      if (event.currentTarget.elements.namedItem(name).validity.badInput) {
        nextInvalidTimes[name] = INVALID_TIME_MESSAGE
      }
    }
    setInvalidTimes(nextInvalidTimes)
    setSubmitted(true)
    if (Object.keys({ ...validateMeal(form, meals, meal, times), ...nextInvalidTimes }).length === 0) {
      void onSave(buildMealPayload(form, meal))
    }
  }

  return (
    <Dialog
      open
      fullWidth
      maxWidth="sm"
      onClose={onClose}
      aria-labelledby="school-meal-form-title"
      slotProps={{ paper: { component: "form", onSubmit: submit, noValidate: true } }}
    >
      <DialogTitle id="school-meal-form-title">{meal ? "Sửa bữa ăn" : "Thêm bữa"}</DialogTitle>
      <DialogContent dividers className={styles.fields}>
        {errors.timeline?.length > 0 && (
          <Alert severity="error">
            <ul className={styles.timelineErrors}>
              {errors.timeline.map((message, index) => <li key={index}>{message}</li>)}
            </ul>
            {errors.timeline.length >= 2 && (
              <>
                Có thể sửa giờ nhận hàng ở trang{" "}
                <Link component={RouterLink} to={ROUTER.SCHOOL_MEAL_TIMES}>Lịch nhắc việc</Link>.
              </>
            )}
          </Alert>
        )}
        <TextField
          label="Tên bữa ăn"
          value={form.name}
          onChange={event => change("name", event.target.value)}
          error={Boolean(errors.name)}
          helperText={errors.name}
          disabled={busy || locked("name")}
          required
          autoFocus
          fullWidth
          slotProps={{ htmlInput: { maxLength: MEAL_NAME_MAX_LENGTH } }}
        />
        <div className={styles.times}>
          {timeFields.map(({ name, label }) => (
            <TextField
              key={name}
              name={name}
              type="time"
              label={label}
              value={form[name]}
              onChange={event => {
                const { value, validity } = event.target
                const badInput = validity.badInput
                change(name, value)
                setInvalidTimes(current => {
                  const next = { ...current }
                  if (badInput) next[name] = INVALID_TIME_MESSAGE
                  else delete next[name]
                  return next
                })
              }}
              error={Boolean(errors[name])}
              helperText={
                errors[name] ||
                (name === "servingEnd"
                  ? "Với trường có bữa sáng, giờ hoàn thành phân bổ của bữa cuối có thực đơn cũng là mốc mở điểm danh ngày học kế tiếp cho GVCN."
                  : undefined)
              }
              disabled={busy || locked(name)}
              fullWidth
              slotProps={{ inputLabel: { shrink: true } }}
            />
          ))}
        </div>
        {meal && (
          <FormControl className={styles.active} error={Boolean(errors.isActive)}>
            <FormControlLabel
              label={form.isActive ? "Đang hoạt động" : "Ngừng hoạt động"}
              control={
                <Switch
                  checked={form.isActive}
                  onChange={event => change("isActive", event.target.checked)}
                  disabled={busy || locked("isActive")}
                  slotProps={{ input: { "aria-describedby": "school-meal-active-help" } }}
                />
              }
            />
            {errors.isActive ? (
              <FormHelperText id="school-meal-active-help">{errors.isActive}</FormHelperText>
            ) : (
              <FormHelperText id="school-meal-active-help">
                {locked("isActive")
                  ? "Bữa đang có trong thực đơn từ tuần này trở đi nên chưa dừng được. Dừng sau khi các thực đơn đó đã qua."
                  : form.isActive
                    ? "Tắt để dừng hẳn bữa này: từ nay bữa không còn trong lập thực đơn, chốt suất và đặt hàng. Dữ liệu cũ vẫn giữ nguyên."
                    : "Bữa đang ngừng hoạt động. Bật lại để dùng trong các thực đơn mới."}
              </FormHelperText>
            )}
          </FormControl>
        )}
      </DialogContent>
      <DialogActions>
        <Button color="inherit" onClick={onClose} disabled={busy}>Hủy</Button>
        <Button type="submit" variant="contained" disabled={busy}>
          {busy ? "Đang lưu…" : "Lưu"}
        </Button>
      </DialogActions>
    </Dialog>
  )
}
