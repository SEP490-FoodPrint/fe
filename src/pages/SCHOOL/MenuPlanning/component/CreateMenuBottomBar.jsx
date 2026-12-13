import React from "react"
import styles from "./CreateMenuBottomBar.module.scss"

export default function CreateMenuBottomBar({
  onCancel,
  onSaveDraft,
  onSubmitApproval,
  onDeleteDraft,
  isSubmitting = false,
  isSending = false,
  isSubmitted = false,
  isLoading = false,
  readOnly = false,
  onView,
  draftText = "Lưu bản nháp",
  submitText = "Gửi BGH phê duyệt",
  submitDisabled = false,
  submitTitle = "",
}) {
  return (
    <div className={styles.bottomBarContainer}>
      <div className={styles.barInner}>
        {/* Bên trái: Nút hủy & xóa bản nháp */}
        <div className={styles.leftGroup}>
          <button
            type="button"
            className={styles.cancelBtn}
            onClick={onCancel}
          >
            Hủy bỏ
          </button>
          {!readOnly && onDeleteDraft ? (
            <button
              type="button"
              className={styles.deleteDraftBtn}
              onClick={onDeleteDraft}
              disabled={isSubmitting || isLoading}
              title="Xóa bản nháp thực đơn tuần này"
            >
              <span className={`material-symbols-outlined ${styles.btnIcon}`}>delete_outline</span>
              <span>Xóa bản nháp</span>
            </button>
          ) : null}
        </div>

        {/* Bên phải: Nút hành động */}
        <div className={styles.rightGroup}>
          {readOnly ? (onView ? (
            <button type="button" className={styles.submitBtn} onClick={onView} disabled={isLoading || !onView}>
              <span className={`material-symbols-outlined ${styles.btnIcon}`}>visibility</span>
              <span>Xem thực đơn</span>
            </button>
          ) : null) : <>
          <button
            type="button"
            className={styles.draftBtn}
            onClick={onSaveDraft}
            disabled={isSubmitting || isLoading}
          >
            <span className={`material-symbols-outlined ${styles.btnIcon}`}>save</span>
            <span>{draftText}</span>
          </button>

          <button
            type="button"
            className={styles.submitBtn}
            onClick={onSubmitApproval}
            disabled={isSubmitting || isSubmitted || isLoading || submitDisabled}
            title={submitTitle || undefined}
            aria-busy={isSending || undefined}
            data-state={isSubmitted ? "submitted" : isSending ? "sending" : undefined}
          >
            {isSending ? (
              <span className={styles.spinner} aria-hidden="true" />
            ) : (
              <span className={`material-symbols-outlined ${styles.btnIcon}`}>
                {isSubmitted ? "check_circle" : "send"}
              </span>
            )}
            <span>{isSubmitted ? "Đã gửi BGH duyệt" : isSending ? "Đang gửi…" : submitText}</span>
          </button>
          </>}
        </div>
      </div>
    </div>
  )
}

