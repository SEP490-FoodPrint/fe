import React, { useEffect, useRef, useState } from "react"
import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  FormControlLabel,
  Skeleton,
  Switch,
} from "@mui/material"
import { CalendarClock, CalendarCheck, Lock, Truck } from "lucide-react"
import notice from "src/components/Notice"
import SchoolService from "src/services/SchoolService"
import { PageTitleBar } from "src/components/ListToolbar"
import optionStyles from "../CookingMode/component/CookingModeOptions.module.scss"
import {
  BATCH1_ORDER_MODES,
  WEEKLY_LOCKED_HINT,
  autoSendDescription,
  autoSendLabel,
  batch1OrderModeLabel,
} from "./batch1OrderModeConfig"
import "../CookingMode/style.scss"

const ICONS = {
  WEEKLY_AUTO: CalendarClock,
  DAILY_MANUAL: CalendarCheck,
}

const errorMessage = (failure, fallback) =>
  failure?.response?.data?.message || fallback

const fromResponse = data => ({
  mode: data.batch1OrderMode,
  autoSend: Boolean(data.supplyAutoSend),
  // Bật nhập tự động nhưng BGH chưa đặt đủ mốc: hệ thống chưa tự gửi được đợt tương ứng.
  missingMilestones: Array.isArray(data.autoSendMissingMilestones)
    ? data.autoSendMissingMilestones
    : [],
})

/**
 * BGH chọn cách nhập hàng Đợt 1 đồ tươi (tự động theo tuần hoặc xác nhận từng ngày) và bật/tắt
 * "Nhập tự động" (specs/batch1-auto-send). Trường có bữa sáng bị khóa lựa chọn theo tuần.
 */
