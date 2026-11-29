import React from "react"
import ExpandMoreOutlinedIcon from "@mui/icons-material/ExpandMoreOutlined"
import { TIER_CONFIG } from "./inspectionTierConfig"
import styles from "./InspectionTierIntro.module.scss"

function InspectionTierIntro() {
  return (
    <details className={styles.help}>
      <summary>
        <ExpandMoreOutlinedIcon fontSize="small" />
        Ý nghĩa các nhóm duyệt
      </summary>
      <dl>
        {Object.values(TIER_CONFIG).map(tier => (
          <div key={tier.shortLabel}>
            <dt>{tier.shortLabel}</dt>
            <dd>{tier.description}</dd>
          </div>
        ))}
      </dl>
    </details>
  )
}

export default InspectionTierIntro
