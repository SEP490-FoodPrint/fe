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
  FormLabel,
  Link,
  Radio,
  RadioGroup,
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
  { name: "servingStart", label: "Giờ bắt đầu phát" },
  { name: "servingEnd", label: "Giờ kết thúc phát" },
  { name: "cookCutoff", label: "Hạn nấu xong" },
]

export default function SchoolMealForm({ meal, meals, times, serverErrors, clearServerErrors, busy, onClose, onSave }) {
  const [form, setForm] = useState(() => toMealForm(meal))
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
                <Link component={RouterLink} to={ROUTER.SCHOOL_MEAL_TIMES}>Khung giờ vận hành</Link>.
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
          disabled={busy}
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
              helperText={errors[name]}
              disabled={busy}
              fullWidth
              slotProps={{ inputLabel: { shrink: true } }}
            />
          ))}
        </div>
        <FormControl error={Boolean(errors.isRequired)} disabled={busy || Boolean(meal?.isDefault)}>
          <FormLabel id="school-meal-required-label">Loại bữa</FormLabel>
          <RadioGroup
            row
            aria-labelledby="school-meal-required-label"
            name="isRequired"
            value={form.isRequired ? "true" : "false"}
            onChange={event => change("isRequired", event.target.value === "true")}
          >
            <FormControlLabel value="true" control={<Radio />} label="Bắt buộc" />
            <FormControlLabel value="false" control={<Radio />} label="Tùy chọn" />
          </RadioGroup>
          {(errors.isRequired || meal?.isDefault) && (
            <FormHelperText>
              {errors.isRequired || "Bữa mặc định luôn là bữa bắt buộc."}
            </FormHelperText>
          )}
          <FormHelperText error={false} className={styles.requirementHint}>
            Bữa bắt buộc có trong thực đơn của mọi khối; bữa tùy chọn do từng thực đơn chọn.
          </FormHelperText>
        </FormControl>
        {meal && (
          <FormControl className={styles.active} error={Boolean(errors.isActive)}>
            <FormControlLabel
              label="Đang dùng"
              control={
                <Switch
                  checked={form.isActive}
                  onChange={event => change("isActive", event.target.checked)}
                  disabled={busy || meal.isDefault}
                  slotProps={{ input: { "aria-describedby": errors.isActive ? "school-meal-active-error" : undefined } }}
                />
              }
            />
            {errors.isActive && <FormHelperText id="school-meal-active-error">{errors.isActive}</FormHelperText>}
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
