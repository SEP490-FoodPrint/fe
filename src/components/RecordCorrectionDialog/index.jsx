import React, { useId } from "react"
import PropTypes from "prop-types"
import { Alert, Button, CircularProgress, Dialog } from "@mui/material"
import { Info, RotateCcw, Send, ShieldCheck, X } from "lucide-react"
import styles from "./CorrectionDialog.module.scss"

/**
 * Hộp thoại chuẩn FoodPrint dùng chung cho các form yêu cầu duyệt lại / điều chỉnh bản ghi.
 */
export function CorrectionDialog({
  open,
  onClose,
  onSubmit,
  title,
  subtitle,
  infoText,
  infoSeverity = "info",
  error = "",
  wide = false,
  submitting = false,
  submitLabel = "Gửi BGH duyệt",
  submitDisabled = false,
  footerHint = "Tạo bằng chứng phiên bản mới khi được duyệt",
  icon: Icon = RotateCcw,
  children,
}) {
  const titleId = useId()
  const paperClass = wide ? `${styles.paper} ${styles.paperWide}` : styles.paper

  return (
    <Dialog
      open={open}
      onClose={submitting ? undefined : onClose}
      fullWidth
      maxWidth={false}
      aria-labelledby={titleId}
      slotProps={{ paper: { className: paperClass } }}
    >
      <form className={styles.form} onSubmit={onSubmit} noValidate>
        <header className={styles.header}>
          <div className={styles.headerLead}>
            <span className={styles.headerIcon} aria-hidden="true">
              <Icon size={19} />
            </span>
            <div className={styles.headerText}>
              <h2 id={titleId}>{title}</h2>
              {subtitle ? <p>{subtitle}</p> : null}
            </div>
          </div>
          <button
            type="button"
            className={styles.closeBtn}
            aria-label="Đóng hộp thoại"
            onClick={onClose}
            disabled={submitting}
          >
            <X size={18} aria-hidden="true" />
          </button>
        </header>

        <div className={styles.body}>
          {infoText ? (
            <div
              className={`${styles.infoBanner} ${
                infoSeverity === "warning" ? styles.infoBannerWarn : ""
              }`}
              role="note"
            >
              <Info size={16} aria-hidden="true" />
              <span>{infoText}</span>
            </div>
          ) : null}

          {error ? (
            <Alert severity="error" role="alert" className={styles.errorAlert}>
              {error}
            </Alert>
          ) : null}

          {children}
        </div>

        <footer className={styles.footer}>
          <span className={styles.footerHint}>
            <ShieldCheck size={14} aria-hidden="true" />
            <span>{footerHint}</span>
          </span>
          <div className={styles.footerActions}>
            <Button
              type="button"
              variant="outlined"
              color="inherit"
              onClick={onClose}
              disabled={submitting}
              sx={{ borderColor: "#cfdcd5", color: "#334155" }}
            >
              Hủy
            </Button>
            <Button
              type="submit"
              variant="contained"
              disabled={submitting || submitDisabled}
              startIcon={
                submitting ? (
                  <CircularProgress size={15} color="inherit" />
                ) : (
                  <Send size={15} />
                )
              }
              sx={{
                bgcolor: "#0a8066",
                "&:hover": { bgcolor: "#086853" },
              }}
            >
              {submitting ? "Đang gửi…" : submitLabel}
            </Button>
          </div>
        </footer>
      </form>
    </Dialog>
  )
}

CorrectionDialog.propTypes = {
  open: PropTypes.bool.isRequired,
  onClose: PropTypes.func.isRequired,
  onSubmit: PropTypes.func.isRequired,
  title: PropTypes.string.isRequired,
  subtitle: PropTypes.string,
  infoText: PropTypes.string,
  infoSeverity: PropTypes.oneOf(["info", "warning"]),
  error: PropTypes.string,
  wide: PropTypes.bool,
  submitting: PropTypes.bool,
  submitLabel: PropTypes.string,
  submitDisabled: PropTypes.bool,
  footerHint: PropTypes.string,
  icon: PropTypes.elementType,
  children: PropTypes.node.isRequired,
}

export { styles as correctionDialogStyles }
