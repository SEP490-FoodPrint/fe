import React from "react"
import {
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
} from "@mui/material"
import { displayName } from "src/lib/displayName"
import { listToolbarStyles as lt } from "src/components/ListToolbar"
import styles from "./SuppliedIngredients.module.scss"

const dateText = (value) =>
  value ? new Date(`${value}T00:00:00`).toLocaleDateString("vi-VN") : "—"
const categoryText = (value) => (value === "Thịt" ? "Thịt tươi" : value || "—")

// Bảng chỉ-đọc các nguyên liệu thuộc hợp đồng đang hiệu lực của trường với NCC.
// Loại nguyên liệu và nguồn cung được chỉnh ở tab Hợp đồng (mục 2).
function SuppliedIngredients({ items }) {
  return (
    <section className="supplier-section-block">
      <div className={styles.header}>
        <div>
          <h3>Nguyên liệu cung cấp cho trường</h3>
          <p className="supplier-help">
            Theo hợp đồng đang hiệu lực. Đổi loại nguyên liệu hoặc nguồn cung tại tab Hợp đồng.
          </p>
        </div>
      </div>
      {items.length ? (
        <TableContainer className={styles.table}>
          <Table size="small" className={lt.dataTable}>
            <TableHead>
              <TableRow>
                <TableCell>Tên nguyên liệu</TableCell>
                <TableCell>Đơn vị</TableCell>
                <TableCell>Danh mục</TableCell>
                <TableCell>Hợp đồng</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {items.map((item) => (
                <TableRow key={item.ingredientId}>
                  <TableCell>{displayName(item.name)}</TableCell>
                  <TableCell>{item.unit}</TableCell>
                  <TableCell>{categoryText(item.category)}</TableCell>
                  <TableCell>
                    {item.contracts.map((contract) => (
                      <div key={contract.id} className={styles.contract}>
                        <strong>{displayName(contract.number) || "—"}</strong>
                        <span>
                          {dateText(contract.startsOn)} – {dateText(contract.endsOn)}
                        </span>
                      </div>
                    ))}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      ) : (
        <p className="supplier-help">Chưa có hợp đồng đang hiệu lực với nhà cung cấp này.</p>
      )}
    </section>
  )
}

export default SuppliedIngredients
