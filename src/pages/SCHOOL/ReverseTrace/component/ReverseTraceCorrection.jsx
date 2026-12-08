import React, { useEffect, useState } from "react"
import PropTypes from "prop-types"
import RecordCorrectionService from "src/services/RecordCorrectionService"
import ChangeTable from "src/pages/SCHOOL/RecordCorrections/component/ChangeTable"
import { formatDateTime } from "src/pages/SCHOOL/RecordCorrections/correctionFormat"
import styles from "./ReverseTraceCorrection.module.scss"

const KIND_OF = { deliveries: "DELIVERY_INSPECTION", "cooking-batches": "COOKING_BATCH" }

/**
 * The correction behind a proof of version 2 or later: who asked, who approved, why,
 * and what changed from what to what (be/specs/blockchain-correction-workflow).
 * Only kiểm nhận and mẻ nấu can be corrected; every other proof renders nothing.
 */
export default function ReverseTraceCorrection({ proof }) {
  const kind = KIND_OF[proof.kind]
  const wanted = kind && proof.version > 1 && proof.recordId
  const [state, setState] = useState({ loading: Boolean(wanted), correction: null, error: "" })

  useEffect(() => {
    if (!wanted) return undefined
    const controller = new AbortController()
    RecordCorrectionService.history(kind, proof.recordId, { signal: controller.signal })
      .then(data => {
        const correction = (data?.corrections || []).find(
          item => item.status === "APPROVED" && item.newProof?.version === proof.version,
        )
        setState({ loading: false, correction: correction || null, error: "" })
      })
      .catch(error => {
        if (!controller.signal.aborted) setState({ loading: false, correction: null, error: error.message })
      })
    return () => controller.abort()
  }, [wanted, kind, proof.recordId, proof.version])

  if (!wanted) return null
  if (state.loading) return <p className={styles.note}>Đang tải lịch sử điều chỉnh…</p>
  if (state.error) return <p className={styles.note}>{state.error}</p>
  if (!state.correction) return <p className={styles.note}>Phiên bản này chưa có hồ sơ duyệt điều chỉnh.</p>

  const { correction } = state
  return (
    <div className={styles.box}>
      <h3 className={styles.title}>Điều chỉnh tạo ra phiên bản {proof.version}</h3>
      <dl className={styles.facts}>
        <div>
          <dt>Người yêu cầu</dt>
          <dd>
            {correction.requestedBy.fullName} · {formatDateTime(correction.requestedAt)}
          </dd>
        </div>
        <div>
          <dt>Người duyệt</dt>
          <dd>
            {correction.decidedBy?.fullName} · {formatDateTime(correction.decidedAt)}
          </dd>
        </div>
        <div>
          <dt>Lý do</dt>
          <dd>{correction.reason}</dd>
        </div>
      </dl>
      <ChangeTable changes={correction.changes} />
    </div>
  )
}

ReverseTraceCorrection.propTypes = {
  proof: PropTypes.shape({
    kind: PropTypes.string,
    recordId: PropTypes.string,
    version: PropTypes.number,
  }).isRequired,
}
