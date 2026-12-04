import React, { useState } from "react"
import {
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  Switch,
  TextField,
} from "@mui/material"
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

export default function SchoolMealForm({ meal, meals, busy, onClose, onSave }) {
  const [form, setForm] = useState(() => toMealForm(meal))
  const [submitted, setSubmitted] = useState(false)
  const [invalidTimes, setInvalidTimes] = useState({})
  const errors = submitted ? { ...validateMeal(form, meals, meal), ...invalidTimes } : {}

  const change = (name, value) => setForm(current => ({ ...current, [name]: value }))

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
    if (Object.keys({ ...validateMeal(form, meals, meal), ...nextInvalidTimes }).length === 0) {
      void onSave(buildMealPayload(form, meals, meal))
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
        <TextField
          label="Thứ tự"
          value={form.sortOrder}
          onChange={event => change("sortOrder", event.target.value)}
          error={Boolean(errors.sortOrder)}
          helperText={errors.sortOrder || "Để trống để xếp cuối danh sách."}
          disabled={busy}
          fullWidth
          slotProps={{ htmlInput: { inputMode: "numeric" } }}
        />
        {meal && (
          <FormControlLabel
            className={styles.active}
            label="Đang dùng"
            control={
              <Switch
                checked={form.isActive}
                onChange={event => change("isActive", event.target.checked)}
                disabled={busy || meal.isDefault}
              />
            }
          />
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
