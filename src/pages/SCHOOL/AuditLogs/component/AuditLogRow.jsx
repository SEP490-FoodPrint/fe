import React, { useEffect, useRef, useState } from "react"
import PropTypes from "prop-types"
import { Alert, Button, Skeleton } from "@mui/material"
import {
  Check,
  ChevronDown,
  FilePlus2,
  KeyRound,
  Lock,
  Pencil,
  Send,
  Settings2,
  ToggleLeft,
  Trash2,
  Undo2,
  X,
} from "lucide-react"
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

export function formatTime(value) {
  if (!value) return ""
  return new Date(value).toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" })
}

// Mỗi hành động một biểu tượng và một màu, để lướt danh sách là biết loại thao tác.
const ACTIONS = {
  CREATE: { icon: FilePlus2, tone: "ok" },
  UPDATE: { icon: Pencil, tone: "info" },
  DELETE: { icon: Trash2, tone: "bad" },
  STATUS_CHANGE: { icon: ToggleLeft, tone: "warn" },
  SUBMIT: { icon: Send, tone: "info" },
  APPROVE: { icon: Check, tone: "ok" },
  REJECT: { icon: X, tone: "bad" },
  WITHDRAW: { icon: Undo2, tone: "neutral" },
  CONFIGURATION_CHANGE: { icon: Settings2, tone: "warn" },
  PERMISSION_CHANGE: { icon: KeyRound, tone: "warn" },
}

/** Giá trị trống nghĩa là chưa có (tạo mới) hoặc đã bỏ (xoá). */
const shown = value => (value === null || value === undefined || value === "" ? "—" : value)

function ChangeList({ changes }) {
  if (!changes.length) return <p className={styles.muted}>Thao tác này không đổi trường dữ liệu nào.</p>
  return (
    <table className={styles.table}>
      <thead>
        <tr>
          <th>Nội dung</th>
          <th>Trước</th>
          <th>Sau</th>
        </tr>
      </thead>
      <tbody>
        {changes.map(change => (
          <tr key={change.field}>
            <td className={styles.field}>{change.label}</td>
            {change.masked ? (
              <td colSpan={2}>
                <span className={styles.masked}>
                  <Lock size={13} aria-hidden /> Đã thay đổi, không lưu nội dung vì là dữ liệu nhạy cảm
                </span>
              </td>
            ) : (
              <>
                <td className={styles.before}>{shown(change.before)}</td>
                <td className={styles.after}>{shown(change.after)}</td>
              </>
            )}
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

  const { icon: Icon, tone } = ACTIONS[entry.action] || { icon: Pencil, tone: "neutral" }
  const toneClass = styles[`tone_${tone}`]
  return (
    <article className={`${styles.row} ${open ? styles.rowOpen : ""}`}>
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
        <span className={`${styles.icon} ${toneClass}`} aria-hidden>
          <Icon size={16} />
        </span>

        <div className={styles.main}>
          <div className={styles.summary}>{entry.summary}</div>
          <div className={styles.meta}>
            <span className={`${styles.action} ${toneClass}`}>{entry.actionLabel}</span>
            <span className={styles.dot}>{entry.entityTypeLabel}</span>
            {entry.entityCode && <span className={styles.dot}>{entry.entityCode}</span>}
            <span className={styles.dot}>
              <span className={styles.actor}>{entry.actor?.fullName || "Hệ thống"}</span>
              {entry.actorRoleLabel && entry.actorRoleLabel !== entry.actor?.fullName && ` (${entry.actorRoleLabel})`}
            </span>
          </div>
        </div>

        <div className={styles.side}>
          <time className={styles.time} dateTime={entry.occurredAt} title={formatDateTime(entry.occurredAt)}>
            {formatTime(entry.occurredAt)}
          </time>
          {entry.changeCount > 0 && <span className={styles.count}>{entry.changeCount} thay đổi</span>}
        </div>
        <ChevronDown size={18} className={`${styles.chevron} ${open ? styles.chevronOpen : ""}`} aria-hidden />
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
                <div className={styles.reason}>
                  <span className={styles.label}>Lý do</span>
                  {detail.data.reason}
                </div>
              )}
              {detail.data.related.length > 0 && (
                <div className={styles.related}>
                  <span className={styles.label}>Các bước khác của cùng hồ sơ</span>
                  <ul>
                    {detail.data.related.map(item => (
                      <li key={item.id}>
                        <span className={styles.relatedTime}>{formatDateTime(item.occurredAt)}</span>
                        <span>
                          {item.summary} · <span className={styles.actor}>{item.actor?.fullName || "Hệ thống"}</span>
                        </span>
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
