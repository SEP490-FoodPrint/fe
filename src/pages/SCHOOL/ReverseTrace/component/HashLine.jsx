import React, { useEffect, useRef, useState } from "react"
import PropTypes from "prop-types"
import { Check, Copy, ExternalLink } from "lucide-react"
import notice from "src/components/Notice"
import styles from "./HashLine.module.scss"

/** A label with a long code: full value in a tooltip, copy button, optional link to Etherscan. */
export default function HashLine({ label, value, href = null }) {
  const [copied, setCopied] = useState(false)
  const timer = useRef(null)
  useEffect(() => () => clearTimeout(timer.current), [])
  if (!value) return null

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value)
      setCopied(true)
      clearTimeout(timer.current)
      timer.current = setTimeout(() => setCopied(false), 1800)
    } catch {
      notice({ msg: "Không sao chép được mã.", isSuccess: false })
    }
  }

  return (
    <div className={styles.line}>
      <span className={styles.label}>{label}</span>
      <span className={styles.value}>
        <code className={styles.code} title={value}>{value}</code>
        <button
          type="button"
          className={styles.copy}
          onClick={copy}
          title={copied ? "Đã sao chép" : "Sao chép"}
          aria-label={copied ? `Đã sao chép ${label}` : `Sao chép ${label}`}
        >
          {copied ? <Check size={14} aria-hidden="true" /> : <Copy size={14} aria-hidden="true" />}
        </button>
        {href && (
          <a className={styles.open} href={href} target="_blank" rel="noopener noreferrer" title="Mở trên Etherscan" aria-label={`Mở ${label} trên Etherscan`}>
            <ExternalLink size={14} aria-hidden="true" />
          </a>
        )}
      </span>
    </div>
  )
}

HashLine.propTypes = {
  label: PropTypes.string.isRequired,
  value: PropTypes.string,
  href: PropTypes.string,
}
