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

const formatDate = (value) =>
  value ? new Date(value).toLocaleDateString("vi-VN") : "—"

function RelationshipList({
  relationships,
  loading,
  pagination,
  onPageChange,
  onOpen,
}) {
  if (loading) return <Skeleton variant="rounded" height={320} />
  return (
    <section className="supplier-results" aria-label="Đối tác của trường">
      <TableContainer>
        <Table className={`${lt.dataTable} ${lt.cardTable}`}>
          <TableHead>
            <TableRow>
              <TableCell>Nhà cung cấp</TableCell>
              <TableCell>Quan hệ hợp tác</TableCell>
              <TableCell>Điều kiện đặt hàng</TableCell>
              <TableCell>Hợp đồng</TableCell>
              <TableCell align="center">Thao tác</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {relationships.map((item) => (
              <TableRow key={item.id} hover>
                <TableCell>
                  <strong>{displayName(item.supplier.name)}</strong>
                  <small>MST: {displayName(item.supplier.taxCode) || "—"}</small>
                </TableCell>
                <TableCell data-label="Quan hệ hợp tác">
                  <RelationshipStatus status={item.status} />
                  <small>Liên kết: {formatDate(item.linkedAt)}</small>
                  {item.unlinkedAt && (
                    <small>Ngừng: {formatDate(item.unlinkedAt)}</small>
                  )}
                </TableCell>
                <TableCell data-label="Điều kiện đặt hàng">
                  <span className={`${lt.status} ${item.eligible ? lt.statusOk : lt.statusWarn}`}>
                    {item.eligible
                      ? "Có hợp đồng phù hợp"
                      : item.status === "ACTIVE"
                        ? "Cần bổ sung/kiểm tra hồ sơ"
                        : "Đang ngừng đặt mới"}
                  </span>
                </TableCell>
                <TableCell data-label="Hợp đồng">
                  {item.contracts.length ? (
                    item.contracts.map((contract) => (
                      <small key={contract.id}>
                        {displayName(contract.number) || "Hồ sơ nháp"} ·{" "}
                        {formatDate(contract.endsOn)}
                      </small>
                    ))
                  ) : (
                    <span>Chưa có hồ sơ hợp đồng</span>
                  )}
                </TableCell>
                <TableCell align="center">
                  <Button onClick={() => onOpen(item.supplierId, "link")}>
                    Hồ sơ & lịch sử
                  </Button>
                </TableCell>
              </TableRow>
            ))}
            {!relationships.length && (
              <TableRow>
                <TableCell colSpan={5}>
                  <div className="supplier-empty">
                    Chưa có đối tác phù hợp với bộ lọc.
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

export default RelationshipList
