import React, { useEffect } from "react"
import { Lock, Unlock, X } from "lucide-react"
import styles from "./ConfirmDialog.module.scss"

/**
 * ConfirmDialog - Modal xác nhận Khóa / Mở khóa tài khoản
 */
function ConfirmDialog({
  isOpen,
  onClose,
  onConfirm,
  type = "LOCK",
  account,
}) {
  useEffect(() => {
    if (!isOpen) return undefined
    const handleKeyDown = (e) => {
      if (e.key === "Escape") onClose()
    }
    window.addEventListener("keydown", handleKeyDown)
    return () => window.removeEventListener("keydown", handleKeyDown)
  }, [isOpen, onClose])

  if (!isOpen || !account) return null

  const isUnlock = type === "UNLOCK"
  const config = isUnlock
    ? {
        icon: <Unlock size={20} />,
        iconClass: styles.iconSuccess,
        title: "Mở khóa tài khoản",
        message: (
          <>
            Mở khóa tài khoản cho <strong>{account.fullName}</strong>
            {account.email ? ` (${account.email})` : ""}? Người dùng sẽ có thể đăng nhập lại vào hệ thống.
          </>
        ),
        confirmText: "Mở khóa",
        btnClass: styles.btnSuccess,
      }
    : {
        icon: <Lock size={20} />,
        iconClass: styles.iconWarning,
        title: "Tạm khóa tài khoản",
        message: (
          <>
            Tạm khóa tài khoản của <strong>{account.fullName}</strong>
            {account.email ? ` (${account.email})` : ""}? Tài khoản sẽ không thể đăng nhập cho đến khi được mở lại.
          </>
        ),
        confirmText: "Khóa tài khoản",
        btnClass: styles.btnWarning,
      }

  return (
    <div
      className={styles.dialogOverlay}
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="account-confirm-title"
    >
      <div className={styles.dialogCard} onClick={(e) => e.stopPropagation()}>
        <div className={styles.dialogHeader}>
          <div className={`${styles.iconWrap} ${config.iconClass}`} aria-hidden="true">
            {config.icon}
          </div>
          <div className={styles.titleWrap}>
            <h3 id="account-confirm-title" className={styles.dialogTitle}>
              {config.title}
            </h3>
            <p className={styles.dialogMessage}>{config.message}</p>
          </div>
          <button
            type="button"
            className={styles.closeBtn}
            onClick={onClose}
            aria-label="Đóng hộp thoại"
          >
            <X size={18} />
          </button>
        </div>

        <div className={styles.dialogFooter}>
          <button type="button" className={styles.cancelBtn} onClick={onClose}>
            Hủy
          </button>
          <button
            type="button"
            className={`${styles.confirmBtn} ${config.btnClass}`}
            onClick={() => {
              onConfirm(account, type)
              onClose()
            }}
          >
            {config.confirmText}
          </button>
        </div>
      </div>
    </div>
  )
}

export default ConfirmDialog
