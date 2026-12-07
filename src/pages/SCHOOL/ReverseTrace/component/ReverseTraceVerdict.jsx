import React, { useState } from "react"
import PropTypes from "prop-types"
import { Button, Card, Collapse } from "@mui/material"
import { Check, ChevronDown, CircleSlash, RefreshCw, ShieldAlert, ShieldCheck, ShieldEllipsis, ShieldQuestion, X } from "lucide-react"
import { CHECKS_NOTE, CHECK_STATUSES, formatDateTime, lookupVerdict } from "src/services/BlockchainProofService/lookupAdapter"
import { storedHashNote } from "src/services/BlockchainProofService/verification"
import HashLine from "./HashLine"
import styles from "./ReverseTraceVerdict.module.scss"

/* Biểu tượng theo sắc thái, không theo mã kết luận: bảy giá trị `dataResult`
   gộp về bốn sắc thái, nên một bảng theo tone là đủ và không bỏ sót giá trị nào. */
const TONE_ICONS = { success: ShieldCheck, error: ShieldAlert, warning: ShieldQuestion, info: ShieldEllipsis }
const CHECK_ICONS = { PASS: Check, FAIL: X, SKIPPED: CircleSlash }

/** The answer first (does the data match the chain?); the three checks and raw codes sit behind a toggle. */
export default function ReverseTraceVerdict({ result, onRetry }) {
  const { verdict, checks, proof, chainRecordId, verification } = result
  // Kết luận lấy từ lần đọc hợp đồng khi có; `verdict` chỉ so các bản sao nội bộ.
  const content = lookupVerdict(result)
  const [open, setOpen] = useState(content.tone !== "success")
  const Icon = TONE_ICONS[content.tone] || ShieldQuestion
  const when = proof.recordedAt ? formatDateTime(proof.recordedAt) : null
  const hashNote = storedHashNote({ verification }, true)

  return (
    <Card component="section" variant="outlined" className={`${styles.card} ${styles[content.tone]}`} aria-labelledby="reverse-trace-verdict">
      <div className={styles.head}>
        <span className={styles.icon} aria-hidden="true"><Icon size={24} /></span>
        <div className={styles.text}>
          <h2 id="reverse-trace-verdict" className={styles.title}>{content.title}</h2>
          <p className={styles.description}>{content.description}</p>
          {/* Dữ liệu khớp blockchain nhưng bản sao mã băm trong hệ thống đã bị sửa:
              không hạ kết luận, nhưng phải nói ra. */}
          {hashNote && <p className={styles.description}>{hashNote}</p>}
          {verification?.changedFields.length > 0 && (
            <p className={styles.description}>Trường đã thay đổi: {verification.changedFields.join(", ")}</p>
          )}
          {proof.transactionStatus === "CONFIRMED" && (
            <p className={styles.meta}>
              {proof.blockNumber ? `Block ${proof.blockNumber}` : "Đã xác nhận"}
              {when ? ` · ghi lúc ${when}` : ""}
              {proof.networkName ? ` · mạng ${proof.networkName}` : ""}
            </p>
          )}
        </div>
        {(content.dataResult === "UNVERIFIABLE" || (!content.dataResult && verdict === "UNCHECKED")) && (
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
        <p className={styles.checksNote}>{CHECKS_NOTE}</p>
        <div className={styles.codes}>
          <HashLine label="Mã giao dịch" value={proof.transactionHash} href={proof.explorerUrl} />
          {/* Ba mã băm cạnh nhau: bản sao trong hệ thống, bản dựng lại, bản trên hợp đồng. */}
          <HashLine label="Mã băm đã lưu trong hệ thống" value={proof.dataHash} />
          <HashLine label="Mã băm dựng lại từ dữ liệu hiện tại" value={verification?.recomputedHash} />
          <HashLine label="Mã băm trên blockchain" value={verification?.onChainHash} />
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
    verification: PropTypes.object,
  }).isRequired,
  onRetry: PropTypes.func.isRequired,
}
