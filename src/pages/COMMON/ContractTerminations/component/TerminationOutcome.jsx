import React from "react"
import PropTypes from "prop-types"
import { outcomeGroups } from "src/lib/contractTermination"
import styles from "./TerminationOutcome.module.scss"

/** Những thay đổi hệ thống đã làm khi hợp đồng kết thúc. */
function TerminationOutcome({ outcome, supplierName }) {
  const groups = outcomeGroups(outcome, supplierName)
  return (
    <section className={styles.card}>
      <h2 className={styles.title}>Những thay đổi khi hợp đồng kết thúc</h2>
      {groups.length ? (
        groups.map(group => (
          <div key={group.key} className={styles.group}>
            <h3>{group.title}</h3>
            {group.hint && <p>{group.hint}</p>}
            <ul>
              {group.items.map(line => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          </div>
        ))
      ) : (
        <p className={styles.empty}>
          Không có món ăn, thực đơn, dị ứng, hàng trong kho hay đơn hàng nào bị
          ảnh hưởng.
        </p>
      )}
    </section>
  )
}

TerminationOutcome.propTypes = {
  outcome: PropTypes.object.isRequired,
  supplierName: PropTypes.string.isRequired,
}

export default TerminationOutcome
