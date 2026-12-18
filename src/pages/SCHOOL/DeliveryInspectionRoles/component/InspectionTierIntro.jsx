import React from "react"
import { TIER_CONFIG, TIER_KEYS } from "./inspectionTierConfig"
import styles from "./InspectionTierIntro.module.scss"

const TONE = {
  [TIER_KEYS.PRIMARY]: styles.primary,
  [TIER_KEYS.REQUIRED]: styles.required,
  [TIER_KEYS.OPTIONAL]: styles.optional,
}

// Giải thích 3 nhóm duyệt, luôn hiển thị ở đầu trang.
function InspectionTierIntro() {
  return (
    <section className={styles.intro} aria-labelledby="inspection-tier-intro-title">
      <h2 id="inspection-tier-intro-title" className={styles.title}>
        Ý nghĩa các nhóm duyệt
      </h2>
      <ul className={styles.grid}>
        {Object.entries(TIER_CONFIG).map(([key, tier]) => (
          <li key={key} className={`${styles.card} ${TONE[key] || ""}`}>
            <strong className={styles.label}>{tier.shortLabel}</strong>
            <p className={styles.description}>{tier.description}</p>
          </li>
        ))}
      </ul>
    </section>
  )
}

export default InspectionTierIntro
