import React, { useId } from "react"
import PropTypes from "prop-types"
import { NativeSelect } from "@mui/material"
import { NO_DATA_TEXT } from "src/constants/ui"
import { TIER_CONFIG } from "./inspectionTierConfig"
import styles from "./InspectionRoleTierTable.module.scss"

function InspectionRoleTierTable({ roles, onChangeTier, saving }) {
  const fieldId = useId()

  return (
    <ul className={styles.roles} aria-label="Nhóm duyệt theo vai trò">
      {roles.map((item, index) => {
        const id = `${fieldId}-${index}`
        const roleName = item.roleName || NO_DATA_TEXT

        return (
          <li key={item.roleCode} className={styles.row}>
            {item.editable !== false ? (
              <>
                <label htmlFor={id} className={styles.roleName}>{roleName}</label>
                <NativeSelect
                  variant="outlined"
                  disableUnderline
                  className={styles.select}
                  value={TIER_CONFIG[item.tier] ? item.tier : ""}
                  disabled={saving}
                  inputProps={{ id, className: styles.control }}
                  onChange={event => onChangeTier(item.roleCode, event.target.value)}
                >
                  {!TIER_CONFIG[item.tier] && (
                    <option value="" disabled>{NO_DATA_TEXT}</option>
                  )}
                  {Object.entries(TIER_CONFIG).map(([value, tier]) => (
                    <option key={value} value={value}>{tier.shortLabel}</option>
                  ))}
                </NativeSelect>
              </>
            ) : (
              <>
                <span className={styles.roleName}>{roleName}</span>
                <span className={styles.fixedTier}>
                  {TIER_CONFIG[item.tier]?.shortLabel || NO_DATA_TEXT}
                  <span className={styles.fixedHint}>Cố định</span>
                </span>
              </>
            )}
          </li>
        )
      })}
    </ul>
  )
}

InspectionRoleTierTable.propTypes = {
  roles: PropTypes.arrayOf(PropTypes.shape({
    roleCode: PropTypes.string.isRequired,
    roleName: PropTypes.string,
    tier: PropTypes.string,
    editable: PropTypes.bool,
  })).isRequired,
  onChangeTier: PropTypes.func.isRequired,
  saving: PropTypes.bool.isRequired,
}

export default InspectionRoleTierTable
