import React, { useState } from "react"
import PropTypes from "prop-types"
import { Button, Card, Collapse } from "@mui/material"
import { Check, ChevronDown, CircleSlash, RefreshCw, ShieldAlert, ShieldCheck, ShieldEllipsis, ShieldQuestion, X } from "lucide-react"
import { CHECK_STATUSES, VERDICTS, formatDateTime } from "src/services/BlockchainProofService/lookupAdapter"
import HashLine from "./HashLine"
import styles from "./ReverseTraceVerdict.module.scss"

const VERDICT_ICONS = { MATCH: ShieldCheck, MISMATCH: ShieldAlert, NOT_ON_CHAIN: ShieldEllipsis, UNCHECKED: ShieldQuestion }
const CHECK_ICONS = { PASS: Check, FAIL: X, SKIPPED: CircleSlash }

/** The answer first (does the data match the chain?); the three checks and raw codes sit behind a toggle. */
export default function ReverseTraceVerdict({ result, onRetry }) {
  const { verdict, checks, proof, chainRecordId } = result
  const [open, setOpen] = useState(verdict !== "MATCH")
  const content = VERDICTS[verdict]
  const Icon = VERDICT_ICONS[verdict]
  const when = proof.recordedAt ? formatDateTime(proof.recordedAt) : null

  return (
    <Card component="section" variant="outlined" className={`${styles.card} ${styles[content.tone]}`} aria-labelledby="reverse-trace-verdict">
      <div className={styles.head}>
        <span className={styles.icon} aria-hidden="true"><Icon size={24} /></span>
        <div className={styles.text}>
          <h2 id="reverse-trace-verdict" className={styles.title}>{content.title}</h2>
          <p className={styles.description}>{content.description}</p>
          {proof.transactionStatus === "CONFIRMED" && (
            <p className={styles.meta}>
              {proof.blockNumber ? `Block ${proof.blockNumber}` : "Đã xác nhận"}
              {when ? ` · ghi lúc ${when}` : ""}
              {proof.networkName ? ` · mạng ${proof.networkName}` : ""}
            </p>
          )}
        </div>
        {verdict === "UNCHECKED" && (
          <Button variant="outlined" size="small" onClick={onRetry} startIcon={<RefreshCw size={16} />} className={styles.retry}>
            Thử lại
          </Button>
        )}
      </div>

      <Button
        variant="text"
        className={styles.toggle}
        onClick={() => setOpen(value => !value)}
        aria-expanded={open}
        endIcon={<ChevronDown size={16} className={open ? styles.rotated : styles.chevron} />}
      >
        {open ? "Ẩn chi tiết đối chiếu" : "Xem chi tiết đối chiếu"}
      </Button>

      <Collapse in={open} unmountOnExit>
        <ul className={styles.checks} aria-label="Kết quả đối chiếu">
          {checks.map(item => {
            const status = CHECK_STATUSES[item.status]
            const CheckIcon = CHECK_ICONS[item.status]
            return (
              <li key={item.key} className={`${styles.check} ${styles[`check-${status.tone}`]}`}>
                <span className={styles.checkIcon} aria-hidden="true"><CheckIcon size={14} /></span>
                <div className={styles.checkBody}>
                  <span className={styles.checkLabel}>{item.label}<span className={styles.checkStatus}>{status.label}</span></span>
                  <span className={styles.checkMessage}>{item.message}</span>
                </div>
              </li>
            )
          })}
        </ul>
        <div className={styles.codes}>
          <HashLine label="Mã giao dịch" value={proof.transactionHash} href={proof.explorerUrl} />
          <HashLine label="Mã băm dữ liệu" value={proof.dataHash} />
          <HashLine label="Record ID" value={chainRecordId} />
          <HashLine label="Hợp đồng" value={proof.contractAddress} />
        </div>
      </Collapse>
    </Card>
  )
}

ReverseTraceVerdict.propTypes = {
  result: PropTypes.shape({
    verdict: PropTypes.string.isRequired,
    checks: PropTypes.array.isRequired,
    proof: PropTypes.object.isRequired,
    chainRecordId: PropTypes.string,
  }).isRequired,
  onRetry: PropTypes.func.isRequired,
}
