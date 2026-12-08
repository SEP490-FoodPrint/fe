import React, { useState } from "react"
import PropTypes from "prop-types"
import { Button, Chip } from "@mui/material"
import { ChevronDown, ChevronUp } from "lucide-react"
import ChangeTable from "./ChangeTable"
import ProofHistory from "./ProofHistory"
import { PROOF_STATUS_LABELS, STATUS_LABELS, formatDateTime } from "../correctionFormat"
import styles from "./CorrectionCard.module.scss"

const STATUS_COLORS = { PENDING: "warning", APPROVED: "success", REJECTED: "error", WITHDRAWN: "default" }

function CorrectionCard({ correction, busy, onApprove, onReject }) {
  const [showHistory, setShowHistory] = useState(false)
  const canApprove = correction.allowedActions.includes("APPROVE")
  const canReject = correction.allowedActions.includes("REJECT")
  const pending = correction.status === "PENDING"

  return (
    <article className={styles.card}>
      <header className={styles.header}>
        <div className={styles.heading}>
          <span className={styles.kind}>{correction.kindLabel}</span>
          <h3 className={styles.record}>{correction.recordLabel}</h3>
          {correction.sealedAt && <span className={styles.meta}>Niêm phong {formatDateTime(correction.sealedAt)}</span>}
        </div>
        <Chip size="small" color={STATUS_COLORS[correction.status]} label={STATUS_LABELS[correction.status]} />
      </header>

      <p className={styles.reason}>
        <span className={styles.who}>{correction.requestedBy.fullName}</span>
        <span className={styles.meta}> · {formatDateTime(correction.requestedAt)}</span>
        <br />“{correction.reason}”
      </p>

      <ChangeTable changes={correction.changes} />

      {!pending && correction.decidedAt && (
        <p className={styles.decision}>
          {correction.status === "WITHDRAWN"
            ? `Người gửi đã rút lúc ${formatDateTime(correction.decidedAt)}`
            : `${STATUS_LABELS[correction.status]} bởi ${correction.decidedBy?.fullName || ""} lúc ${formatDateTime(correction.decidedAt)}`}
          {correction.decisionNote && <span className={styles.note}>“{correction.decisionNote}”</span>}
          {correction.newProof && (
            <span className={styles.proof}>
              Bằng chứng v{correction.newProof.version}: {PROOF_STATUS_LABELS[correction.newProof.transactionStatus]}
            </span>
          )}
        </p>
      )}

      <footer className={styles.footer}>
        <Button
          size="small"
          variant="text"
          onClick={() => setShowHistory(value => !value)}
          endIcon={showHistory ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
        >
          Các phiên bản bằng chứng
        </Button>
        {(canApprove || canReject) && (
          <div className={styles.actions}>
            {canReject && (
              <Button size="small" variant="outlined" color="error" disabled={busy} onClick={() => onReject(correction)}>
                Từ chối
              </Button>
            )}
            {canApprove && (
              <Button size="small" variant="contained" disabled={busy} onClick={() => onApprove(correction)}>
                Duyệt
              </Button>
            )}
          </div>
        )}
      </footer>

      {showHistory && (
        <div className={styles.history}>
          <ProofHistory kind={correction.kind} recordId={correction.recordId} />
        </div>
      )}
    </article>
  )
}

CorrectionCard.propTypes = {
  correction: PropTypes.shape({
    id: PropTypes.string.isRequired,
    kind: PropTypes.oneOf(["DELIVERY_INSPECTION", "COOKING_BATCH"]).isRequired,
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
  }).isRequired,
  busy: PropTypes.bool,
  onApprove: PropTypes.func.isRequired,
  onReject: PropTypes.func.isRequired,
}

export default CorrectionCard
