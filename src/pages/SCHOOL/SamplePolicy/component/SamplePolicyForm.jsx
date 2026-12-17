import React from "react"
import { Button, InputAdornment, Paper, TextField } from "@mui/material"
import { AlertTriangle, RotateCcw } from "lucide-react"
import { NO_DATA_TEXT } from "src/constants/ui"
import {
  COUNT_UNIT_RECOMMENDED,
  SAMPLE_FIELDS,
  belowMinimum,
  formChanged,
  formValid,
  isValidAmount,
} from "./samplePolicyConfig"
import styles from "./SamplePolicyForm.module.scss"

const INVALID_TEXT = "Nhập số lớn hơn 0, tối đa 3 chữ số thập phân"

function SamplePolicyForm({ form, saved, saving, onChange, onCountUnitChange, onReset, onSubmit }) {
  const changed = formChanged(form, saved)
  const valid = formValid(form, saved)
  const countUnits = saved.countUnits ?? []
  // Đơn vị đếm thấp hơn mức khuyến nghị: gom cảnh báo xuống cuối form, cạnh nút lưu.
  const lowCountUnits = countUnits.filter(unit =>
    belowMinimum(form.countUnits?.[unit.unitId], COUNT_UNIT_RECOMMENDED),
  )
  // Trường chưa lưu lần nào vẫn được lưu nguyên giá trị mặc định.
  const canSave = !saving && valid && (changed || saved.isDefault)

  const submit = event => {
    event.preventDefault()
    if (canSave) onSubmit()
  }

  return (
    <Paper component="form" variant="outlined" className={styles.card} onSubmit={submit} noValidate>
      <div className={styles.fields}>
        {SAMPLE_FIELDS.map(({ name, label, unit, minimum }) => {
          const invalid = !isValidAmount(form[name])
          const low = belowMinimum(form[name], minimum)
          return (
            <div key={name} className={styles.field}>
              <TextField
                fullWidth
                className={low ? styles.inputWarning : undefined}
                label={label}
                value={form[name]}
                placeholder={NO_DATA_TEXT}
                disabled={saving}
                error={invalid}
                helperText={invalid ? INVALID_TEXT : undefined}
                onChange={event => onChange(name, event.target.value)}
                slotProps={{
                  htmlInput: { inputMode: "decimal", autoComplete: "off" },
                  input: { endAdornment: <InputAdornment position="end">{unit}</InputAdornment> },
                }}
              />
              {low && (
                <p className={styles.warning} role="status">
                  <AlertTriangle size={16} aria-hidden="true" />
                  <span>{`Thấp hơn mức tối thiểu ${minimum} ${unit} theo QĐ 1246/QĐ-BYT. Bạn vẫn có thể lưu.`}</span>
                </p>
              )}
            </div>
          )
        })}
      </div>

      {/* TASK-35: mức mẫu riêng cho từng đơn vị đếm; đơn vị chưa cấu hình mặc định 1 */}
      <section className={styles.countSection} aria-labelledby="sample-count-units-title">
        <div className={styles.countHeader}>
          <h2 id="sample-count-units-title" className={styles.countTitle}>Mẫu theo đơn vị đếm</h2>
          <p className={styles.countHint}>
            Lượng mẫu cho món có mốc chuẩn là quả, hộp, cái… Mức khuyến nghị {COUNT_UNIT_RECOMMENDED} đơn vị.
          </p>
        </div>
        {countUnits.length ? (
          <div className={styles.countGrid}>
            {countUnits.map(unit => {
              const value = form.countUnits?.[unit.unitId] ?? ""
              const invalid = !isValidAmount(value)
              const low = belowMinimum(value, COUNT_UNIT_RECOMMENDED)
              return (
                <TextField
                  key={unit.unitId}
                  fullWidth
                  className={low ? styles.inputWarning : undefined}
                  size="small"
                  label={unit.name}
                  value={value}
                  placeholder={NO_DATA_TEXT}
                  disabled={saving}
                  error={invalid}
                  helperText={invalid ? INVALID_TEXT : undefined}
                  onChange={event => onCountUnitChange(unit.unitId, event.target.value)}
                  slotProps={{
                    htmlInput: { inputMode: "decimal", autoComplete: "off" },
                    input: { endAdornment: <InputAdornment position="end">{unit.symbol}</InputAdornment> },
                  }}
                />
              )
            })}
          </div>
        ) : (
          <p className={styles.countHint}>Danh mục chưa có đơn vị đếm đang sử dụng.</p>
        )}
      </section>

      <p className={styles.regulation}>
        Theo Quyết định 1246/QĐ-BYT, mẫu thức ăn đặc lưu tối thiểu 100 g, mẫu thức ăn lỏng lưu tối thiểu 150 ml,
        và lưu ít nhất 24 giờ.
      </p>

      {lowCountUnits.length > 0 && (
        <div className={styles.countWarnings} role="status">
          {lowCountUnits.map(unit => (
            <p key={unit.unitId} className={styles.warning}>
              <AlertTriangle size={16} aria-hidden="true" />
              <span>{`Thấp hơn mức khuyến nghị ${COUNT_UNIT_RECOMMENDED} ${unit.symbol}. Bạn vẫn có thể lưu.`}</span>
            </p>
          ))}
        </div>
      )}

      <div className={styles.actions}>
        {changed && (
          <Button
            variant="outlined"
            color="inherit"
            disabled={saving}
            startIcon={<RotateCcw size={16} />}
            onClick={onReset}
          >
            Hủy thay đổi
          </Button>
        )}
        <Button type="submit" variant="contained" disabled={!canSave}>
          {saving ? "Đang lưu..." : "Lưu cấu hình"}
        </Button>
      </div>
    </Paper>
  )
}

export default SamplePolicyForm
