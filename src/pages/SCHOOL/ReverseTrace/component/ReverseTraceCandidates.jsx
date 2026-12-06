import React from "react"
import PropTypes from "prop-types"
import { ChevronRight } from "lucide-react"
import { NODE_LABELS } from "src/services/BlockchainProofService/traceAdapter"
import styles from "./ReverseTraceCandidates.module.scss"

/**
 * A business code can match more than one record (two schools' slips, a lot code
 * reused across deliveries). The board picks which one to investigate instead of
 * the screen guessing.
 */
export default function ReverseTraceCandidates({ items, onPick }) {
  return (
    <section className={styles.card} aria-labelledby="trace-candidates-title">
      <h2 id="trace-candidates-title" className={styles.title}>
        {items.length === 1 ? "Tìm thấy 1 bản ghi" : `Tìm thấy ${items.length} bản ghi`}
      </h2>
      <p className={styles.hint}>Chọn bản ghi để xem nguồn gốc và nơi đã dùng.</p>
      <ul className={styles.list}>
        {items.map(item => (
          <li key={`${item.nodeType}:${item.id}`}>
            <button type="button" className={styles.row} onClick={() => onPick(item)}>
              <span className={styles.body}>
                <span className={styles.primary}>{item.title}</span>
                <span className={styles.meta}>
                  <span className={styles.kind}>{NODE_LABELS[item.nodeType] || "Bản ghi"}</span>
                  {item.subtitle && <span>{item.subtitle}</span>}
                  {item.dateText && <span>{item.dateText}</span>}
                </span>
              </span>
              <ChevronRight size={18} aria-hidden="true" className={styles.chevron} />
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}

ReverseTraceCandidates.propTypes = {
  items: PropTypes.arrayOf(
    PropTypes.shape({
      nodeType: PropTypes.string.isRequired,
      id: PropTypes.string.isRequired,
      title: PropTypes.string.isRequired,
      subtitle: PropTypes.string,
      dateText: PropTypes.string,
    }),
  ).isRequired,
  onPick: PropTypes.func.isRequired,
}
