import React from "react"
import PropTypes from "prop-types"
import { Button, Dialog, DialogActions, DialogContent, DialogTitle } from "@mui/material"
import useMenuReviewLog from "./useMenuReviewLog"
import { decisionLabel, formatReviewTime } from "./reviewLog"
import styles from "./MenuReviewLog.module.scss"

/** Cửa sổ nhận xét của Ban Giám hiệu: đủ mọi lần duyệt và yêu cầu chỉnh sửa của một thực đơn tuần, mới nhất trước. */
function MenuReviewLogDialog({ open, menuId, version, title, onClose }) {
  const { items, loading, error, retry } = useMenuReviewLog(open ? menuId : null, version)
  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="sm">
      <DialogTitle>
        Nhận xét của Ban Giám hiệu
        {title && <span style={{ display: "block", fontSize: 13, fontWeight: 500, color: "#64748b" }}>{title}</span>}
      </DialogTitle>
      <DialogContent dividers>
        {loading && !items.length ? (
          <p className={styles.status} role="status">
            Đang tải nhận xét…
          </p>
        ) : error ? (
          <p className={styles.status} role="alert">
            {error}{" "}
            <button type="button" className={styles.link} onClick={retry}>
              Thử lại
            </button>
          </p>
        ) : !items.length ? (
          <p className={styles.empty}>Ban Giám hiệu chưa có nhận xét nào cho thực đơn này.</p>
        ) : (
          <ol className={styles.list}>
            {items.map((item, index) => {
              const tone = item.decision === "APPROVED" ? styles.ok : styles.warn
              return (
                <li key={item.id} className={`${styles.item} ${index === 0 ? tone : ""}`}>
                  <div className={styles.meta}>
                    <span className={`${styles.badge} ${tone}`}>{decisionLabel(item.decision)}</span>
                    {item.menuDayId && <span className={styles.tag}>Theo ngày</span>}
                    {index === 0 && <span className={styles.tag}>Mới nhất</span>}
                    <span className={styles.by}>
                      {[item.reviewer?.fullName, formatReviewTime(item.reviewedAt)].filter(Boolean).join(" · ")}
                    </span>
                  </div>
                  {item.feedback && <p className={styles.text}>{item.feedback}</p>}
                </li>
              )
            })}
          </ol>
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Đóng</Button>
      </DialogActions>
    </Dialog>
  )
}

MenuReviewLogDialog.propTypes = {
  open: PropTypes.bool.isRequired,
  menuId: PropTypes.string,
  version: PropTypes.string,
  title: PropTypes.string,
  onClose: PropTypes.func.isRequired,
}

export default MenuReviewLogDialog
