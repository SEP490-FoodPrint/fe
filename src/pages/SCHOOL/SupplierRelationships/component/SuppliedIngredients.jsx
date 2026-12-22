import React, { useMemo, useState } from "react"
import {
  InputAdornment,
  Pagination,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
} from "@mui/material"
import { Search } from "lucide-react"
import { matchesVietnameseText } from "src/lib/contractTermination"
import { displayName } from "src/lib/displayName"
import { listToolbarStyles as lt } from "src/components/ListToolbar"
import styles from "./SuppliedIngredients.module.scss"

const dateText = (value) =>
  value ? new Date(`${value}T00:00:00`).toLocaleDateString("vi-VN") : "—"
const categoryText = (value) => (value === "Thịt" ? "Thịt tươi" : value || "—")

// Bảng chỉ-đọc các nguyên liệu thuộc hợp đồng đang hiệu lực của trường với NCC.
// Loại nguyên liệu và nguồn cung được chỉnh ở tab Hợp đồng (mục 2).
const PAGE_SIZE = 10

function SuppliedIngredients({ items }) {
  const [search, setSearch] = useState("")
  const [page, setPage] = useState(1)
  const filtered = useMemo(() => {
    const query = search.trim()
    return query
      ? items.filter((item) =>
          matchesVietnameseText(`${item.name} ${item.category || ""}`, query),
        )
      : items
  }, [items, search])
  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const current = Math.min(page, pageCount)
  const rows = filtered.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE)

  return (
    <section className="supplier-section-block">
      <div className={styles.header}>
        <div>
          <h3>Nguyên liệu cung cấp cho trường ({items.length})</h3>
          <p className="supplier-help">
            Theo hợp đồng đang hiệu lực. Đổi loại nguyên liệu hoặc nguồn cung tại tab Hợp đồng.
          </p>
        </div>
        {items.length > PAGE_SIZE && (
          <TextField
            size="small"
            placeholder="Tìm nguyên liệu, danh mục…"
            value={search}
            onChange={(event) => {
              setSearch(event.target.value)
              setPage(1)
            }}
            slotProps={{
              input: {
                startAdornment: (
                  <InputAdornment position="start">
                    <Search size={16} />
                  </InputAdornment>
                ),
              },
            }}
            className={styles.search}
          />
        )}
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
              {rows.map((item) => (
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
          {!rows.length && <p className="supplier-help">Không có nguyên liệu phù hợp.</p>}
        </TableContainer>
      ) : null}
      {items.length > 0 && filtered.length > PAGE_SIZE && (
        <div className={styles.pagination}>
          <span>
            {(current - 1) * PAGE_SIZE + 1}–{Math.min(current * PAGE_SIZE, filtered.length)} trong{" "}
            {filtered.length} nguyên liệu
          </span>
          <Pagination
            size="small"
            shape="rounded"
            color="primary"
            count={pageCount}
            page={current}
            onChange={(_, value) => setPage(value)}
          />
        </div>
      )}
      {items.length ? null : (
        <p className="supplier-help">Chưa có hợp đồng đang hiệu lực với nhà cung cấp này.</p>
      )}
    </section>
  )
}

export default SuppliedIngredients
