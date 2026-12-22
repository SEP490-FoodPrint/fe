import React, { useState } from "react"
import PropTypes from "prop-types"
import { Button, Chip, IconButton, Tooltip } from "@mui/material"
import { Check, ChevronDown, ChevronUp, Undo2, X } from "lucide-react"
import ChangeTable from "./ChangeTable"
import ProofHistory from "./ProofHistory"
import { PROOF_STATUS_LABELS, STATUS_LABELS, formatDateTime, summarizeChange } from "../correctionFormat"
import styles from "./CorrectionRow.module.scss"

const STATUS_COLORS = { PENDING: "warning", APPROVED: "success", REJECTED: "error", WITHDRAWN: "default" }

/** Một yêu cầu là một hộp riêng: phần đầu gọn (bản ghi, thay đổi, người gửi, trạng thái), bấm để mở chi tiết ngay trong hộp. */
function CorrectionRow({ correction, busy, onApprove, onReject, onWithdraw }) {
  const [open, setOpen] = useState(false)
  const canApprove = correction.allowedActions.includes("APPROVE")
  const canReject = correction.allowedActions.includes("REJECT")
  const canWithdraw = Boolean(onWithdraw) && correction.allowedActions.includes("WITHDRAW")
  const first = correction.changes[0]
  const more = correction.changes.length - 1
  const decided = correction.status !== "PENDING" && correction.decidedAt
  // Còn chờ nhưng bước sau đã chạy (lô đã nấu, mẫu đã huỷ...): duyệt sẽ bị chặn, chỉ còn từ chối hoặc rút.
  const blockedReason = correction.status === "PENDING" ? correction.approvalBlockedReason : null

  return (
    <article className={`${styles.box} ${open ? styles.boxOpen : ""}`}>
      <div className={styles.head} onClick={() => setOpen(value => !value)}>
        <div className={styles.record}>
          <span className={styles.kind}>{correction.kindLabel}</span>
          <div className={styles.recordName}>{correction.recordLabel}</div>
          {correction.sealedAt && <div className={styles.meta}>Niêm phong {formatDateTime(correction.sealedAt)}</div>}
        </div>
        <div className={styles.summary}>
          <div className={styles.label}>Thay đổi</div>
          {first ? summarizeChange(first) : ""}
          {more > 0 && <span className={styles.more}>+{more} thay đổi</span>}
        </div>
        <div className={styles.sender}>
          <div className={styles.label}>Người gửi</div>
          <div className={styles.who}>{correction.requestedBy.fullName}</div>
          <div className={styles.meta}>{formatDateTime(correction.requestedAt)}</div>
        </div>
        <div className={styles.status}>
          {blockedReason ? (
            <Tooltip title={blockedReason}>
              <Chip size="small" color="warning" variant="outlined" label="Không còn duyệt được" />
            </Tooltip>
          ) : (
            <Chip size="small" color={STATUS_COLORS[correction.status]} label={STATUS_LABELS[correction.status]} />
          )}
          {decided && <div className={styles.meta}>{correction.decidedBy?.fullName}</div>}
        </div>
        <div className={styles.actions} onClick={event => event.stopPropagation()}>
          {canWithdraw && (
            <Button
              size="small"
              color="inherit"
              variant="outlined"
              startIcon={<Undo2 size={14} />}
              disabled={busy}
              onClick={() => onWithdraw(correction)}
            >
              Rút
            </Button>
          )}
          {canReject && (
            <Tooltip title="Từ chối">
              <span>
                <IconButton
                  size="small"
                  color="error"
                  aria-label="Từ chối yêu cầu"
                  disabled={busy}
                  onClick={() => onReject(correction)}
                >
                  <X size={18} />
                </IconButton>
              </span>
            </Tooltip>
          )}
          {canApprove && (
            <Tooltip title="Duyệt">
              <span>
                <IconButton
                  size="small"
                  color="primary"
                  aria-label="Duyệt yêu cầu"
                  disabled={busy}
                  onClick={() => onApprove(correction)}
                >
                  <Check size={18} />
                </IconButton>
              </span>
            </Tooltip>
          )}
          <span className={styles.chevron} aria-hidden>
            {open ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
          </span>
        </div>
      </div>
      {open && (
        <div className={styles.detail}>
          <p className={styles.reason}>“{correction.reason}”</p>
          {blockedReason && <p className={styles.blocked}>Không còn duyệt được: {blockedReason}</p>}
          <ChangeTable changes={correction.changes} />
          {decided && (
            <p className={styles.decision}>
              {correction.status === "WITHDRAWN"
                ? `Người gửi đã rút lúc ${formatDateTime(correction.decidedAt)}`
                : `${STATUS_LABELS[correction.status]} bởi ${correction.decidedBy?.fullName || ""} lúc ${formatDateTime(correction.decidedAt)}`}
              {correction.decisionNote && <span className={styles.note}>“{correction.decisionNote}”</span>}
              {correction.newProof && (
                <span className={styles.proof}>
                  Bằng chứng v{correction.newProof.version}:{" "}
                  {PROOF_STATUS_LABELS[correction.newProof.transactionStatus]}
                </span>
              )}
            </p>
          )}
          <div className={styles.history}>
            <div className={styles.historyTitle}>Lịch sử điều chỉnh</div>
            <ProofHistory kind={correction.kind} recordId={correction.recordId} />
          </div>
        </div>
      )}
    </article>
  )
}

CorrectionRow.propTypes = {
  correction: PropTypes.shape({
    id: PropTypes.string.isRequired,
    kind: PropTypes.oneOf([
      "DELIVERY_DECLARATION",
      "DELIVERY_INSPECTION",
      "RETAINED_SAMPLE",
      "MEAL_DISTRIBUTION",
      "COOKING_BATCH",
    ]).isRequired,
    kindLabel: PropTypes.string,
    recordId: PropTypes.string.isRequired,
    recordLabel: PropTypes.string,
    sealedAt: PropTypes.string,
    status: PropTypes.string.isRequired,
    reason: PropTypes.string,
    changes: PropTypes.array.isRequired,
    requestedBy: PropTypes.shape({ fullName: PropTypes.string }).isRequired,
    requestedAt: PropTypes.string,
    decidedBy: PropTypes.shape({ fullName: PropTypes.string }),
    decidedAt: PropTypes.string,
    decisionNote: PropTypes.string,
    newProof: PropTypes.shape({ version: PropTypes.number, transactionStatus: PropTypes.string }),
    allowedActions: PropTypes.arrayOf(PropTypes.string).isRequired,
    approvalBlockedReason: PropTypes.string,
  }).isRequired,
  busy: PropTypes.bool,
  onApprove: PropTypes.func.isRequired,
  onReject: PropTypes.func.isRequired,
  onWithdraw: PropTypes.func,
}

export default CorrectionRow
