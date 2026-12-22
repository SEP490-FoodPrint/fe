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
  TextField,
} from "@mui/material"
import dayjs from "dayjs"
import { ArrowLeft, ExternalLink, FileX2 } from "lucide-react"
import { Link } from "react-router-dom"
import { PageTitleBar } from "src/components/ListToolbar"
import { resetMealPauses } from "src/components/MealPause/useMealPauses"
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
import MealPauseService from "src/services/MealPauseService"
import ReplacementTable from "./ReplacementTable"
import styles from "./TerminationDetail.module.scss"
import TerminationOutcome from "./TerminationOutcome"

const ORDER_STATUS = {
  DRAFT: "Nháp",
  SENT: "Đã gửi",
  ACCEPTED: "Đã nhận đơn",
  IN_PROGRESS: "Đang giao",
}

/** BUG-14: danh sách nguyên liệu NCC gợi ý không có, rút gọn để thẻ không kéo dài (có thể tới vài chục tên). */
const MISSING_PREVIEW = 5
function MissingIngredients({ names }) {
  const [expanded, setExpanded] = useState(false)
  const hidden = names.length - MISSING_PREVIEW
  const shown = expanded || hidden <= 0 ? names : names.slice(0, MISSING_PREVIEW)
  return (
    <small className={styles.missingList}>
      Không có {names.length} nguyên liệu: {shown.join(", ")}
      {hidden > 0 && (
        <>
          {expanded ? " " : `, … `}
          <button
            type="button"
            className={styles.missingToggle}
            onClick={() => setExpanded(value => !value)}
            aria-expanded={expanded}
          >
            {expanded ? "Thu gọn" : `Xem tất cả (+${hidden})`}
          </button>
        </>
      )}
    </small>
  )
}

MissingIngredients.propTypes = {
  names: PropTypes.arrayOf(PropTypes.string).isRequired,
}

