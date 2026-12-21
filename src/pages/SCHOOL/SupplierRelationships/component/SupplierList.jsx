import React from "react"
import { displayName } from "src/lib/displayName"
import {
  Button,
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TablePagination,
  TableRow,
} from "@mui/material"
import { listToolbarStyles as lt } from "src/components/ListToolbar"
import RelationshipStatus from "./RelationshipStatus"

function SupplierList({
  suppliers,
  loading,
  pagination,
  onPageChange,
  onOpen,
  canManage,
}) {
  if (loading) return <Skeleton variant="rounded" height={320} />
  return (
    <section className="supplier-results" aria-label="Tất cả nhà cung cấp">
      <TableContainer>
        <Table className={`${lt.dataTable} ${lt.cardTable}`}>
          <TableHead>
            <TableRow>
              <TableCell>Nhà cung cấp</TableCell>
              <TableCell>Trụ sở / Nhóm hàng</TableCell>
              <TableCell>Trạng thái</TableCell>
              <TableCell align="center">Thao tác</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {suppliers.map((supplier) => (
              <TableRow key={supplier.id} hover>
                <TableCell>
                  <strong>{displayName(supplier.name)}</strong>
                  <small>MST: {displayName(supplier.taxCode) || "Chưa cập nhật"}</small>
                  <small>{supplier.phone || supplier.email || ""}</small>
                </TableCell>
                <TableCell data-label="Trụ sở / Nhóm hàng">
                  {(supplier.location?.name || supplier.location?.parent?.name) && (
                    <span>
                      {[supplier.location?.name, supplier.location?.parent?.name]
                        .filter(Boolean)
                        .join(", ")}
                    </span>
                  )}
                  <small>{supplier.address || "Chưa cập nhật địa chỉ"}</small>
                  <small>
                    {Array.from(
                      new Set(
                        supplier.ingredients
                          .map((item) =>
                            item.category === "Thịt" ? "Thịt tươi" : item.category,
                          )
                          .filter(Boolean),
                      ),
                    ).join(" · ") || "Chưa cập nhật nhóm hàng"}
                  </small>
                </TableCell>
                <TableCell data-label="Trạng thái" className="supplier-status-cell">
                  <RelationshipStatus
                    status={supplier.relationship?.status}
                  />
                </TableCell>
                <TableCell align="center" className="supplier-status-cell">
                  <div className="supplier-row-actions">
                    <Button onClick={() => onOpen(supplier.id, "view")}>
                      Xem hồ sơ
                    </Button>
                    {canManage && supplier.status === "ACTIVE" && (
                      <Button
                        variant="outlined"
                        onClick={() => onOpen(supplier.id, "link")}
                      >
                        {supplier.relationship ? "Hợp đồng" : "Liên kết"}
                      </Button>
                    )}
                  </div>
                </TableCell>
              </TableRow>
            ))}
            {!suppliers.length && (
              <TableRow>
                <TableCell colSpan={4}>
                  <div className="supplier-empty">
                    Không có nhà cung cấp phù hợp. Thử bỏ bớt bộ lọc.
                  </div>
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </TableContainer>
      <TablePagination
        component="div"
        count={pagination.total}
        page={pagination.page - 1}
        rowsPerPage={pagination.limit}
        rowsPerPageOptions={[10]}
        onPageChange={(_, page) => onPageChange(page + 1)}
        labelDisplayedRows={({ from, to, count }) =>
          `${from}–${to} trong ${count}`
        }
      />
    </section>
  )
}

export default SupplierList
