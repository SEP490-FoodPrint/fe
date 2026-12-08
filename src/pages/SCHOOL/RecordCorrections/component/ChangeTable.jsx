import React from "react"
import PropTypes from "prop-types"
import { ArrowRight } from "lucide-react"
import { formatValue } from "../correctionFormat"
import styles from "./ChangeTable.module.scss"

/** Mỗi dòng là một trường của một lô: giá trị lúc gửi và giá trị xin đổi. */
function ChangeTable({ changes }) {
  const withDish = changes.some(change => change.dishName)
  return (
    <table className={styles.table}>
      <thead>
        <tr>
          <th>Lô nguyên liệu</th>
          {withDish && <th>Món</th>}
          <th>Nội dung</th>
          <th>Thay đổi</th>
        </tr>
      </thead>
      <tbody>
        {changes.map(change => (
          <tr key={`${change.target.lotId}:${change.target.dishId || ""}:${change.field}`}>
            <td>{change.label}</td>
            {withDish && <td>{change.dishName || ""}</td>}
            <td>{change.fieldLabel}</td>
            <td>
              <span className={styles.from}>{formatValue(change.from, change.unit)}</span>
              <ArrowRight size={14} className={styles.arrow} aria-label="thành" />
              <span className={styles.to}>{formatValue(change.to, change.unit)}</span>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

ChangeTable.propTypes = {
  changes: PropTypes.arrayOf(
    PropTypes.shape({
      target: PropTypes.shape({ lotId: PropTypes.string, dishId: PropTypes.string }).isRequired,
      label: PropTypes.string,
      dishName: PropTypes.string,
      field: PropTypes.string.isRequired,
      fieldLabel: PropTypes.string,
      from: PropTypes.string,
      to: PropTypes.string,
      unit: PropTypes.string,
    }),
  ).isRequired,
}

export default ChangeTable