function TerminationDetail({ id, side, basePath, role, canWrite, canMap }) {
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [busy, setBusy] = useState(false)
  const [confirmWithdraw, setConfirmWithdraw] = useState(false)
  const [confirmNotice, setConfirmNotice] = useState(false)
  const [resumeOpen, setResumeOpen] = useState(false)
  const [resumeDate, setResumeDate] = useState("")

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
        <Skeleton variant="rounded" height={110} />
        <Skeleton variant="rounded" height={260} />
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
  const canWithdraw =
    canWrite && data.canWithdraw && !data.pause?.noticeSent
  const canAcknowledge = canWrite && data.canAcknowledge
  const pause = data.pause && data.pause.status === "ACTIVE" ? data.pause : null
  const canSendNotice =
    Boolean(pause) &&
    role === ROLES.SCHOOL_MANAGEMENT_BOARD &&
    !pause.noticeSent
  const canSendResume =
    Boolean(pause) &&
    role === ROLES.SCHOOL_MANAGEMENT_BOARD &&
    pause.noticeSent &&
    !pause.resumeNoticeSent
  const showOpenOrders = pending && data.openOrders.length > 0

  return (
    <div className={styles.page}>
      {back}

      <div className={styles.topHeader}>
        <PageTitleBar
          icon={<FileX2 size={20} />}
          title={`${data.urgent ? "Chấm dứt khẩn hợp đồng" : "Hủy liên kết"} với ${partner}`}
          actions={
            <div className={styles.headerActions}>
              {busy && <CircularProgress size={18} />}
              <Chip label={meta.label} color={meta.tone} />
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
          }
        />
        <p className={styles.subtitle}>
          Số hợp đồng:{" "}
          <strong>{data.contract.number || "Chưa có số"}</strong>
        </p>
      </div>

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
        <div className={styles.sectionHead}>
          <h2 className={styles.sectionTitle}>Thông tin yêu cầu</h2>
        </div>

        <dl className={styles.factsGrid}>
          <div className={styles.factTile}>
            <dt>Bên đề nghị</dt>
            <dd>
              <strong>{SIDE_LABELS[data.initiatedBy]}</strong>
              <span>{data.requestedBy}</span>
            </dd>
          </div>
          <div className={styles.factTile}>
            <dt>Ngày gửi</dt>
            <dd>
              <strong>{dateTimeText(data.requestedAt)}</strong>
            </dd>
          </div>
          <div className={styles.factTile}>
            <dt>Ngày cuối của hợp đồng</dt>
            <dd>
              <strong>{dayText(data.effectiveOn)}</strong>
            </dd>
          </div>
          <div className={styles.factTile}>
            <dt>
              {data.initiatedBy === side
                ? "Bên kia đã nhận thông báo"
                : side === "SCHOOL"
                  ? "Nhà trường xác nhận"
                  : "Nhà cung cấp xác nhận"}
            </dt>
            <dd>
              {data.urgent ? (
                <span>Chấm dứt khẩn, không cần xác nhận</span>
              ) : data.acknowledgedAt ? (
                <>
                  <strong>{data.acknowledgedBy || "Đã xác nhận"}</strong>
                  <span>{dateTimeText(data.acknowledgedAt)}</span>
                </>
              ) : (
                <span>Chưa (hạn {dateTimeText(data.acknowledgeDeadline)})</span>
              )}
            </dd>
          </div>
        </dl>

        <div className={styles.reasonBox}>
          <span className={styles.reasonLabel}>Lý do chấm dứt</span>
          <p className={styles.reasonText}>{data.reason}</p>
        </div>
      </section>

      {(pause || showOpenOrders) && (
        <div className={styles.twoCol}>
          {pause && (
            <section className={styles.card}>
              <div className={styles.sectionHead}>
                <h2 className={styles.sectionTitle}>Tạm dừng bán trú</h2>
                {(canSendNotice || canSendResume) && (
                  <div className={styles.actions}>
                    {canSendNotice && (
                      <Button
                        size="small"
                        variant="contained"
                        disabled={busy}
                        onClick={() => setConfirmNotice(true)}
                      >
                        Gửi thông báo tạm dừng
                      </Button>
                    )}
                    {canSendResume && (
                      <Button
                        size="small"
                        variant="contained"
                        color="success"
                        disabled={busy}
                        onClick={() => {
                          setResumeDate("")
                          setResumeOpen(true)
                        }}
                      >
                        Gửi thông báo ăn bán trú trở lại
                      </Button>
                    )}
                  </div>
                )}
              </div>

              <dl className={styles.pauseFacts}>
                <div>
                  <dt>Tạm dừng từ ngày</dt>
                  <dd>{dayText(pause.fromDate)}</dd>
                </div>
                <div>
                  <dt>Ăn bán trú trở lại từ</dt>
                  <dd>
                    {pause.resumeOn
                      ? dayText(pause.resumeOn)
                      : "Chưa có (nghỉ cho đến khi gửi thông báo trở lại)"}
                  </dd>
                </div>
                <div>
                  <dt>Thông báo tạm dừng</dt>
                  <dd>
                    {pause.noticeSent
                      ? `Đã gửi lúc ${dateTimeText(pause.noticeSentAt)}`
                      : "Chưa gửi cho NCC khác và phụ huynh"}
                  </dd>
                </div>
                <div>
                  <dt>Thông báo ăn bán trú trở lại</dt>
                  <dd>
                    {pause.resumeNoticeSent
                      ? `Đã gửi lúc ${dateTimeText(pause.resumeNoticeSentAt)}`
                      : "Chưa gửi"}
                  </dd>
                </div>
              </dl>

              <p className={styles.hint}>
                Mọi ngày nghỉ bị khóa: thực đơn hiện &quot;Nghỉ bán trú&quot;,
                đơn hàng, mẻ nấu và phân bổ suất ăn bị hủy cho đến khi có ngày
                ăn bán trú trở lại.
              </p>
            </section>
          )}

          {showOpenOrders && (
            <section className={styles.card}>
              <div className={styles.sectionHead}>
                <h2 className={styles.sectionTitle}>
                  Đơn hàng còn mở ({data.openOrders.length})
                </h2>
              </div>
              <p className={styles.hint}>
                Đơn giao đến hết {dayText(data.effectiveOn)} vẫn giao bình
                thường; đơn giao sau ngày này sẽ bị hủy khi hợp đồng kết thúc.
              </p>
              <div className={styles.orderTableWrap}>
                <table className={styles.orderTable}>
                  <thead>
                    <tr>
                      <th>Mã đơn</th>
                      <th>Ngày giao</th>
                      <th>Trạng thái</th>
                      <th>Xử lý sau kết thúc</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.openOrders.map(order => (
                      <tr key={order.id}>
                        <td>
                          <strong>{order.requestNo}</strong>
                        </td>
                        <td>{dayText(order.deliveryDate)}</td>
                        <td>{ORDER_STATUS[order.status] || order.status}</td>
                        <td>
                          <Chip
                            size="small"
                            variant="outlined"
                            color={order.afterEffective ? "error" : "success"}
                            label={
                              order.afterEffective
                                ? "Sẽ bị hủy"
                                : "Vẫn giao bình thường"
                            }
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}
        </div>
      )}

      {data.affected && (
        <ReplacementTable
          data={data}
          canEdit={canMap && data.status === "COMPLETED"}
          onSaved={next => setData(next)}
        />
      )}

      {side === "SCHOOL" && pending && data.suggestions?.length > 0 && (
        <section className={styles.card}>
          <div className={styles.sectionHead}>
            <div>
              <h2 className={styles.sectionTitle}>
                Nhà cung cấp có thể thay thế
              </h2>
              <p className={styles.hint}>
                Các nhà cung cấp đang hoạt động có nhiều nguyên liệu giống hoặc
                cùng nhóm với nguyên liệu bị ảnh hưởng. Bạn có thể liên kết
                trước hoặc sau khi hợp đồng này kết thúc; bảng chọn nguyên liệu
                thay thế sẽ mở sau khi hợp đồng chuyển sang trạng thái Đã kết
                thúc.
              </p>
            </div>
            {role === ROLES.SCHOOL_MANAGEMENT_BOARD && (
              <Button
                component={Link}
                to={ROUTER.SCHOOL_SUPPLIERS}
                variant="outlined"
                size="small"
                endIcon={<ExternalLink size={14} />}
                className={styles.headerActionLink}
              >
                Mở danh sách nhà cung cấp
              </Button>
            )}
          </div>

          <div className={styles.suggestionsGrid}>
            {data.suggestions.map(item => (
              <div key={item.supplierId} className={styles.suggestionCard}>
                <strong>{item.supplierName}</strong>
                <div className={styles.suggestionChips}>
                  <Chip
                    size="small"
                    variant="outlined"
                    color="primary"
                    label={`Trùng tên: ${item.matchedCount}/${item.total}`}
                  />
                  {item.similarCount > 0 && (
                    <Chip
                      size="small"
                      variant="outlined"
                      label={`Cùng nhóm: ${item.similarCount}`}
                    />
                  )}
                  {item.sameProvince && (
                    <Chip size="small" variant="outlined" label="Cùng tỉnh" />
                  )}
                  <Chip
                    size="small"
                    variant="outlined"
                    color={item.validCertification ? "success" : "warning"}
                    label={
                      item.validCertification
                        ? "Có chứng nhận ATTP còn hạn"
                        : "Chưa có chứng nhận ATTP còn hạn"
                    }
                  />
                </div>
                {item.missing.length > 0 && (
                  <MissingIngredients names={item.missing} />
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {data.outcome && (
        <TerminationOutcome outcome={data.outcome} supplierName={partner} />
      )}

      {pause && (
        <Dialog
          open={resumeOpen}
          onClose={() => !busy && setResumeOpen(false)}
          maxWidth="xs"
          fullWidth
        >
          <DialogTitle>Gửi thông báo ăn bán trú trở lại</DialogTitle>
          <DialogContent>
            <p>
              Chọn ngày học sinh ăn bán trú trở lại bình thường. Thông báo gửi
              một lần cho nhà cung cấp khác và phụ huynh, không sửa lại được.
            </p>
            <TextField
              type="date"
              fullWidth
              required
              label="Ngày ăn bán trú trở lại"
              value={resumeDate}
              onChange={event => setResumeDate(event.target.value)}
              disabled={busy}
              slotProps={{
                inputLabel: { shrink: true },
                htmlInput: {
                  min: dayjs().add(1, "day").format("YYYY-MM-DD"),
                },
              }}
              helperText="Phải là ngày học, từ ngày mai trở đi. Từ ngày này thực đơn và đơn hàng dùng lại bình thường."
            />
          </DialogContent>
          <DialogActions>
            <Button disabled={busy} onClick={() => setResumeOpen(false)}>
              Quay lại
            </Button>
            <Button
              variant="contained"
              disabled={busy || !resumeDate}
              onClick={async () => {
                setBusy(true)
                try {
                  await MealPauseService.sendResume(pause.id, resumeDate)
                  resetMealPauses()
                  notice({
                    msg: "Đã gửi thông báo ăn bán trú trở lại",
                    isSuccess: true,
                  })
                  setResumeOpen(false)
                  await load()
                } catch {
                  // Lỗi đã được thông báo chung.
                } finally {
                  setBusy(false)
                }
              }}
            >
              Gửi thông báo
            </Button>
          </DialogActions>
        </Dialog>
      )}

      {pause && (
        <Dialog
          open={confirmNotice}
          onClose={() => !busy && setConfirmNotice(false)}
          maxWidth="sm"
          fullWidth
        >
          <DialogTitle>Gửi thông báo tạm dừng bán trú?</DialogTitle>
          <DialogContent>
            <p>
              Thông báo gửi một lần, theo mẫu cố định, qua email và cảnh báo ở
              trang đầu.
            </p>
            <strong>Nhà cung cấp khác đang hợp tác với trường</strong>
            {(pause.preview?.supplier || []).map(line => (
              <p key={line}>{line}</p>
            ))}
            <strong>Phụ huynh (Ban đại diện phụ huynh)</strong>
            {(pause.preview?.parent || []).map(line => (
              <p key={line}>{line}</p>
            ))}
          </DialogContent>
          <DialogActions>
            <Button disabled={busy} onClick={() => setConfirmNotice(false)}>
              Quay lại
            </Button>
            <Button
              variant="contained"
              disabled={busy}
              onClick={async () => {
                setBusy(true)
                try {
                  await MealPauseService.sendNotice(pause.id)
                  resetMealPauses()
                  notice({
                    msg: "Đã gửi thông báo tạm dừng bán trú",
                    isSuccess: true,
                  })
                  setConfirmNotice(false)
                  await load()
                } catch {
                  // Lỗi đã được thông báo chung.
                } finally {
                  setBusy(false)
                }
              }}
            >
              Gửi thông báo
            </Button>
          </DialogActions>
        </Dialog>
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

TerminationDetail.propTypes = {
  id: PropTypes.string.isRequired,
  side: PropTypes.oneOf(["SCHOOL", "SUPPLIER"]).isRequired,
  basePath: PropTypes.string.isRequired,
  role: PropTypes.string,
  canWrite: PropTypes.bool,
  canMap: PropTypes.bool,
}

export default TerminationDetail
