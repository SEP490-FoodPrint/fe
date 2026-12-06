import React from "react"
import PropTypes from "prop-types"
import { Button, CircularProgress } from "@mui/material"
import { Search, X } from "lucide-react"
import { SEARCH_TYPES } from "src/services/BlockchainProofService/traceAdapter"
import styles from "./ReverseTraceSearch.module.scss"

/**
 * One box for whichever code the board has at hand: the blockchain transaction
 * hash, or a business code off a paper slip or a label. The format error shows
 * under the box, not in a popup.
 */
export default function ReverseTraceSearch({ type, onType, value, onChange, onSubmit, onClear, loading = false, error = "" }) {
  const submit = event => {
    event.preventDefault()
    onSubmit()
  }
  const errorId = "reverse-trace-error"
  const active = SEARCH_TYPES.find(item => item.key === type) || SEARCH_TYPES[0]

  return (
    <form className={styles.search} onSubmit={submit} role="search">
      <div className={styles.types} role="radiogroup" aria-label="Tìm theo">
        {SEARCH_TYPES.map(item => (
          <button
            key={item.key}
            type="button"
            role="radio"
            aria-checked={item.key === active.key}
            className={`${styles.type} ${item.key === active.key ? styles.typeOn : ""}`}
            onClick={() => onType(item.key)}
          >
            {item.label}
          </button>
        ))}
      </div>
      <div className={styles.row}>
        <div className={`${styles.field} ${error ? styles.invalid : ""}`}>
          <Search size={18} className={styles.icon} aria-hidden="true" />
          <input
            className={`${styles.input} ${active.key === "hash" ? "" : styles.inputText}`}
            value={value}
            onChange={event => onChange(event.target.value)}
            placeholder={active.placeholder}
            aria-label={active.label}
            aria-invalid={Boolean(error)}
            aria-describedby={error ? errorId : undefined}
            spellCheck={false}
            autoComplete="off"
            autoCapitalize="off"
          />
          {value && (
            <button type="button" className={styles.clear} onClick={onClear} aria-label="Xóa mã đã nhập" title="Xóa">
              <X size={16} aria-hidden="true" />
            </button>
          )}
        </div>
        <Button type="submit" variant="contained" className={styles.submit} disabled={loading || !value.trim()}>
          {loading ? <CircularProgress size={18} color="inherit" aria-label="Đang tra cứu" /> : "Tra cứu"}
        </Button>
      </div>
      {error && <p id={errorId} className={styles.error} role="alert">{error}</p>}
    </form>
  )
}

ReverseTraceSearch.propTypes = {
  type: PropTypes.string.isRequired,
  onType: PropTypes.func.isRequired,
  value: PropTypes.string.isRequired,
  onChange: PropTypes.func.isRequired,
  onSubmit: PropTypes.func.isRequired,
  onClear: PropTypes.func.isRequired,
  loading: PropTypes.bool,
  error: PropTypes.string,
}
