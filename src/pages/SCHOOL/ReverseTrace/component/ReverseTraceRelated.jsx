import React from "react"
import PropTypes from "prop-types"
import { Button, Card } from "@mui/material"
import { formatDateTime, groupRelated } from "src/services/BlockchainProofService/lookupAdapter"
import styles from "./ReverseTraceRelated.module.scss"

function Step({ item, onOpen }) {
  return (
    <li className={styles.step}>
      <span className={styles.dot} aria-hidden="true" />
      <div className={styles.body}>
        <span className={styles.name}>{item.title}</span>
        <span className={styles.meta}>
          {item.statusLabel}
          {item.recordedAt ? ` · ${formatDateTime(item.recordedAt)}` : ""}
        </span>
        {item.transactionHash ? (
          <Button size="small" variant="text" className={styles.open} onClick={() => onOpen(item.transactionHash)}>
            Tra cứu bước này
          </Button>
        ) : (
          <span className={styles.none}>Chưa có mã giao dịch</span>
        )}
      </div>
    </li>
  )
}

Step.propTypes = { item: PropTypes.object.isRequired, onOpen: PropTypes.func.isRequired }

/**
 * The chain around the proof as one vertical line: steps before, the one being read
 * (highlighted), other versions of the same record, then steps after.
 */
export default function ReverseTraceRelated({ items, current, onOpen }) {
  const groups = groupRelated(items)
  if (!groups.length) return null
  const before = groups.filter(group => group.key === "UPSTREAM")
  const same = groups.filter(group => group.key === "SAME_RECORD")
  const after = groups.filter(group => group.key === "DOWNSTREAM")

  const renderGroups = list =>
    list.map(group => (
      <li key={group.key} className={styles.group} aria-label={group.label}>
        <span className={styles.groupTitle}>{group.label}</span>
        <ul className={styles.steps}>
          {group.items.map(item => <Step key={`${item.kind}-${item.version}-${item.transactionHash || item.title}`} item={item} onOpen={onOpen} />)}
        </ul>
      </li>
    ))

  return (
    <Card component="aside" variant="outlined" className={styles.card} aria-labelledby="reverse-trace-related">
      <h2 id="reverse-trace-related" className={styles.title}>Chuỗi bằng chứng</h2>
      <ol className={styles.timeline}>
        {renderGroups(before)}
        <li className={styles.current} aria-current="step">
          <span className={styles.currentDot} aria-hidden="true" />
          <div className={styles.body}>
            <span className={styles.currentLabel}>Đang xem</span>
            <span className={styles.name}>{current}</span>
          </div>
        </li>
        {renderGroups(same)}
        {renderGroups(after)}
      </ol>
    </Card>
  )
}

ReverseTraceRelated.propTypes = {
  items: PropTypes.array.isRequired,
  current: PropTypes.string.isRequired,
  onOpen: PropTypes.func.isRequired,
}
