import React from "react"
import PropTypes from "prop-types"
import { Typography } from "@mui/material"
import { BookOpen } from "lucide-react"
import { PageTitleBar } from "src/components/ListToolbar"

/** Tiêu đề màn Danh mục nguyên liệu, kèm số NCC đối tác bên phải. */
export default function CatalogHeader({ suppliersCount }) {
  return (
    <PageTitleBar
      icon={<BookOpen size={20} />}
      title="Danh Mục Nguyên Liệu"
      actions={
        suppliersCount !== undefined && (
          <Typography variant="body2" sx={{ color: "#64748b" }}>
            <strong style={{ color: "#0f172a" }}>{suppliersCount}</strong> nhà cung cấp đối tác
          </Typography>
        )
      }
    />
  )
}

CatalogHeader.propTypes = {
  suppliersCount: PropTypes.number,
}
