import React, { useEffect, useState } from "react"
import PropTypes from "prop-types"
import { Alert, Skeleton } from "@mui/material"
import RecordCorrectionService from "src/services/RecordCorrectionService"
import { versionLabel } from "src/services/BlockchainProofService/verification"
import { PROOF_STATUS_LABELS, formatDateTime } from "../correctionFormat"
import styles from "./ProofHistory.module.scss"

/** Mọi phiên bản bằng chứng của bản ghi, mới nhất trước: phiên bản cũ không bị ghi đè. */
function ProofHistory({ kind, recordId }) {
  const [state, setState] = useState({ loading: true, proofs: [], error: "" })

  useEffect(() => {
    const controller = new AbortController()
    RecordCorrectionService.history(kind, recordId, { signal: controller.signal })
      .then(data => setState({ loading: false, proofs: data?.proofs || [], error: "" }))
      .catch(error => {
        if (!controller.signal.aborted) setState({ loading: false, proofs: [], error: error.message })
      })
    return () => controller.abort()
  }, [kind, recordId])

  if (state.loading) return <Skeleton variant="rounded" height={64} />
  if (state.error) return <Alert severity="error">{state.error}</Alert>
  if (!state.proofs.length) return <p className={styles.empty}>Bản ghi này chưa có bằng chứng blockchain.</p>

  return (
    <ol className={styles.list}>
      {state.proofs.map(proof => (
        <li key={proof.id} className={styles.item}>
          <span className={styles.version}>{versionLabel(proof.version) || "—"}</span>
          <div className={styles.body}>
            <span className={styles.reason}>{proof.version === 1 ? "Niêm phong lần đầu" : proof.changeReason || "Điều chỉnh"}</span>
            <span className={styles.meta}>
              {formatDateTime(proof.createdAt)} · {PROOF_STATUS_LABELS[proof.transactionStatus] || proof.transactionStatus}
            </span>
            {proof.transactionHash && <code className={styles.hash}>{proof.transactionHash}</code>}
          </div>
        </li>
      ))}
    </ol>
  )
}

ProofHistory.propTypes = {
  kind: PropTypes.oneOf([
    "DELIVERY_DECLARATION",
    "DELIVERY_INSPECTION",
    "RETAINED_SAMPLE",
    "MEAL_DISTRIBUTION",
  ]).isRequired,
  recordId: PropTypes.string.isRequired,
}

export default ProofHistory
