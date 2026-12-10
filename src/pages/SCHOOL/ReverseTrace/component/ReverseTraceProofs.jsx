import React, { useState } from "react"
import PropTypes from "prop-types"
import { ChevronDown } from "lucide-react"
import ProofChanges from "src/components/Traceability/ProofChanges"
import { readableResult } from "src/services/BlockchainProofService/chainAdapter"
import { formatDay } from "src/services/BlockchainProofService/traceAdapter"
import {
  LINK_STATUS_LABELS,
  RECORD_STATES,
  differenceSummary,
  recordStateCode,
  storedHashNote,
  versionLabel,
} from "src/services/BlockchainProofService/verification"
import HashLine from "./HashLine"
import styles from "./ReverseTraceProofs.module.scss"

/** Câu giải thích cho giao dịch neo; chỉ hiện khi có gì đó không đúng. */
const TRANSACTION_NOTES = {
  WRONG_CONTRACT: "Giao dịch được dẫn ra lại gọi vào một hợp đồng khác",
  WRONG_RECORD: "Giao dịch được dẫn ra ghi một bản ghi khác",
  MISSING: "Không đọc được giao dịch neo trên blockchain",
}

function Pill({ tone, children }) {
  return <span className={`${styles.pill} ${styles[`tone_${tone}`] || ""}`}>{children}</span>
}

Pill.propTypes = { tone: PropTypes.string.isRequired, children: PropTypes.node.isRequired }

function LinkRow({ link }) {
  const state = LINK_STATUS_LABELS[link.result] || LINK_STATUS_LABELS.NOT_LINKED
  return (
    <li className={styles.link}>
      <div className={styles.linkHead}>
        <span className={styles.linkLabel}>{link.label || link.field}</span>
        <Pill tone={state.tone}>{state.label}</Pill>
      </div>
      {link.sourceVersion !== null && <span className={styles.linkMeta}>Giữ dấu nguồn: {versionLabel(link.sourceVersion)?.toLowerCase()}</span>}
      {link.note && <p className={styles.linkNote}>{link.note}</p>}
      {link.supersededNote && <p className={styles.linkNote}>{link.supersededNote}</p>}
    </li>
  )
}

LinkRow.propTypes = { link: PropTypes.object.isRequired }

function ProofRow({ proof, checked, checking }) {
  const [open, setOpen] = useState(false)
  // A stored verification result the board has not re-checked in this view is not
  // presented as proof of anything: it reads "chưa kiểm chứng" until the automatic
  // check that runs on open comes back.
  const code = recordStateCode(proof, checked)
  const state = RECORD_STATES[code === "UNCHECKED" && checking ? "CHECKING" : code] || RECORD_STATES.UNCHECKED
  const live = checked ? proof.verification : null
  const hashNote = storedHashNote(proof, checked)
  const transactionNote = live ? TRANSACTION_NOTES[live.transactionCheck] : null
  const differences = live?.dataResult === "MISMATCH" ? live.differences : null
  const changed = differenceSummary(differences)

  return (
    <li className={styles.row}>
      <div className={styles.rowHead}>
        <div className={styles.rowBody}>
          <span className={styles.rowTitle}>{proof.eventLabel}</span>
          <span className={styles.rowMeta}>
            {versionLabel(proof.version) && <span>{versionLabel(proof.version)}</span>}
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

      {hashNote && <p className={styles.warning}>{hashNote}</p>}
      {/* Không khớp thì nói luôn phần nào đã đổi; chi tiết trước/sau ở phần mở rộng. */}
      {changed && !open && <p className={styles.changed}>Đã đổi: {changed}</p>}

      {open && (
        <div className={styles.detail}>
          {/* Đã đổi gì so với bản đã neo, kèm giá trị lúc niêm phong và hiện tại. Máy
              chủ cũ chưa có danh sách này thì vẫn nói được trường nào lệch. */}
          {differences ? (
            <ProofChanges differences={differences} />
          ) : (
            live?.changedFields.length > 0 && (
              <p className={styles.reason}>Trường đã thay đổi: {live.changedFields.join(", ")}</p>
            )
          )}
          {/* Ba mã băm cạnh nhau. Chỉ hiện bản dựng lại và bản trên hợp đồng khi
              lượt này thật sự đọc blockchain — nếu không thì chỉ còn bản sao lưu
              trong hệ thống, và bản sao đó không chứng minh được điều gì. */}
          <HashLine label="Mã băm đã lưu trong hệ thống" value={proof.dataHash} />
          {live && <HashLine label="Mã băm dựng lại từ dữ liệu hiện tại" value={live.recomputedHash} />}
          {live && <HashLine label="Mã băm trên blockchain" value={live.onChainHash} />}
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
          {transactionNote && <p className={styles.reason}>{transactionNote}</p>}
          {state.tone !== "success" && (
            <p className={styles.reason}>{readableResult(live?.reason || (checked ? proof.verificationResult : null))}</p>
          )}
          {proof.links.length > 0 && (
            <ul className={styles.links}>
              {proof.links.map(link => (
                <LinkRow key={`${link.field}:${link.result}`} link={link} />
              ))}
            </ul>
          )}
        </div>
      )}
    </li>
  )
}

ProofRow.propTypes = { proof: PropTypes.object.isRequired, checked: PropTypes.bool.isRequired, checking: PropTypes.bool }

/**
 * Every blockchain proof inside the traced scope. `checked` is true only after the
 * board ran a verification in this view, so a stale stored result never reads as
 * "khớp blockchain" on its own.
 */
export default function ReverseTraceProofs({ proofs, checked, checking = false }) {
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
            <ProofRow key={proof.id} proof={proof} checked={checked} checking={checking} />
          ))}
        </ul>
      )}
    </section>
  )
}

ReverseTraceProofs.propTypes = {
  proofs: PropTypes.array.isRequired,
  checked: PropTypes.bool.isRequired,
  /** The automatic check that runs on open has not come back yet. */
  checking: PropTypes.bool,
}
