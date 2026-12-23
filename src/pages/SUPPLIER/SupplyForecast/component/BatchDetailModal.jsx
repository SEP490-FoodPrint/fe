import {
  Alert, Button, Dialog, DialogActions, DialogContent, DialogTitle, Link,
  Table, TableBody, TableCell, TableContainer, TableHead, TableRow,
} from "@mui/material"
import { generatePath, Link as RouterLink } from "react-router-dom"
import { NO_DATA_TEXT } from "src/constants/ui"
import ROUTER from "src/router/ROUTER"
import { formatDayLabel, formatQuantity } from "../forecastView"
import styles from "./BatchDetailModal.module.scss"

export default function BatchDetailModal({ open, onClose, date, batch, schoolName, firstOrderPath }) {
  const orders = batch.orders ?? []

  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="sm" slotProps={{ paper: { className: styles.paper } }}>
      <DialogTitle className={styles.title}>
        Đợt {batch.batchNo} · {formatDayLabel(date, { long: true })}
        <span className={styles.schoolName}>{schoolName || NO_DATA_TEXT}</span>
      </DialogTitle>
      <DialogContent dividers>
        <div className={styles.content}>
          <p className={styles.deliveryTime}>
            {batch.deliveryTime ? `Giao lúc ${batch.deliveryTime}` : NO_DATA_TEXT}
          </p>
          {batch.status === "FORECAST" && (
            <Alert severity="warning">
              Đây chỉ là dự trù do hệ thống tính toán dự kiến từ thực đơn đã duyệt và sĩ số toàn trường.
              Số lượng thực tế theo yêu cầu nhập hàng của trường.
            </Alert>
          )}
          <TableContainer className={styles.table}>
            <Table size="small" aria-label="Nguyên liệu và định lượng">
              <TableHead>
                <TableRow>
                  <TableCell scope="col" align="center">STT</TableCell>
                  <TableCell scope="col">Nguyên liệu</TableCell>
                  <TableCell scope="col" align="right">Định lượng</TableCell>
                  <TableCell scope="col">Đơn vị</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {batch.items?.length ? batch.items.map((item, index) => (
                  <TableRow key={item.ingredientEntryId ?? `missing-${index}`}>
                    <TableCell align="center">{index + 1}</TableCell>
                    <TableCell>{item.name || NO_DATA_TEXT}</TableCell>
                    <TableCell align="right">{formatQuantity(item.quantity)}</TableCell>
                    <TableCell>{item.unit || NO_DATA_TEXT}</TableCell>
                  </TableRow>
                )) : (
                  <TableRow>
                    <TableCell colSpan={4} align="center">{NO_DATA_TEXT}</TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </TableContainer>
          {(batch.status === "ORDERED" || batch.status === "DELIVERED") && (
            <div className={styles.orders}>
              <strong>Mã đơn</strong>
              {orders.length ? (
                <ul className={styles.orderLinks}>
                  {orders.map((order, index) => (
                    <li key={order.requestId ?? order.requestNo ?? `missing-${index}`}>
                      {order.requestId != null ? (
                        <Link
                          component={RouterLink}
                          to={generatePath(ROUTER.SUPPLIER_ORDER_DETAIL, { id: encodeURIComponent(order.requestId) })}
                        >
                          {order.requestNo || NO_DATA_TEXT}
                        </Link>
                      ) : order.requestNo || NO_DATA_TEXT}
                    </li>
                  ))}
                </ul>
              ) : <span>{NO_DATA_TEXT}</span>}
            </div>
          )}
        </div>
      </DialogContent>
      <DialogActions className={styles.actions}>
        <Button onClick={onClose}>Đóng</Button>
        {firstOrderPath && (
          <Button variant="contained" component={RouterLink} to={firstOrderPath}>
            Xem đơn
          </Button>
        )}
      </DialogActions>
    </Dialog>
  )
}
