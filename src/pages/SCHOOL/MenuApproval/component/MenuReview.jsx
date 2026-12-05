import React from "react"
import PropTypes from "prop-types"
import { Signature } from "lucide-react"
import styles from "./MenuReview.module.scss"

/** Ý kiến của Ban Giám hiệu sau khi đã quyết định (trạng thái đã hiện ở đầu thẻ). */
function MenuReview({ approval, status }) {
  const tone = status === "REVISION_REQUIRED" ? styles.warn : styles.ok
  return (
    <section className={`${styles.review} ${tone}`} aria-label="Ý kiến Ban Giám hiệu">
      <Signature size={18} className={styles.icon} aria-hidden="true" />
      <div className={styles.body}>
        <p className={styles.note}>
          {approval.note ? <>“{approval.note}”</> : <span className={styles.muted}>Không có ý kiến chỉ đạo.</span>}
        </p>
        {approval.approver && (
          <p className={styles.by}>
            {approval.approver}
            {approval.role ? ` · ${approval.role}` : ""}
          </p>
        )}
      </div>
    </section>
  )
}

MenuReview.propTypes = {
  approval: PropTypes.object.isRequired,
  status: PropTypes.string,
}

export default MenuReview
