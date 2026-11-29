import React from "react"
import PropTypes from "prop-types"
import { Chip } from "@mui/material"
import { dryStockKindText } from "src/lib/ingredientHandling"

/** Chip loại đồ lưu kho (Gia vị / Đồ khô) đặt cạnh tên nguyên liệu; không có loại thì không hiện. */
export default function DryStockKindChip({ kind, className }) {
  const label = dryStockKindText(kind)
  if (!label) return null
  return (
    <Chip
      label={label}
      size="small"
      variant="outlined"
      color={kind === "SEASONING" ? "warning" : "info"}
      className={className}
    />
  )
}

DryStockKindChip.propTypes = {
  kind: PropTypes.oneOf(["SEASONING", "DRY_GOODS"]),
  className: PropTypes.string,
}
