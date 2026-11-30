import React, { useEffect, useRef, useState } from "react"
import PropTypes from "prop-types"
import { Check, Copy, ExternalLink, Lock } from "lucide-react"
import notice from "src/components/Notice"
import { shortHash } from "src/services/BlockchainProofService/adapter"
import { isSealed, sealLabel } from "src/services/BlockchainProofService/seal"
import styles from "./SealBadge.module.scss"

function formatTime(value) {
  if (!value) return ""
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ""
  const pad = number => String(number).padStart(2, "0")
  return `${pad(date.getHours())}:${pad(date.getMinutes())} ${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${date.getFullYear()}`
}

/**
 * Nhãn "Đã niêm phong" cho phần dữ liệu đã chốt, kèm mã giao dịch (link Etherscan, nút sao chép).
 * Không hiện gì khi bản ghi chưa khóa. `fallback` dùng khi backend chưa trả cờ `seal`.
 */
export default function SealBadge({ seal = null, fallback = false, className = "" }) {
  const [copied, setCopied] = useState(false)
  const timer = useRef(null)
  useEffect(() => () => clearTimeout(timer.current), [])

  if (!isSealed(seal, fallback)) return null

  const { tone, label } = sealLabel(seal)
  const time = formatTime(seal?.sealedAt)
  const hash = seal?.transactionStatus === "CONFIRMED" ? seal.transactionHash : null

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(hash)
      setCopied(true)
      clearTimeout(timer.current)
      timer.current = setTimeout(() => setCopied(false), 1800)
    } catch {
      notice({ msg: "Không sao chép được mã giao dịch.", isSuccess: false })
    }
  }

  return (
    <span className={`${styles.seal} ${className}`.trim()}>
      <span
        className={`${styles.badge} ${styles[tone]}`}
        title={`Dữ liệu đã chốt, không thể sửa${time ? ` (từ ${time})` : ""}.`}
      >
        <Lock size={13} aria-hidden="true" />
        {label}
      </span>
      {hash && (
        <span className={styles.hash}>
          {seal.explorerUrl ? (
            <a href={seal.explorerUrl} target="_blank" rel="noopener noreferrer" title={`${hash} (mở trên Etherscan)`}>
              {shortHash(hash)}
              <ExternalLink size={12} aria-hidden="true" />
            </a>
          ) : (
            <span title={hash}>{shortHash(hash)}</span>
          )}
          <button
            type="button"
            className={styles.copy}
            onClick={copy}
            title={copied ? "Đã sao chép" : "Sao chép mã giao dịch"}
            aria-label={copied ? "Đã sao chép mã giao dịch" : "Sao chép mã giao dịch"}
          >
            {copied ? <Check size={14} aria-hidden="true" /> : <Copy size={14} aria-hidden="true" />}
          </button>
        </span>
      )}
    </span>
  )
}

SealBadge.propTypes = {
  seal: PropTypes.shape({
    sealed: PropTypes.bool,
    sealedAt: PropTypes.string,
    transactionStatus: PropTypes.oneOf(["PREPARED", "SUBMITTED", "CONFIRMED", "FAILED"]),
    transactionHash: PropTypes.string,
    explorerUrl: PropTypes.string,
  }),
  fallback: PropTypes.bool,
  className: PropTypes.string,
}
