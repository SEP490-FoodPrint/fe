import React, { useEffect, useRef, useState } from "react"
import PropTypes from "prop-types"
import { Alert, Button, Skeleton } from "@mui/material"
import { ArrowRight, ChevronDown, ChevronUp, Lock } from "lucide-react"
import AuditLogService from "src/services/AuditLogService"
import styles from "./AuditLogRow.module.scss"

export function formatDateTime(value) {
  if (!value) return ""
  return new Date(value).toLocaleString("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  })
}

const ACTION_TONES = {
  APPROVE: "ok",
  REJECT: "bad",
  DELETE: "bad",
  PERMISSION_CHANGE: "warn",
  STATUS_CHANGE: "warn",
  CONFIGURATION_CHANGE: "warn",
}

/** Giá trị trống nghĩa là chưa có (tạo mới) hoặc đã bỏ (xoá). */
const shown = value => (value === null || value === undefined || value === "" ? "(trống)" : value)

function ChangeList({ changes }) {
  if (!changes.length) return <p className={styles.muted}>Thao tác này không đổi trường dữ liệu nào.</p>
  return (
    <table className={styles.table}>
      <thead>
        <tr>
          <th>Nội dung</th>
          <th>Thay đổi</th>
        </tr>
      </thead>
      <tbody>
        {changes.map(change => (
          <tr key={change.field}>
            <td>{change.label}</td>
            <td>
              {change.masked ? (
                <span className={styles.masked}>
                  <Lock size={13} aria-hidden /> Đã thay đổi, không lưu nội dung vì là dữ liệu nhạy cảm
                </span>
              ) : (
                <>
                  <span className={styles.from}>{shown(change.before)}</span>
                  <ArrowRight size={14} className={styles.arrow} aria-label="thành" />
                  <span className={styles.to}>{shown(change.after)}</span>
                </>
              )}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

ChangeList.propTypes = {
  changes: PropTypes.arrayOf(
    PropTypes.shape({
      field: PropTypes.string.isRequired,
      label: PropTypes.string,
      before: PropTypes.string,
      after: PropTypes.string,
      masked: PropTypes.bool,
    }),
  ).isRequired,
}

/** Một dòng nhật ký; mở ra thì tải chi tiết trước/sau. Không có thao tác sửa hay xoá. */
function AuditLogRow({ entry }) {
  const [open, setOpen] = useState(false)
  const [detail, setDetail] = useState({ loading: false, data: null, error: "" })
  const request = useRef(null)

  const load = async () => {
    request.current?.abort()
    const controller = new AbortController()
    request.current = controller
    setDetail({ loading: true, data: null, error: "" })
    try {
      setDetail({ loading: false, data: await AuditLogService.get(entry.id, { signal: controller.signal }), error: "" })
    } catch (error) {
      if (!controller.signal.aborted)
        setDetail({ loading: false, data: null, error: error.message || "Không tải được chi tiết." })
    }
  }

  useEffect(() => () => request.current?.abort(), [])

  const toggle = () => {
    const next = !open
    setOpen(next)
    if (next && !detail.data && !detail.loading) load()
  }

  const tone = ACTION_TONES[entry.action] || "neutral"
  return (
    <article className={`${styles.box} ${open ? styles.boxOpen : ""}`}>
      <div
        className={styles.head}
        role="button"
        tabIndex={0}
        aria-expanded={open}
        onClick={toggle}
        onKeyDown={event => {
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault()
            toggle()
          }
        }}
      >
        <div className={styles.when}>{formatDateTime(entry.occurredAt)}</div>
        <div className={styles.who}>
          <div className={styles.name}>{entry.actor?.fullName || "Hệ thống"}</div>
          {entry.actorRoleLabel && <div className={styles.meta}>{entry.actorRoleLabel}</div>}
        </div>
        <div className={styles.what}>
          <div className={styles.tags}>
            <span className={`${styles.action} ${styles[`tone_${tone}`]}`}>{entry.actionLabel}</span>
            <span className={styles.entity}>{entry.entityTypeLabel}</span>
          </div>
          <div className={styles.summary}>{entry.summary}</div>
          {entry.entityCode && <div className={styles.meta}>Mã: {entry.entityCode}</div>}
        </div>
        <div className={styles.count}>
          {entry.changeCount > 0 && `${entry.changeCount} thay đổi`}
          {open ? <ChevronUp size={18} aria-hidden /> : <ChevronDown size={18} aria-hidden />}
        </div>
      </div>

      {open && (
        <div className={styles.body}>
          {detail.loading && <Skeleton variant="rounded" height={64} />}
          {detail.error && (
            <Alert
              severity="error"
              action={
                <Button color="inherit" size="small" onClick={load}>
                  Thử lại
                </Button>
              }
            >
              {detail.error}
            </Alert>
          )}
          {detail.data && (
            <>
              <ChangeList changes={detail.data.changes} />
              {detail.data.reason && (
                <p className={styles.reason}>
                  <span className={styles.label}>Lý do</span>
                  {detail.data.reason}
                </p>
              )}
              {detail.data.related.length > 0 && (
                <div className={styles.related}>
                  <span className={styles.label}>Cùng hồ sơ</span>
                  <ul>
                    {detail.data.related.map(item => (
                      <li key={item.id}>
                        {formatDateTime(item.occurredAt)} · {item.actor?.fullName || "Hệ thống"} · {item.summary}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </>
          )}
        </div>
      )}
    </article>
  )
}

AuditLogRow.propTypes = {
  entry: PropTypes.shape({
    id: PropTypes.string.isRequired,
    occurredAt: PropTypes.string.isRequired,
    actor: PropTypes.shape({ fullName: PropTypes.string }),
    actorRoleLabel: PropTypes.string,
    action: PropTypes.string.isRequired,
    actionLabel: PropTypes.string,
    entityTypeLabel: PropTypes.string,
    entityCode: PropTypes.string,
    summary: PropTypes.string,
    changeCount: PropTypes.number,
  }).isRequired,
}

export default AuditLogRow
