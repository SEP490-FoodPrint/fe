import React from "react"
import PropTypes from "prop-types"
import { Button, CircularProgress } from "@mui/material"
import { Search, X } from "lucide-react"
import styles from "./ReverseTraceSearch.module.scss"

/** One box for a transaction hash; the format error shows under it, not in a popup. */
export default function ReverseTraceSearch({ value, onChange, onSubmit, onClear, loading = false, error = "" }) {
  const submit = event => {
    event.preventDefault()
    onSubmit()
  }
  const errorId = "reverse-trace-error"

  return (
    <form className={styles.search} onSubmit={submit} role="search">
      <div className={styles.row}>
        <div className={`${styles.field} ${error ? styles.invalid : ""}`}>
          <Search size={18} className={styles.icon} aria-hidden="true" />
          <input
            className={styles.input}
            value={value}
            onChange={event => onChange(event.target.value)}
            placeholder="Dán mã giao dịch blockchain (0x…)"
            aria-label="Mã giao dịch blockchain"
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
  value: PropTypes.string.isRequired,
  onChange: PropTypes.func.isRequired,
  onSubmit: PropTypes.func.isRequired,
  onClear: PropTypes.func.isRequired,
  loading: PropTypes.bool,
  error: PropTypes.string,
}
