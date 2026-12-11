import React, { useEffect, useRef, useState } from "react"
import { Alert, Button, Card, CircularProgress } from "@mui/material"
import UserAvatar from "src/components/Common/UserAvatar"
import AuthField from "src/components/Auth/AuthField"
import FormErrors from "src/components/Auth/FormErrors"
import AuthService from "src/services/AuthService"
import { ROLE_LABELS } from "src/constants/roles"
import styles from "./ProfileForm.module.scss"

export default function ProfileForm({ user, onUpdated }) {
  const [values, setValues] = useState({ fullName: user.fullName || "", phone: user.phone || "" })
  const [errors, setErrors] = useState({})
  const [message, setMessage] = useState("")
  const [saved, setSaved] = useState(false)
  const [loading, setLoading] = useState(false)
  const [fetching, setFetching] = useState(true)
  const [loadError, setLoadError] = useState("")
  const [retry, setRetry] = useState(0)
  const locked = useRef(false)
  useEffect(() => {
    const controller = new AbortController()
    setFetching(true)
    setLoadError("")
    AuthService.getPersonalProfile({ signal: controller.signal }).then(profile => {
      if (controller.signal.aborted) return
      setValues({ fullName: profile.fullName || "", phone: profile.phone || "" })
      onUpdated(profile)
    }).catch(error => { if (!controller.signal.aborted) setLoadError(error.message || "Không tải được hồ sơ cá nhân.") })
      .finally(() => { if (!controller.signal.aborted) setFetching(false) })
    return () => controller.abort()
    // Loading is tied to the account ID; save operations update the same account in place.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user.id, retry])
  const dirty = values.fullName !== (user.fullName || "") || values.phone !== (user.phone || "")
  const submit = async event => {
    event.preventDefault()
    if (locked.current) return
    const next = {}
    if (!values.fullName.trim() || values.fullName.trim().length > 255) next["profile-full-name"] = "Nhập họ và tên, tối đa 255 ký tự."
    if (values.phone.trim().length > 30) next["profile-phone"] = "Số điện thoại tối đa 30 ký tự."
    setErrors(next)
    setMessage("")
    setSaved(false)
    if (Object.keys(next).length) return
    locked.current = true
    setLoading(true)
    try {
      const updated = await AuthService.updatePersonalProfile(values)
      onUpdated(updated)
      setValues({ fullName: updated.fullName, phone: updated.phone || "" })
      setSaved(true)
    } catch (error) { setMessage([404, 405].includes(error.response?.status) ? "Máy chủ chưa hỗ trợ cập nhật profile. Thay đổi của bạn chưa được lưu." : error.message || "Không thể lưu profile. Vui lòng thử lại.") }
    finally { locked.current = false; setLoading(false) }
  }
  return <section className={styles.page} aria-labelledby="personal-profile-title">
    <header className={styles.heading}>
      <div><h1 id="personal-profile-title">Profile</h1><p>Quản lý thông tin cá nhân và liên hệ của bạn.</p></div>
      {/* Vòng tải nằm ở tiêu đề để form không bị đẩy xuống khi dữ liệu về. */}
      {fetching && <CircularProgress size={24} aria-label="Đang tải profile" />}
    </header>
    <Card component="form" onSubmit={submit} noValidate variant="outlined" className={styles.card} aria-busy={loading || fetching}>
      <div className={styles.identity}><UserAvatar user={user} className={styles.avatar} /></div>
      <div className={styles.formBody}>
        <FormErrors errors={errors} message={message} />
        {loadError && <Alert severity="error" action={<Button onClick={() => setRetry(value => value + 1)}>Thử lại</Button>}>{loadError}</Alert>}
        {saved && <Alert severity="success" role="status">Đã lưu thông tin profile.</Alert>}
        {/* Nhóm sửa được ở trên, nhóm bị khóa ở dưới để người dùng phân biệt ngay. */}
        <div className={styles.fields}>
          <AuthField id="profile-full-name" label="Họ và tên" disabled={fetching || loading} required autoComplete="name" value={values.fullName} onChange={event => { setValues(previous => ({ ...previous, fullName: event.target.value })); setSaved(false) }} error={errors["profile-full-name"]} inputProps={{ maxLength: 255 }} />
          <AuthField id="profile-phone" label="Số điện thoại" disabled={fetching || loading} type="tel" autoComplete="tel" value={values.phone} onChange={event => { setValues(previous => ({ ...previous, phone: event.target.value })); setSaved(false) }} error={errors["profile-phone"]} inputProps={{ maxLength: 30 }} placeholder="Nhập số điện thoại" />
        </div>
        <div className={`${styles.fields} ${styles.locked}`}>
          <AuthField id="profile-role" label="Vai trò" value={ROLE_LABELS[user.roleCode] || ROLE_LABELS[user.role] || user.roleCode || user.role || ""} disabled inputProps={{ readOnly: true }} />
          <AuthField id="profile-organization" label="Đơn vị" value={user.schoolName || user.organizationName || ""} placeholder="Chưa có thông tin" disabled inputProps={{ readOnly: true }} />
          <AuthField id="profile-username" label="Tên đăng nhập" value={user.username || ""} disabled inputProps={{ readOnly: true }} hint="Tên đăng nhập không thể thay đổi." />
          <AuthField id="profile-email" label="Email tài khoản" type="email" value={user.email || ""} placeholder="Chưa có thông tin" disabled inputProps={{ readOnly: true }} />
        </div>
        <div className={styles.actions}><Button type="submit" variant="contained" disabled={loading || fetching || Boolean(loadError) || !dirty}>{loading ? <CircularProgress color="inherit" size={22} aria-label="Đang lưu profile" /> : "Lưu thay đổi"}</Button></div>
      </div>
    </Card>
  </section>
}
