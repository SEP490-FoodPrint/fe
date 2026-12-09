import React from "react"
import PropTypes from "prop-types"

const FIELDS = [
  { key: "driverName", label: "Tài xế", type: "text", maxLength: 100, placeholder: "VD: Nguyễn Văn An" },
  { key: "driverPhone", label: "SĐT tài xế", type: "tel", maxLength: 20, placeholder: "VD: 0912345678" },
]

/**
 * Hai ô tài xế, SĐT tài xế (không bắt buộc) đặt cạnh ô biển số ở bước vận chuyển của NCC
 * (BE specs/foodprint-updates mục 2). Dùng lớp CSS của form chứa nó.
 */
function DriverFields({ idPrefix, values, errors = {}, disabled = false, onChange, classes }) {
  return FIELDS.map(field => {
    const id = `${idPrefix}-${field.key}`
    return (
      <div key={field.key} className={classes.group}>
        <label className={classes.label} htmlFor={id}>
          {field.label} (không bắt buộc)
        </label>
        <input
          id={id}
          type={field.type}
          maxLength={field.maxLength}
          className={`${classes.input} ${errors[field.key] && classes.inputError ? classes.inputError : ""}`}
          placeholder={field.placeholder}
          value={values[field.key]}
          disabled={disabled}
          aria-invalid={Boolean(errors[field.key])}
          onChange={event => onChange(field.key, event.target.value)}
        />
        {errors[field.key] && (
          <p className={classes.error} role="alert">
            {errors[field.key]}
          </p>
        )}
      </div>
    )
  })
}

DriverFields.propTypes = {
  idPrefix: PropTypes.string.isRequired,
  values: PropTypes.shape({ driverName: PropTypes.string, driverPhone: PropTypes.string }).isRequired,
  errors: PropTypes.object,
  disabled: PropTypes.bool,
  onChange: PropTypes.func.isRequired,
  classes: PropTypes.shape({
    group: PropTypes.string,
    label: PropTypes.string,
    input: PropTypes.string,
    inputError: PropTypes.string,
    error: PropTypes.string,
  }).isRequired,
}

export default DriverFields
