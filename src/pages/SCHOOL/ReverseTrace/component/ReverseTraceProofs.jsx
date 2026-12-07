import React, { useState } from "react"
import PropTypes from "prop-types"
import { ChevronDown } from "lucide-react"
import { formatDay } from "src/services/BlockchainProofService/traceAdapter"
import HashLine from "./HashLine"
import styles from "./ReverseTraceProofs.module.scss"

/** Only states the board can act on; a stored result it has not re-checked reads "chưa kiểm". */
const VERIFICATION = {
  VERIFIED: { tone: "success", label: "Khớp blockchain" },
  MISMATCH: { tone: "error", label: "Không khớp blockchain" },
  FAILED: { tone: "warning", label: "Chưa đọc được blockchain" },
  NOT_VERIFIED: { tone: "neutral", label: "Chưa kiểm chứng" },
}

const LINK_STATUS = {
  MATCH: { tone: "success", label: "Khớp bước trước" },
  MISMATCH: { tone: "error", label: "Lệch với bước trước" },
  MISSING: { tone: "warning", label: "Thiếu liên kết bước trước" },
  NOT_LINKED: { tone: "neutral", label: "Chưa liên kết" },
}

function Pill({ tone, children }) {
  return <span className={`${styles.pill} ${styles[`tone_${tone}`] || ""}`}>{children}</span>
}

Pill.propTypes = { tone: PropTypes.string.isRequired, children: PropTypes.node.isRequired }

function ProofRow({ proof, checked }) {
  const [open, setOpen] = useState(false)
  // A stored verification result the board has not re-checked in this view is not
  // presented as proof of anything: it reads "chưa kiểm chứng" until it re-checks.
  const state = checked ? VERIFICATION[proof.verificationStatus] || VERIFICATION.NOT_VERIFIED : VERIFICATION.NOT_VERIFIED

  return (
    <li className={styles.row}>
      <div className={styles.rowHead}>
        <div className={styles.rowBody}>
          <span className={styles.rowTitle}>{proof.eventLabel}</span>
          <span className={styles.rowMeta}>
            <span>Phiên bản {proof.version}</span>
            {proof.statusLabel && <span>{proof.statusLabel}</span>}
            {proof.recordedAt && <span>{proof.recordedAtText}</span>}
          </span>
        </div>
        <Pill tone={state.tone}>{state.label}</Pill>
        <button type="button" className={styles.toggle} onClick={() => setOpen(value => !value)} aria-expanded={open}>
          <ChevronDown size={16} aria-hidden="true" className={open ? styles.chevronOpen : ""} />
          <span>{open ? "Ẩn" : "Chi tiết"}</span>
        </button>
      </div>

      {open && (
        <div className={styles.detail}>
          <HashLine label="Mã băm dữ liệu" value={proof.dataHash} />
          <HashLine label="Mã giao dịch" value={proof.transactionHash} href={proof.explorerUrl} />
          <dl className={styles.facts}>
            {proof.networkName && (
              <div>
                <dt>Mạng</dt>
                <dd>{proof.networkName}</dd>
              </div>
            )}
            {proof.blockNumber && (
              <div>
                <dt>Khối</dt>
                <dd>{proof.blockNumber}</dd>
              </div>
            )}
            {checked && proof.verifiedAt && (
              <div>
                <dt>Kiểm lúc</dt>
                <dd>{formatDay(proof.verifiedAt)}</dd>
              </div>
            )}
          </dl>
          {checked && proof.verificationResult && state.tone !== "success" && (
            <p className={styles.reason}>{proof.verificationResult}</p>
          )}
          {proof.links.length > 0 && (
            <ul className={styles.links}>
              {proof.links.map(link => {
                const status = LINK_STATUS[link.status] || LINK_STATUS.NOT_LINKED
                return (
                  <li key={`${link.field}:${link.status}`}>
                    <Pill tone={status.tone}>{status.label}</Pill>
                  </li>
                )
              })}
            </ul>
          )}
        </div>
      )}
    </li>
  )
}

ProofRow.propTypes = { proof: PropTypes.object.isRequired, checked: PropTypes.bool.isRequired }

/**
 * Every blockchain proof inside the traced scope. `checked` is true only after the
 * board ran a verification in this view, so a stale stored result never reads as
 * "khớp blockchain" on its own.
 */
export default function ReverseTraceProofs({ proofs, checked }) {
  return (
    <section className={styles.card} aria-labelledby="trace-proofs-title">
      <h2 id="trace-proofs-title" className={styles.title}>
        Bằng chứng blockchain trong phạm vi ({proofs.length})
      </h2>
      {proofs.length === 0 ? (
        <p className={styles.empty}>Chưa có bước nào trong phạm vi này được ghi lên blockchain.</p>
      ) : (
        <ul className={styles.list}>
          {proofs.map(proof => (
            <ProofRow key={proof.id} proof={proof} checked={checked} />
          ))}
        </ul>
      )}
    </section>
  )
}

ReverseTraceProofs.propTypes = {
  proofs: PropTypes.array.isRequired,
  checked: PropTypes.bool.isRequired,
}
