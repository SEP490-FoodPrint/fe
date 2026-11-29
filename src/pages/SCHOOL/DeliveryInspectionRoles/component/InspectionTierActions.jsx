import React from "react"
import PropTypes from "prop-types"
import { Button } from "@mui/material"
import styles from "./InspectionTierActions.module.scss"

function InspectionTierActions({
  onReset,
  onSave,
  isDirty,
  saving,
  validationError,
}) {
  return (
    <div className={styles.footer}>
      {validationError && (
        <p className={styles.error} role="status">{validationError}</p>
      )}
      <div className={styles.actions}>
        <Button color="inherit" onClick={onReset} disabled={saving}>
          Khôi phục mặc định
        </Button>
        <Button
          variant="contained"
          onClick={onSave}
          disabled={!isDirty || Boolean(validationError)}
          loading={saving}
        >
          Lưu cấu hình
        </Button>
      </div>
    </div>
  )
}

InspectionTierActions.propTypes = {
  onReset: PropTypes.func.isRequired,
  onSave: PropTypes.func.isRequired,
  isDirty: PropTypes.bool.isRequired,
  saving: PropTypes.bool.isRequired,
  validationError: PropTypes.string.isRequired,
}

export default InspectionTierActions
