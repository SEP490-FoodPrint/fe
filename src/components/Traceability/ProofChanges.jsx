import React from "react"
import PropTypes from "prop-types"
import { ArrowRight } from "lucide-react"
import { differencesHaveValues } from "src/services/BlockchainProofService/verification"
import styles from "./ProofChanges.module.scss"

/**
 * "Đã thay đổi gì" của một bằng chứng không khớp blockchain: phần nào bị sửa kèm giá trị
 * lúc niêm phong và hiện tại, cho cả phụ huynh trên trang công khai
 * (be/specs/public-verification-values). Dòng nào không có giá trị thì chỉ hiện nhãn.
 * `differences` là kết quả của `proofDifferences`.
 */
export default function ProofChanges({ differences, loading = false }) {
  if (!differences) return null
  const withValues = differencesHaveValues(differences)

  return (
    <section className={styles.box} aria-label="Đã thay đổi gì">
      <h4 className={styles.title}>Đã thay đổi gì</h4>

      {differences.unknown ? (
        <p className={styles.note}>
          Không xác định được thông tin lúc niêm phong, vì bản lưu trong hệ thống cũng đã bị sửa. Nhà trường cần đối
          chiếu với giấy tờ gốc.
        </p>
      ) : differences.items.length === 0 ? (
        <p className={styles.note}>Không chỉ ra được phần nào đã đổi.</p>
      ) : (
        <ul className={styles.list}>
          {differences.items.map((item, index) => (
            <li key={`${item.subject}|${item.label}|${item.change}|${index}`} className={styles.item}>
              {item.subject && <span className={styles.subject}>{item.subject}</span>}
              <span className={styles.label}>{item.label}</span>
              {item.change === "CHANGED" && (item.before !== null || item.after !== null) && (
                <span className={styles.values} aria-label={`từ ${item.before ?? "?"} thành ${item.after ?? "?"}`}>
                  <span className={styles.before}>{item.before ?? "?"}</span>
                  <ArrowRight size={14} aria-hidden="true" />
                  <span className={styles.after}>{item.after ?? "?"}</span>
                </span>
              )}
            </li>
          ))}
        </ul>
      )}

      {differences.truncated && <p className={styles.note}>Còn thay đổi khác chưa liệt kê hết.</p>}
      {differences.sealed && withValues && (
        <p className={styles.note}>
          Bản lưu trong hệ thống cũng đã bị sửa. Giá trị lúc niêm phong được khôi phục từ bản mã hoá trên blockchain.
        </p>
      )}
      {loading && !withValues && <p className={styles.note}>Đang tải giá trị lúc niêm phong và hiện tại…</p>}
    </section>
  )
}

ProofChanges.propTypes = {
  differences: PropTypes.shape({
    items: PropTypes.arrayOf(
      PropTypes.shape({
        subject: PropTypes.string,
        label: PropTypes.string.isRequired,
        change: PropTypes.oneOf(["CHANGED", "ADDED", "REMOVED"]).isRequired,
        before: PropTypes.string,
        after: PropTypes.string,
      }),
    ).isRequired,
    unknown: PropTypes.bool,
    truncated: PropTypes.bool,
    sealed: PropTypes.bool,
  }),
  loading: PropTypes.bool,
}
