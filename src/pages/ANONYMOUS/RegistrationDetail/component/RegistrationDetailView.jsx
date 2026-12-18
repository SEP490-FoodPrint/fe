import React, { useEffect, useState } from "react"
import { Alert, Button, Card, CircularProgress } from "@mui/material"
import { Link, Navigate } from "react-router-dom"
import EditOutlinedIcon from "@mui/icons-material/EditOutlined"
import RefreshOutlinedIcon from "@mui/icons-material/RefreshOutlined"
import RequestFields from "src/components/Registration/RequestFields"
import RequestStatus from "src/components/Registration/RequestStatus"
import DocumentPreviewGrid from "src/components/Registration/DocumentPreviewGrid"
import { formatRequestDate, requestCode } from "src/lib/registration"
import { getAuthRedirect } from "src/lib/utils"
import AuthService from "src/services/AuthService"
import ROUTER from "src/router/ROUTER"
import styles from "./RegistrationDetailView.module.scss"

const loadDocumentUrl = (document, options) => AuthService.getOnboardingDocument(document.id, options).then(link => link.url)
const value = text => typeof text === "string" && text.trim() ? text : "Chưa cung cấp"
const date = text => text ? formatRequestDate(text) : "Chưa cung cấp"

export default function RegistrationDetailView({ user, onUpdate }) {
  const [request, setRequest] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [retry, setRetry] = useState(0)
  useEffect(() => {
    const controller = new AbortController()
    setLoading(true)
    setError("")
    // Đọc lại cả hồ sơ lẫn tài khoản: khi hồ sơ vừa được duyệt, tài khoản đổi trạng thái và trang chuyển sang bảng điều khiển.
    Promise.all([AuthService.getOnboarding({ signal: controller.signal }), AuthService.getPersonalProfile({ signal: controller.signal })]).then(([application, updated]) => {
      if (controller.signal.aborted) return
      setRequest(application)
      onUpdate({ ...updated, registrationRequest: application ? { id: application.id, status: application.status, submittedAt: application.submittedAt, rejectionReason: application.rejectionReason } : null })
    }).catch(err => { if (!controller.signal.aborted) setError(err.message || "Không thể tải hồ sơ đăng ký.") })
      .finally(() => { if (!controller.signal.aborted) setLoading(false) })
    return () => controller.abort()
  }, [user.id, retry, onUpdate])

  if (request?.status === "APPROVED") return <Navigate to={getAuthRedirect(user)} replace />

  const heading = <div className={styles.heading}>
    <div><h1 id="registration-detail-title">Hồ sơ đăng ký</h1><span>Theo dõi và cập nhật thông tin đăng ký đơn vị của bạn.</span></div>
    <Button variant="outlined" startIcon={<RefreshOutlinedIcon />} onClick={() => setRetry(count => count + 1)} disabled={loading}>Làm mới</Button>
  </div>
  const errorAlert = error && <Alert severity="error" action={<Button onClick={() => setRetry(count => count + 1)}>Thử lại</Button>}>{error}</Alert>
  // Lần tải đầu hiện vòng xoay; khi bấm Làm mới thì giữ nguyên nội dung đang xem.
  if (!request) return <section className={styles.page} aria-labelledby="registration-detail-title" aria-busy={loading}>
    {heading}
    {errorAlert}
    {loading && <div className={styles.loading} role="status"><CircularProgress size={28} /><span>Đang tải hồ sơ…</span></div>}
  </section>

  const profile = request.profileData || {}
  const supplier = request.requestType === "SUPPLIER"
  const organizationLabel = supplier ? "nhà cung cấp" : "nhà trường"
  const documents = Array.isArray(request.documents) ? request.documents.filter(document => document?.id) : []
  const certifications = supplier && Array.isArray(profile.certifications) ? profile.certifications.filter(row => row && typeof row === "object") : []
  const groupedFields = new Set(supplier ? certifications.map((_, index) => `certificate_${index}`) : ["legalDocument"])
  const otherDocuments = documents.filter(document => !groupedFields.has(document.field))
  const editable = request.status === "REJECTED" && user.onboardingRequired

  return <section className={styles.page} aria-labelledby="registration-detail-title" aria-busy={loading}>
    {heading}
    {errorAlert}

    {/* Chỉ cảnh báo khi bị từ chối; trạng thái chờ duyệt đã thể hiện qua nhãn trạng thái. */}
    {request.status === "REJECTED" && <Alert severity="error" className={styles.rejected}
      action={editable ? <Button component={Link} to={ROUTER.REGISTRATION_PROFILE} color="inherit" startIcon={<EditOutlinedIcon />}>Chỉnh sửa</Button> : undefined}>
      <strong>Hồ sơ bị từ chối{request.reviewedAt ? ` ngày ${formatRequestDate(request.reviewedAt)}` : ""}</strong>
      <p>{request.rejectionReason || "Chưa có thông tin lý do từ chối."}</p>
      {editable && <p>Chọn Chỉnh sửa để cập nhật và gửi lại hồ sơ.</p>}
    </Alert>}

    <Card component="header" variant="outlined" className={styles.summary}>
      <div className={styles.titleRow}>
        <h2>{value(profile.name)}</h2>
        <RequestStatus status={request.status} variant="badge" />
      </div>
      <dl className={styles.metadata}>
        <div><dt>Mã hồ sơ</dt><dd>{requestCode(request.registrationID)}</dd></div>
        <div><dt>Loại đơn vị</dt><dd>{supplier ? "Nhà cung cấp" : "Nhà trường"}</dd></div>
        <div><dt>Ngày gửi</dt><dd><time dateTime={request.submittedAt || undefined}>{formatRequestDate(request.submittedAt, true)}</time></dd></div>
      </dl>
    </Card>

    <Card component="section" variant="outlined" className={styles.card} aria-labelledby="registration-organization-title">
      <h2 id="registration-organization-title">Thông tin {organizationLabel}</h2>
      {/* Tên đơn vị đã là tiêu đề của thẻ tóm tắt phía trên nên không lặp lại ở đây. */}
      <RequestFields columns={2} fields={[
        ...(supplier ? [{ label: "Mã số thuế", value: value(profile.taxCode) }] : []),
        { label: supplier ? "Email doanh nghiệp" : "Email liên hệ", value: value(profile.email) },
        { label: "Số điện thoại", value: value(profile.phone) },
        { label: "Phường / Xã", value: request.location?.name || "Chưa chọn" },
        { label: supplier ? "Địa chỉ kinh doanh" : "Địa chỉ trường", value: value(profile.address) },
      ]} />
    </Card>

    {supplier ? <Card component="section" variant="outlined" className={styles.card} aria-labelledby="registration-certifications-title">
      <div className={styles.cardHeading}>
        <h2 id="registration-certifications-title">Giấy phép & chứng nhận</h2>
        <p>Bấm vào tệp để xem trước.</p>
      </div>
      {!certifications.length ? <p className={styles.empty}>Chưa có giấy chứng nhận.</p>
        : certifications.map((row, index) => <section key={`${row.certificateNo || "certificate"}-${index}`} className={styles.certificate} aria-labelledby={`registration-certificate-${index}`}>
          <h3 id={`registration-certificate-${index}`}>Giấy chứng nhận {index + 1}</h3>
          <RequestFields columns={2} fields={[
            { label: "Loại giấy phép / chứng nhận", value: value(row.certificationType) },
            { label: "Số giấy phép / chứng nhận", value: value(row.certificateNo) },
            { label: "Ngày cấp", value: date(row.issuedDate) },
            { label: "Ngày hết hạn", value: date(row.expiryDate) },
          ]} />
          <DocumentPreviewGrid documents={documents.filter(document => document.field === `certificate_${index}`)} loadUrl={loadDocumentUrl} label={`Tệp của giấy chứng nhận ${index + 1}`} />
        </section>)}
    </Card> : <Card component="section" variant="outlined" className={styles.card} aria-labelledby="registration-legal-title">
      <div className={styles.cardHeading}>
        <h2 id="registration-legal-title">Tài liệu pháp lý nhà trường</h2>
        <p>Bấm vào tệp để xem trước.</p>
      </div>
      <DocumentPreviewGrid documents={documents.filter(document => document.field === "legalDocument")} loadUrl={loadDocumentUrl} label="Tài liệu pháp lý nhà trường" />
    </Card>}

    {otherDocuments.length > 0 && <Card component="section" variant="outlined" className={styles.card} aria-labelledby="registration-other-files-title">
      <h2 id="registration-other-files-title">Tệp đính kèm khác</h2>
      <DocumentPreviewGrid documents={otherDocuments} loadUrl={loadDocumentUrl} label="Tệp đính kèm khác" />
    </Card>}

    <footer className={styles.footer}>
      <p>Cập nhật lần cuối: {formatRequestDate(request.updatedAt, true)}</p>
    </footer>
  </section>
}
