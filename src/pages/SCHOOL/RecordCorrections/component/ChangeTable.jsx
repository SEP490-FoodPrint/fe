import React from "react"
import PropTypes from "prop-types"
import { ArrowRight } from "lucide-react"
import { formatValue } from "../correctionFormat"
import styles from "./ChangeTable.module.scss"

/** Mỗi dòng là một trường của đối tượng thay đổi: giá trị trước và giá trị xin đổi. */
function ChangeTable({ changes }) {
  const withDish = changes.some(change => change.dishName)
  return (
    <div className={styles.tableWrap}>
      <table className={styles.table}>
      <thead>
        <tr>
          <th>Đối tượng</th>
          {withDish && <th>Món</th>}
          <th>Nội dung</th>
          <th>Thay đổi</th>
        </tr>
      </thead>
      <tbody>
        {changes.map((change, idx) => {
          const target = change.target || {}
          const key = `${target.deliveryItemId || ""}:${target.lotId || ""}:${target.dishId || ""}:${target.mealAllocationId || ""}:${target.storageUnitId || ""}:${target.roleId || ""}:${change.field}:${idx}`
          const fromText = change.fromDisplay ?? formatValue(change.from, change.unit, change.field)
          const toText = change.toDisplay ?? formatValue(change.to, change.unit, change.field)
          return (
            <tr key={key}>
              <td>{change.label}</td>
              {withDish && <td>{change.dishName || ""}</td>}
              <td>{change.fieldLabel}</td>
              <td>
                <span className={styles.from}>{fromText}</span>
                <ArrowRight size={14} className={styles.arrow} aria-label="thành" />
                <span className={styles.to}>{toText}</span>
              </td>
            </tr>
          )
        })}
      </tbody>
      </table>
    </div>
  )
}

ChangeTable.propTypes = {
  changes: PropTypes.arrayOf(
    PropTypes.shape({
      target: PropTypes.object,
      label: PropTypes.string,
      dishName: PropTypes.string,
      field: PropTypes.string.isRequired,
      fieldLabel: PropTypes.string,
      from: PropTypes.string,
      to: PropTypes.string,
      fromDisplay: PropTypes.string,
      toDisplay: PropTypes.string,
      unit: PropTypes.string,
    }),
  ).isRequired,
}

export default ChangeTable
