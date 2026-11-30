import React from "react"
import PropTypes from "prop-types"
import { Collapse } from "@mui/material"
import { ChevronRight } from "lucide-react"
import styles from "./ReverseTraceItem.module.scss"

/** What the closed row says about itself: where it went, or how much is inside. */
function badge(row) {
  if (row.usedBy) {
    return row.usedBy.length
      ? { tone: "used", label: `Đã dùng · ${row.usedBy.length} nơi` }
      : { tone: "unused", label: "Chưa dùng" }
  }
  return row.children?.length ? { tone: "count", label: `${row.children.length} nguyên liệu` } : null
}

/** One dish or item: a single line that opens onto its lots or ingredients. */
export default function ReverseTraceItem({ id, row, open, onToggle }) {
  const expandable = Boolean(row.children?.length || row.usedBy?.length)
  const tag = badge(row)
  const head = (
    <>
      {expandable ? <ChevronRight size={18} className={`${styles.chevron} ${open ? styles.open : ""}`} aria-hidden="true" /> : <span className={styles.spacer} aria-hidden="true" />}
      <span className={styles.name}>{row.primary}</span>
      {row.secondary && <span className={styles.amount}>{row.secondary}</span>}
      {tag && <span className={`${styles.tag} ${styles[tag.tone]}`}>{tag.label}</span>}
    </>
  )

  return (
    <li className={`${styles.item} ${open ? styles.expanded : ""}`}>
      {expandable ? (
        <button type="button" className={styles.head} onClick={onToggle} aria-expanded={open} aria-controls={`${id}-body`}>
          {head}
        </button>
      ) : (
        <div className={styles.head}>{head}</div>
      )}
      {expandable && (
        <Collapse in={open} unmountOnExit>
          <div id={`${id}-body`} className={styles.body}>
            {row.children?.length > 0 && (
              <ul className={styles.children}>
                {row.children.map((child, index) => (
                  <li key={`${child.primary}-${index}`}>
                    <span>{child.primary}</span>
                    {child.secondary && <span className={styles.childAmount}>{child.secondary}</span>}
                  </li>
                ))}
              </ul>
            )}
            {row.usedBy && (
              <div className={styles.usage}>
                <span className={styles.usageLabel}>Dùng cho</span>
                <ul className={styles.places}>
                  {row.usedBy.map(place => <li key={place}>{place}</li>)}
                </ul>
              </div>
            )}
          </div>
        </Collapse>
      )}
    </li>
  )
}

ReverseTraceItem.propTypes = {
  id: PropTypes.string.isRequired,
  row: PropTypes.shape({
    primary: PropTypes.string,
    secondary: PropTypes.string,
    children: PropTypes.array,
    usedBy: PropTypes.array,
  }).isRequired,
  open: PropTypes.bool.isRequired,
  onToggle: PropTypes.func.isRequired,
}
