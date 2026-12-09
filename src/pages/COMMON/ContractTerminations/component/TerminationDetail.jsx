import React, { useCallback, useEffect, useState } from "react"
import PropTypes from "prop-types"
import {
  Alert,
  Button,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Skeleton,
} from "@mui/material"
import { ArrowLeft } from "lucide-react"
import { Link } from "react-router-dom"
import notice from "src/components/Notice"
import { ROLES } from "src/constants/roles"
import {
  SIDE_LABELS,
  dateTimeText,
  dayText,
  endText,
  statusMeta,
} from "src/lib/contractTermination"
import ROUTER from "src/router/ROUTER"
import ContractTerminationService from "src/services/ContractTerminationService"
import ReplacementTable from "./ReplacementTable"
import TerminationOutcome from "./TerminationOutcome"
import styles from "./TerminationDetail.module.scss"

const ORDER_STATUS = {
  DRAFT: "Nháp",
  SENT: "Đã gửi",
  ACCEPTED: "Đã nhận đơn",
  IN_PROGRESS: "Đang giao",
}

function TerminationDetail({ id, side, basePath, role, canWrite, canMap }) {
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [busy, setBusy] = useState(false)
  const [confirmWithdraw, setConfirmWithdraw] = useState(false)

  const load = useCallback(
    async signal => {
      try {
        const response = await ContractTerminationService.getDetail(id, signal)
        if (!signal?.aborted) {
          setData(response.data)
          setError("")
        }
      } catch (failure) {
        if (!signal?.aborted)
          setError(failure?.message || "Không tải được yêu cầu.")
      } finally {
        if (!signal?.aborted) setLoading(false)
      }
    },
    [id],
  )

  useEffect(() => {
    const controller = new AbortController()
    setLoading(true)
    load(controller.signal)
    return () => controller.abort()
  }, [load])

  const act = async (operation, message) => {
    setBusy(true)
    try {
      const response = await operation()
      setData(response.data)
      notice({ msg: message, isSuccess: true })
      return true
    } catch {
      return false
    } finally {
      setBusy(false)
    }
  }

  const back = (
    <Link to={basePath} className={styles.back}>
      <ArrowLeft size={16} /> Danh sách yêu cầu
    </Link>
  )
  if (loading)
    return (
      <div className={styles.page}>
        {back}
        <Skeleton variant="rounded" height={360} />
      </div>
    )
  if (error || !data)
    return (
      <div className={styles.page}>
        {back}
        <Alert severity="error">{error || "Không tìm thấy yêu cầu."}</Alert>
      </div>
    )

  const partner =
    side === "SCHOOL" ? data.contract.supplier.name : data.contract.school.name
  const meta = statusMeta(data)
  const pending = data.status === "PENDING"
  const canWithdraw = canWrite && data.canWithdraw
  const canAcknowledge = canWrite && data.canAcknowledge
  const later = data.openOrders.filter(order => order.afterEffective)
  const kept = data.openOrders.filter(order => !order.afterEffective)

  return (
    <div className={styles.page}>
      {back}
      <header className={styles.header}>
        <div>
          <h1 className={styles.title}>
            {data.urgent ? "Chấm dứt khẩn hợp đồng" : "Hủy liên kết"} với{" "}
            {partner}
          </h1>
          <p className={styles.subtitle}>
            Hợp đồng {data.contract.number || "chưa có số"}
          </p>
        </div>
        <Chip label={meta.label} color={meta.tone} />
      </header>

      {pending && (
        <Alert severity={data.urgent ? "error" : "warning"}>
          {endText(data)}
        </Alert>
      )}
      {data.status === "COMPLETED" && (
        <Alert severity="info">
          Hợp đồng đã kết thúc sau ngày {dayText(data.effectiveOn)}.
        </Alert>
      )}
      {data.status === "WITHDRAWN" && (
        <Alert severity="info">
          Yêu cầu đã được rút lúc {dateTimeText(data.withdrawnAt)}. Hợp đồng
          dùng bình thường đến hết ngày {dayText(data.previousEndsOn)}.
        </Alert>
      )}

      <section className={styles.card}>
        <dl className={styles.facts}>
          <div>
            <dt>Bên đề nghị</dt>
            <dd>
              {SIDE_LABELS[data.initiatedBy]} – {data.requestedBy}
            </dd>
          </div>
          <div>
            <dt>Ngày gửi</dt>
            <dd>{dateTimeText(data.requestedAt)}</dd>
          </div>
          <div>
            <dt>Ngày cuối của hợp đồng</dt>
            <dd>{dayText(data.effectiveOn)}</dd>
          </div>
          <div>
            <dt>Bên kia đã nhận thông báo</dt>
            <dd>
              {data.urgent
                ? "Chấm dứt khẩn, không cần xác nhận"
                : data.acknowledgedAt
                  ? `${data.acknowledgedBy || ""} lúc ${dateTimeText(data.acknowledgedAt)}`
                  : `Chưa (hạn ${dateTimeText(data.acknowledgeDeadline)})`}
            </dd>
          </div>
          <div className={styles.wide}>
            <dt>Lý do</dt>
            <dd>{data.reason}</dd>
          </div>
        </dl>
        {(canWithdraw || canAcknowledge) && (
          <div className={styles.actions}>
            {busy && <CircularProgress size={20} />}
            {canAcknowledge && (
              <Button
                variant="contained"
                disabled={busy}
                onClick={() =>
                  act(
                    () => ContractTerminationService.acknowledge(id),
                    "Đã xác nhận nhận được thông báo",
                  )
                }
              >
                Đã nhận thông báo
              </Button>
            )}
            {canWithdraw && (
              <Button
                variant="outlined"
                color="inherit"
                disabled={busy}
                onClick={() => setConfirmWithdraw(true)}
              >
                Rút yêu cầu
              </Button>
            )}
          </div>
        )}
      </section>

      {pending && data.openOrders.length > 0 && (
        <section className={styles.card}>
          <h2 className={styles.sectionTitle}>Đơn hàng còn mở</h2>
          {kept.length > 0 && (
            <>
              <p className={styles.hint}>
                Giao đến hết ngày {dayText(data.effectiveOn)}: vẫn giao bình
                thường.
              </p>
              <OrderList orders={kept} />
            </>
          )}
          {later.length > 0 && (
            <>
              <p className={styles.hint}>
                Giao sau ngày {dayText(data.effectiveOn)}: sẽ bị hủy khi hợp
                đồng kết thúc.
              </p>
              <OrderList orders={later} />
            </>
          )}
        </section>
      )}

      {data.affected && (
        <ReplacementTable
          data={data}
          canEdit={canMap && data.status !== "WITHDRAWN"}
          onSaved={next => setData(next)}
        />
      )}

      {side === "SCHOOL" && pending && data.suggestions?.length > 0 && (
        <section className={styles.card}>
          <h2 className={styles.sectionTitle}>
            Nhà cung cấp có thể thay thế
          </h2>
          <p className={styles.hint}>
            Các nhà cung cấp đang hoạt động có nhiều nguyên liệu giống hoặc cùng
            nhóm với nguyên liệu bị ảnh hưởng. Trường cần liên kết và kích hoạt
            hợp đồng với nhà cung cấp mới thì mới chọn được nguyên liệu của họ.
          </p>
          <ul className={styles.suggestions}>
            {data.suggestions.map(item => (
              <li key={item.supplierId}>
                <strong>{item.supplierName}</strong>
                <span>
                  Có {item.matchedCount}/{item.total} nguyên liệu trùng tên
                  {item.similarCount
                    ? `, ${item.similarCount} nguyên liệu cùng nhóm`
                    : ""}
                  {item.sameProvince ? " · Cùng tỉnh" : ""}
                  {item.validCertification
                    ? " · Có chứng nhận ATTP còn hạn"
                    : " · Chưa có chứng nhận ATTP còn hạn"}
                </span>
                {item.missing.length > 0 && (
                  <small>Không có: {item.missing.join(", ")}</small>
                )}
              </li>
            ))}
          </ul>
          {role === ROLES.SCHOOL_MANAGEMENT_BOARD && (
            <Button component={Link} to={ROUTER.SCHOOL_SUPPLIERS}>
              Mở danh sách nhà cung cấp
            </Button>
          )}
        </section>
      )}

      {data.outcome && (
        <TerminationOutcome outcome={data.outcome} supplierName={partner} />
      )}

      <Dialog
        open={confirmWithdraw}
        onClose={() => !busy && setConfirmWithdraw(false)}
        maxWidth="xs"
        fullWidth
      >
        <DialogTitle>Rút yêu cầu chấm dứt?</DialogTitle>
        <DialogContent>
          Hợp đồng sẽ dùng bình thường trở lại đến hết ngày{" "}
          {dayText(data.previousEndsOn)}. Bên kia sẽ nhận email báo đã rút.
        </DialogContent>
        <DialogActions>
          <Button disabled={busy} onClick={() => setConfirmWithdraw(false)}>
            Quay lại
          </Button>
          <Button
            variant="contained"
            disabled={busy}
            onClick={async () => {
              if (
                await act(
                  () => ContractTerminationService.withdraw(id),
                  "Đã rút yêu cầu chấm dứt",
                )
              )
                setConfirmWithdraw(false)
            }}
          >
            Rút yêu cầu
          </Button>
        </DialogActions>
      </Dialog>
    </div>
  )
}

function OrderList({ orders }) {
  return (
    <ul className={styles.orders}>
      {orders.map(order => (
        <li key={order.id}>
          <strong>{order.requestNo}</strong>
          <span>Giao ngày {dayText(order.deliveryDate)}</span>
          <span>{ORDER_STATUS[order.status] || order.status}</span>
        </li>
      ))}
    </ul>
  )
}

OrderList.propTypes = { orders: PropTypes.arrayOf(PropTypes.object).isRequired }

TerminationDetail.propTypes = {
  id: PropTypes.string.isRequired,
  side: PropTypes.oneOf(["SCHOOL", "SUPPLIER"]).isRequired,
  basePath: PropTypes.string.isRequired,
  role: PropTypes.string,
  canWrite: PropTypes.bool,
  canMap: PropTypes.bool,
}

export default TerminationDetail
