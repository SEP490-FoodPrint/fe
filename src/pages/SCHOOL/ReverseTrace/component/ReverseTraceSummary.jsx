import React, { useState } from "react"
import PropTypes from "prop-types"
import { Button, Card } from "@mui/material"
import ReverseTraceItem from "./ReverseTraceItem"
import styles from "./ReverseTraceSummary.module.scss"

const VISIBLE_ROWS = 6

const isExpandable = row => Boolean(row.children?.length || row.usedBy?.length)

/** A list of dishes or items; each opens on click, and all can be opened or closed at once. */
function Section({ id, title, rows }) {
  const [openRows, setOpenRows] = useState(() => new Set())
  const [all, setAll] = useState(false)
  const [onlyUsed, setOnlyUsed] = useState(false)
  const hasUsage = rows.some(row => row.usedBy)
  const visible = onlyUsed ? rows.filter(row => row.usedBy?.length) : rows
  const shown = all ? visible : visible.slice(0, VISIBLE_ROWS)
  const expandable = shown.map((row, index) => (isExpandable(row) ? index : -1)).filter(index => index >= 0)
  const everyOpen = expandable.length > 0 && expandable.every(index => openRows.has(`${index}`))

  const toggle = index =>
    setOpenRows(current => {
      const next = new Set(current)
      if (next.has(`${index}`)) next.delete(`${index}`)
      else next.add(`${index}`)
      return next
    })
  const toggleAll = () => setOpenRows(everyOpen ? new Set() : new Set(expandable.map(index => `${index}`)))

  return (
    <section className={styles.section} aria-labelledby={`${id}-title`}>
      <div className={styles.sectionHead}>
        <h3 id={`${id}-title`} className={styles.sectionTitle}>{title}<span className={styles.count}>{rows.length}</span></h3>
        <div className={styles.tools}>
          {hasUsage && (
            <label className={styles.filter}>
              <input type="checkbox" checked={onlyUsed} onChange={event => setOnlyUsed(event.target.checked)} />
              Chỉ đã dùng
            </label>
          )}
          {expandable.length > 1 && (
            <button type="button" className={styles.link} onClick={toggleAll}>
              {everyOpen ? "Thu gọn tất cả" : "Mở tất cả"}
            </button>
          )}
        </div>
      </div>
      <ul className={styles.rows}>
        {shown.map((row, index) => (
          <ReverseTraceItem
            key={`${row.primary}-${index}`}
            id={`${id}-${index}`}
            row={row}
            open={openRows.has(`${index}`)}
            onToggle={() => toggle(index)}
          />
        ))}
        {!shown.length && <li className={styles.none}>Chưa có mặt hàng nào đã dùng cho món.</li>}
      </ul>
      {visible.length > VISIBLE_ROWS && (
        <Button variant="text" size="small" className={styles.more} onClick={() => setAll(value => !value)} aria-expanded={all}>
          {all ? "Thu gọn" : `Xem tất cả ${visible.length} dòng`}
        </Button>
      )}
    </section>
  )
}

Section.propTypes = {
  id: PropTypes.string.isRequired,
  title: PropTypes.string.isRequired,
  rows: PropTypes.array.isRequired,
}

/** What was sealed, in words: the headline and key facts first, then the dishes or items to open. */
export default function ReverseTraceSummary({ summary, eventLabel, version }) {
  return (
    <Card component="section" variant="outlined" className={styles.card} aria-labelledby="reverse-trace-summary">
      <header className={styles.header}>
        <div className={styles.chips}>
          <span className={styles.chip}>{eventLabel}</span>
          {version > 1 && <span className={styles.chipMuted}>Lần ghi {version}</span>}
        </div>
        <h2 id="reverse-trace-summary" className={styles.title}>{summary.title}</h2>
        {summary.subtitle && <p className={styles.subtitle}>{summary.subtitle}</p>}
        {summary.overview && <p className={styles.overview}>{summary.overview}</p>}
      </header>

      {summary.facts.length > 0 && (
        <dl className={styles.facts}>
          {summary.facts.map(fact => (
            <div key={fact.label} className={styles.fact}>
              <dt>{fact.label}</dt>
              <dd>{fact.value}</dd>
            </div>
          ))}
        </dl>
      )}

      {summary.sections.map((section, index) => (
        <Section key={section.title} id={`section-${index}`} title={section.title} rows={section.rows} />
      ))}
    </Card>
  )
}

ReverseTraceSummary.propTypes = {
  summary: PropTypes.shape({
    title: PropTypes.string.isRequired,
    subtitle: PropTypes.string,
    overview: PropTypes.string,
    facts: PropTypes.arrayOf(PropTypes.shape({ label: PropTypes.string, value: PropTypes.string })).isRequired,
    sections: PropTypes.array.isRequired,
  }).isRequired,
  eventLabel: PropTypes.string.isRequired,
  version: PropTypes.number.isRequired,
}
