import React, { useEffect, useRef, useState } from "react"
import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  Skeleton,
} from "@mui/material"
import { CalendarClock, CalendarCheck, Truck } from "lucide-react"
import notice from "src/components/Notice"
import SchoolService from "src/services/SchoolService"
import { PageTitleBar } from "src/components/ListToolbar"
import optionStyles from "../CookingMode/component/CookingModeOptions.module.scss"
import { BATCH1_ORDER_MODES, batch1OrderModeLabel } from "./batch1OrderModeConfig"
import "../CookingMode/style.scss"

const ICONS = {
  WEEKLY_AUTO: CalendarClock,
  DAILY_MANUAL: CalendarCheck,
}

const errorMessage = (failure, fallback) =>
  failure?.response?.data?.message || fallback

/** BGH chọn cách nhập hàng Đợt 1 đồ tươi: tự động theo tuần hoặc xác nhận từng ngày. */
function Batch1OrderMode() {
  const [saved, setSaved] = useState(null)
  const [selected, setSelected] = useState(null)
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
        setSaved(response.data.batch1OrderMode)
        setSelected(response.data.batch1OrderMode)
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

  const save = async () => {
    if (savingRef.current || !selected || selected === saved) return
    savingRef.current = true
    setSaving(true)
    try {
      const response = await SchoolService.updateBatch1OrderMode(selected)
      setSaved(response.data.batch1OrderMode)
      setSelected(response.data.batch1OrderMode)
      setConfirmOpen(false)
      notice({ msg: "Đã lưu cách nhập hàng Đợt 1" })
    } catch (failure) {
      notice({
        msg: "Không thể lưu cách nhập hàng Đợt 1",
        desc: failure?.response?.data?.message,
        isSuccess: false,
      })
    } finally {
      savingRef.current = false
      setSaving(false)
    }
  }

  const changed = Boolean(selected && selected !== saved)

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
      {!loading && !error && (
        <>
          <p className="cooking-mode-page__status" aria-live="polite">
            <span aria-hidden="true" />
            Đang áp dụng: <strong>{batch1OrderModeLabel(saved)}</strong>
          </p>

          <fieldset className={optionStyles.options} disabled={saving}>
            <legend className={optionStyles.srOnly}>Chọn cách nhập hàng Đợt 1</legend>
            {BATCH1_ORDER_MODES.map(({ value: option, label, description }) => {
              const Icon = ICONS[option]
              return (
                <label
                  key={option}
                  className={`${optionStyles.option} ${selected === option ? optionStyles.selected : ""} ${saving ? optionStyles.disabled : ""}`}
                >
                  <input
                    type="radio"
                    name="batch1OrderMode"
                    value={option}
                    checked={selected === option}
                    onChange={() => setSelected(option)}
                  />
                  <span className={optionStyles.icon}><Icon size={20} /></span>
                  <span className={optionStyles.content}>
                    <strong className={optionStyles.label}>{label}</strong>
                    <span className={optionStyles.description}>{description}</span>
                  </span>
                </label>
              )
            })}
          </fieldset>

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
            <DialogTitle>Đổi cách nhập hàng Đợt 1</DialogTitle>
            <DialogContent>
              <DialogContentText>
                Đổi từ <strong>{batch1OrderModeLabel(saved)}</strong> sang{" "}
                <strong>{batch1OrderModeLabel(selected)}</strong>. Các ngày đã có
                đơn Đợt 1 hoặc thuộc yêu cầu tuần đã tạo không thay đổi.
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
