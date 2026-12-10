import React, { useCallback, useEffect, useRef, useState } from "react"
import { Alert, Button, Skeleton } from "@mui/material"
import { Link2 } from "lucide-react"
import notice from "src/components/Notice"
import { PageTitleBar } from "src/components/ListToolbar"
import SchoolBlockchainPolicyService from "src/services/SchoolBlockchainPolicyService"
import PolicyChangeDialog from "./component/PolicyChangeDialog"
import PolicyChangeRow from "./component/PolicyChangeRow"
import { dmy } from "./component/policyFormat"
import "./style.scss"

const loadError = error =>
  error.status === 403
    ? "Tài khoản không có quyền xem chính sách blockchain của trường."
    : error.message || "Không tải được chính sách blockchain."

/**
 * Bật/tắt ghi blockchain của trường (be/specs/school-blockchain-policy, BC-08).
 * Quản trị trường đặt lịch, có hiệu lực từ thứ Hai tuần sau; Ban Giám hiệu chỉ xem.
 */
export default function BlockchainPolicy() {
  const [state, setState] = useState({ loading: true, data: null, error: "" })
  const [dialogOpen, setDialogOpen] = useState(false)
  const [saving, setSaving] = useState(false)
  const request = useRef(null)

  const load = useCallback(async () => {
    request.current?.abort()
    const controller = new AbortController()
    request.current = controller
    setState(current => ({ ...current, loading: !current.data, error: "" }))
    try {
      const data = await SchoolBlockchainPolicyService.getMine({ signal: controller.signal })
      setState({ loading: false, data, error: "" })
    } catch (error) {
      if (!controller.signal.aborted) setState({ loading: false, data: null, error: loadError(error) })
    }
  }, [])

  useEffect(() => {
    load()
    return () => request.current?.abort()
  }, [load])

  const { loading, data, error } = state
  const current = data?.current
  const scheduled = data?.scheduled
  const target = current ? !current.enabled : true
  const blocked = !target && Boolean(data?.offBlockedReason)

  const requestChange = async reason => {
    setSaving(true)
    try {
      await SchoolBlockchainPolicyService.requestChange({ enabled: target, reason })
      setDialogOpen(false)
      notice({ msg: `Đã đặt lịch ${target ? "bật" : "tắt"} blockchain từ ${dmy(data.nextEffectiveFrom)}` })
      await load()
    } catch (failure) {
      notice({ msg: "Không đặt được lịch", desc: failure.message, isSuccess: false })
    } finally {
      setSaving(false)
    }
  }

  const cancelScheduled = async () => {
    setSaving(true)
    try {
      await SchoolBlockchainPolicyService.cancelChange(scheduled.id)
      notice({ msg: "Đã huỷ lịch đổi" })
      await load()
    } catch (failure) {
      notice({ msg: "Không huỷ được lịch", desc: failure.message, isSuccess: false })
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="blockchain-policy">
      <PageTitleBar icon={<Link2 size={20} />} title="Ghi blockchain" />

      {loading && <Skeleton variant="rounded" height={240} />}
      {!loading && error && (
        <Alert
          severity="error"
          action={
            <Button color="inherit" onClick={load}>
              Thử lại
            </Button>
          }
        >
          {error}
        </Alert>
      )}
      {!loading && data && (
        <>
          {!data.systemEnabled && (
            <Alert severity="info" variant="outlined">
              Hệ thống đang tạm dừng ghi blockchain cho mọi trường. Lựa chọn của trường áp dụng khi hệ thống bật lại.
            </Alert>
          )}

          <section className="blockchain-policy__card">
            <p className="blockchain-policy__status" aria-live="polite">
              <span
                aria-hidden="true"
                className={current.enabled ? "blockchain-policy__dot--on" : "blockchain-policy__dot--off"}
              />
              {current.enabled ? "Trường đang ghi bằng chứng lên blockchain" : "Trường đang không ghi blockchain"}
            </p>
            <p className="blockchain-policy__since">
              {current.isDefault ? "Mặc định từ khi dùng hệ thống" : `Từ ${dmy(current.since)}`}
            </p>

            {scheduled && (
              <div className="blockchain-policy__scheduled">
                <div>
                  <strong>
                    Từ thứ Hai {dmy(scheduled.effectiveFrom)} sẽ {scheduled.enabled ? "bật lại" : "tắt"} ghi blockchain
                  </strong>
                  <p>
                    {scheduled.reason} · {scheduled.requestedBy?.fullName}
                  </p>
                </div>
                {data.canManage && (
                  <Button color="inherit" disabled={saving} onClick={cancelScheduled}>
                    Huỷ lịch
                  </Button>
                )}
              </div>
            )}

            {data.canManage && !scheduled && (
              <div className="blockchain-policy__actions">
                {blocked && <span className="blockchain-policy__blocked">{data.offBlockedReason}</span>}
                <Button
                  variant={target ? "contained" : "outlined"}
                  color={target ? "primary" : "warning"}
                  disabled={saving || blocked}
                  onClick={() => setDialogOpen(true)}
                >
                  {target ? "Bật lại" : "Tắt"} từ {dmy(data.nextEffectiveFrom)}
                </Button>
              </div>
            )}
          </section>

          <section className="blockchain-policy__history">
            <h3>Lịch sử thay đổi</h3>
            {data.history.length === 0 ? (
              <p className="blockchain-policy__empty">Trường chưa đổi lần nào.</p>
            ) : (
              <ul>
                {data.history.map(change => (
                  <PolicyChangeRow key={change.id} change={change} />
                ))}
              </ul>
            )}
          </section>

          <PolicyChangeDialog
            open={dialogOpen}
            enabled={target}
            effectiveFrom={data.nextEffectiveFrom}
            saving={saving}
            onClose={() => setDialogOpen(false)}
            onConfirm={requestChange}
          />
        </>
      )}
    </div>
  )
}