function Batch1OrderMode() {
  const [saved, setSaved] = useState(null)
  const [selected, setSelected] = useState(null)
  const [weeklyLocked, setWeeklyLocked] = useState(false)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState("")
  const [retry, setRetry] = useState(0)
  const [confirmOpen, setConfirmOpen] = useState(false)
  const savingRef = useRef(false)

  useEffect(() => {
    let active = true
    setLoading(true)
    setError("")
    SchoolService.getBatch1OrderMode()
      .then(response => {
        if (!active) return
        setSaved(fromResponse(response.data))
        setSelected(fromResponse(response.data))
        setWeeklyLocked(Boolean(response.data.weeklyLocked))
      })
      .catch(failure => {
        if (active) setError(errorMessage(failure, "Không thể tải cấu hình nhập hàng Đợt 1."))
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [retry])

  const modeChanged = Boolean(saved && selected && selected.mode !== saved.mode)
  const autoChanged = Boolean(saved && selected && selected.autoSend !== saved.autoSend)
  const changed = modeChanged || autoChanged

  const save = async () => {
    if (savingRef.current || !changed) return
    savingRef.current = true
    setSaving(true)
    try {
      const response = await SchoolService.updateBatch1OrderMode({
        ...(modeChanged ? { batch1OrderMode: selected.mode } : {}),
        ...(autoChanged ? { supplyAutoSend: selected.autoSend } : {}),
      })
      setSaved(fromResponse(response.data))
      setSelected(fromResponse(response.data))
      setWeeklyLocked(Boolean(response.data.weeklyLocked))
      setConfirmOpen(false)
      notice({ msg: "Đã lưu cấu hình nhập hàng" })
    } catch (failure) {
      notice({
        msg: "Không thể lưu cấu hình nhập hàng",
        desc: failure?.response?.data?.message,
        isSuccess: false,
      })
    } finally {
      savingRef.current = false
      setSaving(false)
    }
  }

  return (
    <div className="cooking-mode-page">
      <PageTitleBar icon={<Truck size={20} />} title="Nhập hàng Đợt 1" />

      {loading && <Skeleton variant="rounded" height={300} />}
      {!loading && error && (
        <Alert
          severity="error"
          action={
            <Button color="inherit" onClick={() => setRetry(value => value + 1)}>
              Thử lại
            </Button>
          }
        >
          {error}
        </Alert>
      )}
      {!loading && !error && saved && selected && (
        <>
          <p className="cooking-mode-page__status" aria-live="polite">
            <span aria-hidden="true" />
            Đang áp dụng: <strong>{batch1OrderModeLabel(saved.mode)}</strong> · Nhập
            tự động: <strong>{autoSendLabel(saved.autoSend)}</strong>
          </p>

          {saved.missingMilestones.length > 0 && (
            <Alert severity="warning">
              Nhập tự động đang bật nhưng chưa đặt đủ mốc nên hệ thống chưa tự gửi được đơn.
              Cần đặt: <strong>{saved.missingMilestones.join(", ")}</strong> ở màn cấu hình
              mốc thời gian.
            </Alert>
          )}

          {weeklyLocked && (
            <Alert severity="info" icon={<Lock size={18} />}>
              {WEEKLY_LOCKED_HINT}
            </Alert>
          )}

          <fieldset className={optionStyles.options} disabled={saving}>
            <legend className={optionStyles.srOnly}>Chọn cách nhập hàng Đợt 1</legend>
            {BATCH1_ORDER_MODES.map(({ value: option, label, description }) => {
              const Icon = ICONS[option]
              const locked = weeklyLocked && option === "WEEKLY_AUTO"
              return (
                <label
                  key={option}
                  className={`${optionStyles.option} ${selected.mode === option ? optionStyles.selected : ""} ${saving || locked ? optionStyles.disabled : ""}`}
                >
                  <input
                    type="radio"
                    name="batch1OrderMode"
                    value={option}
                    checked={selected.mode === option}
                    disabled={locked}
                    onChange={() => setSelected(current => ({ ...current, mode: option }))}
                  />
                  <span className={optionStyles.icon}>
                    {locked ? <Lock size={20} /> : <Icon size={20} />}
                  </span>
                  <span className={optionStyles.content}>
                    <strong className={optionStyles.label}>{label}</strong>
                    <span className={optionStyles.description}>
                      {locked ? WEEKLY_LOCKED_HINT : description}
                    </span>
                  </span>
                </label>
              )
            })}
          </fieldset>

          <div className={optionStyles.option}>
            <FormControlLabel
              control={
                <Switch
                  checked={selected.autoSend}
                  disabled={saving}
                  onChange={event =>
                    setSelected(current => ({ ...current, autoSend: event.target.checked }))
                  }
                />
              }
              label={<strong className={optionStyles.label}>Nhập tự động</strong>}
            />
            <span className={optionStyles.description}>
              {autoSendDescription(selected.mode, selected.autoSend)}
            </span>
          </div>

          <div className="cooking-mode-page__footer">
            <span className="cooking-mode-page__hint">
              Áp dụng cho các ngày chưa có đơn Đợt 1. Yêu cầu theo tuần đã tạo vẫn
              giao đến hết tuần đó.
            </span>
            <Button
              variant="contained"
              disableElevation
              disabled={saving || !changed}
              onClick={() => setConfirmOpen(true)}
            >
              {saving ? "Đang lưu..." : "Lưu cấu hình"}
            </Button>
          </div>

          <Dialog
            open={confirmOpen}
            onClose={() => !saving && setConfirmOpen(false)}
            maxWidth="xs"
            fullWidth
          >
            <DialogTitle>Lưu cấu hình nhập hàng</DialogTitle>
            <DialogContent>
              <DialogContentText component="div">
                {modeChanged && (
                  <p>
                    Đổi cách nhập Đợt 1 từ <strong>{batch1OrderModeLabel(saved.mode)}</strong>{" "}
                    sang <strong>{batch1OrderModeLabel(selected.mode)}</strong>. Các ngày đã
                    có đơn Đợt 1 hoặc thuộc yêu cầu tuần đã tạo không thay đổi.
                  </p>
                )}
                {autoChanged && (
                  <p>
                    {selected.autoSend ? "Bật" : "Tắt"} nhập tự động.{" "}
                    {autoSendDescription(selected.mode, selected.autoSend)}
                  </p>
                )}
              </DialogContentText>
            </DialogContent>
            <DialogActions>
              <Button disabled={saving} onClick={() => setConfirmOpen(false)}>
                Hủy
              </Button>
              <Button variant="contained" disableElevation disabled={saving} onClick={save}>
                {saving ? "Đang lưu..." : "Xác nhận"}
              </Button>
            </DialogActions>
          </Dialog>
        </>
      )}
    </div>
  )
}

export default Batch1OrderMode
