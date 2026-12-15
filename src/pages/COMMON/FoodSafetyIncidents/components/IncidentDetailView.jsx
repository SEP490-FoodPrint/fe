import React, { useEffect, useRef, useState } from "react"
import PropTypes from "prop-types"
import { Link } from "react-router-dom"
import {
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
} from "@mui/material"
import {
  ArrowBackOutlined,
  AssignmentTurnedInOutlined,
  CancelOutlined,
  CheckOutlined,
  ChevronRight,
  ErrorOutlineOutlined,
  EventNoteOutlined,
  FactCheckOutlined,
  GavelOutlined,
  LockOutlined,
  ReplayOutlined,
  SendOutlined,
  WarningAmberOutlined,
} from "@mui/icons-material"
import {
  BellRing,
  Stethoscope,
  Utensils,
} from "lucide-react"
import notice from "src/components/Notice"
import ROUTER from "src/router/ROUTER"
import FoodSafetyIncidentService, {
  ACTOR_ORG_TYPE_LABELS,
  CANCELLATION_REASON_LABELS,
  extractApiError,
  formatCode,
  formatDateTimeVi,
  formatDateVi,
  getForwardingStatusMeta,
  getIncidentStatusMeta,
  INCIDENT_SOURCE_LABELS,
  INCIDENT_STATUS,
  PRELIMINARY_ASSESSMENT_LABELS,
  receiveReport,
} from "src/services/FoodSafetyIncidentService"
import { mealLabel } from "src/utils/schoolMeals"
import SupplierEnforcementService, {
  ENFORCEMENT_ACTION_TYPE,
  getActionTypeMeta,
  getDecisionStatusMeta,
  getExecutionStatusMeta,
} from "src/services/SupplierEnforcementService"
import IncidentStatusBadge from "./IncidentStatusBadge"
import {
  CancelIncidentDialog,
  ForwardIncidentDialog,
} from "./BghActionDialogs"
import TraceTreeView from "./TraceTreeView"
import FoodTraceSection from "./FoodTraceSection"
import EditSampleAssessmentsDialog from "./EditSampleAssessmentsDialog"
import RelatedSchoolsPanel from "./RelatedSchoolsPanel"
import TraceSnapshotSection from "./TraceSnapshotSection"
import InspectionsSection, {
  CloseIncidentDialog,
  PlanInspectionDialog,
  RecordInspectionResultDialog,
} from "./InspectionsSection"
import RequestEnforcementDialog from "./RequestEnforcementDialog"
import TruncatedText from "src/components/TruncatedText"
import { EvidenceAttachmentList } from "src/components/EvidenceFiles"
import styles from "../FoodSafetyIncidents.module.scss"

/** Timeline của cán bộ ATTP: chỉ các bước ATTP xử lý (nhãn chuẩn hóa D7). */
const AUTHORITY_STEPS = [
  { key: INCIDENT_STATUS.AUTHORITY_ACKNOWLEDGED, label: "ATTP đã tiếp nhận" },
  { key: INCIDENT_STATUS.UNDER_INSPECTION, label: "ATTP đang kiểm tra" },
  { key: INCIDENT_STATUS.INSPECTION_COMPLETED, label: "ATTP đã có kết quả kiểm tra" },
  { key: INCIDENT_STATUS.CLOSED, label: "ATTP đã đóng phiếu" },
]

const LIFECYCLE_STEPS = [
  { key: INCIDENT_STATUS.PENDING_SCHOOL_REVIEW, label: "Chờ nhà trường xác minh" },
  { key: INCIDENT_STATUS.SUBMITTED_TO_AUTHORITY, label: "Nhà trường đã chuyển, chờ ATTP tiếp nhận" },
  { key: INCIDENT_STATUS.AUTHORITY_ACKNOWLEDGED, label: "ATTP đã tiếp nhận" },
  { key: INCIDENT_STATUS.UNDER_INSPECTION, label: "ATTP đang kiểm tra" },
  { key: INCIDENT_STATUS.INSPECTION_COMPLETED, label: "ATTP đã có kết quả kiểm tra" },
  { key: INCIDENT_STATUS.CLOSED, label: "ATTP đã đóng phiếu" },
]

const ENFORCEMENT_BUTTON_STATUSES = new Set([
  INCIDENT_STATUS.AUTHORITY_ACKNOWLEDGED,
  INCIDENT_STATUS.UNDER_INSPECTION,
  INCIDENT_STATUS.INSPECTION_COMPLETED,
  INCIDENT_STATUS.CLOSED,
])

function IncidentDetailView({
  basePath,
  incident,
  loading,
  error,
  isAuthority,
  onReload,
}) {
  const [forwardOpen, setForwardOpen] = useState(false)
  const [cancelOpen, setCancelOpen] = useState(false)
  const [planOpen, setPlanOpen] = useState(false)
  const [recordingInspection, setRecordingInspection] = useState(null)
  const [editingTeam, setEditingTeam] = useState(null)
  const [closeOpen, setCloseOpen] = useState(false)
  const [enforceOpen, setEnforceOpen] = useState(false)
  const [receiving, setReceiving] = useState(false)

  const [enforcementActions, setEnforcementActions] = useState([])
  const [loadingEnforcements, setLoadingEnforcements] = useState(false)
  const [enforcementTick, setEnforcementTick] = useState(0)
  const [traceReloadTick, setTraceReloadTick] = useState(0)
  // v2.1 (E13): ATTP sửa xác nhận mẫu lưu khi phiếu đã có kết quả và backend cho phép (`editable`).
  const [assessmentsEditable, setAssessmentsEditable] = useState(false)
  const [editAssessmentsOpen, setEditAssessmentsOpen] = useState(false)

  // GĐ3 (Q4): Gợi ý cảnh báo các trường đang giữ lô tồn sau khi đình chỉ nguồn cung
  const [affectedStockPrompt, setAffectedStockPrompt] = useState(null)
  const [preselectedAlertSchoolIds, setPreselectedAlertSchoolIds] = useState([])
  const [autoOpenAlertTick, setAutoOpenAlertTick] = useState(0)
  const relatedSchoolsRef = useRef(null)

  const incidentId = incident?.id || ""
  const incidentStatus = incident?.status || ""

  useEffect(() => {
    if (
      !isAuthority ||
      !incidentId ||
      incidentStatus !== INCIDENT_STATUS.INSPECTION_COMPLETED
    ) {
      setAssessmentsEditable(false)
      return undefined
    }
    const controller = new AbortController()
    FoodSafetyIncidentService.getSampleAssessmentOptions(incidentId, controller.signal)
      .then(data => {
        if (!controller.signal.aborted) setAssessmentsEditable(Boolean(data?.editable))
      })
      .catch(() => {
        if (!controller.signal.aborted) setAssessmentsEditable(false)
      })
    return () => controller.abort()
  }, [isAuthority, incidentId, incidentStatus, traceReloadTick])

  useEffect(() => {
    if (!isAuthority || !incidentId) {
      setEnforcementActions([])
      return undefined
    }

    const controller = new AbortController()
    setLoadingEnforcements(true)
    SupplierEnforcementService.listActions(
      { incidentId, page: 1, limit: 50 },
      controller.signal,
    )
      .then(res => {
        if (!controller.signal.aborted) {
          setEnforcementActions(res.items || [])
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setEnforcementActions([])
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoadingEnforcements(false)
      })

    return () => controller.abort()
  }, [isAuthority, incidentId, enforcementTick])

  const handleReceive = async forwardingId => {
    if (!forwardingId || receiving) return
    setReceiving(true)
    try {
      await receiveReport(forwardingId)
      notice({ msg: "Đã tiếp nhận hồ sơ", isSuccess: true })
      onReload()
    } catch (err) {
      const parsed = extractApiError(err, "Không thể tiếp nhận hồ sơ lúc này.")
      notice({ msg: parsed.message, isSuccess: false })
      if (parsed.status === 409) onReload()
    } finally {
      setReceiving(false)
    }
  }

  const handleConflict = message => {
    notice({
      msg: message || "Hồ sơ vừa được cập nhật. Đang tải lại.",
      isSuccess: false,
    })
    onReload()
  }

  const handleJumpToAlertAffectedSchools = schoolsList => {
    const ids = (schoolsList || [])
      .map(s => s.schoolId || s.id)
      .filter(Boolean)
    setAffectedStockPrompt(null)
    if (ids.length > 0) {
      setPreselectedAlertSchoolIds(ids)
      setAutoOpenAlertTick(prev => prev + 1)
      setTimeout(() => {
        relatedSchoolsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" })
      }, 120)
    }
  }

  if (loading && !incident) {
    return (
      <div className={styles.page}>
        <div className={styles.pageHeader}>
          <div className={styles.headerLeft}>
            <Link to={basePath} className={styles.backBtn} aria-label="Quay lại danh sách">
              <ArrowBackOutlined />
            </Link>
            <h1 className={styles.pageTitle}>Chi tiết báo cáo ngộ độc</h1>
          </div>
        </div>
        <section className={styles.surface}>
          <div className={styles.skeletonStack}>
            {[0, 1, 2, 3].map(k => (
              <div key={k} className={styles.skeletonRow}>
                <div className={styles.skeletonBar} />
                <div className={styles.skeletonBar} />
                <div className={styles.skeletonBar} />
                <div className={styles.skeletonBar} />
                <div className={styles.skeletonBar} />
                <div className={styles.skeletonBar} />
              </div>
            ))}
          </div>
        </section>
      </div>
    )
  }

  if (error || !incident) {
    return (
      <div className={styles.page}>
        <div className={styles.pageHeader}>
          <div className={styles.headerLeft}>
            <Link to={basePath} className={styles.backBtn} aria-label="Quay lại danh sách">
              <ArrowBackOutlined />
            </Link>
            <h1 className={styles.pageTitle}>Chi tiết báo cáo ngộ độc</h1>
          </div>
        </div>
        <section className={styles.surface}>
          <div className={styles.stateBox} role="alert">
            <div className={`${styles.stateIcon} ${styles.stateIconError}`}>
              <ErrorOutlineOutlined />
            </div>
            <p className={styles.stateTitle}>
              {error?.status === 404
                ? "Không tìm thấy báo cáo ngộ độc"
                : error?.status === 403
                  ? "Bạn không có quyền xem hồ sơ này"
                  : "Không thể tải chi tiết báo cáo ngộ độc"}
            </p>
            <p className={styles.stateDesc}>
              {error?.message || "Vui lòng kiểm tra lại đường dẫn hoặc thử tải lại."}
            </p>
            <div style={{ display: "flex", gap: 10, marginTop: 6 }}>
              <Button component={Link} to={basePath} variant="outlined" color="inherit">
                Về danh sách
              </Button>
              <Button
                type="button"
                variant="contained"
                color="primary"
                startIcon={<ReplayOutlined />}
                onClick={onReload}
              >
                Thử lại
              </Button>
            </div>
          </div>
        </section>
      </div>
    )
  }

  const isFullView = incident.view !== "REPORTER"
  const allowedActions = Array.isArray(incident.allowedActions)
    ? incident.allowedActions
    : []
  const canForward = allowedActions.includes("FORWARD")
  const canCancel = allowedActions.includes("CANCEL")
  const canPlanInspection = allowedActions.includes("PLAN_INSPECTION")
  const canRecordResult = allowedActions.includes("RECORD_INSPECTION_RESULT")
  const canUpdateTeam = allowedActions.includes("UPDATE_INSPECTION_TEAM")
  const canClose = allowedActions.includes("CLOSE")

  const pendingForwarding =
    isAuthority && incident.status === INCIDENT_STATUS.SUBMITTED_TO_AUTHORITY
      ? (Array.isArray(incident.forwardings) ? incident.forwardings : [])
          .filter(item => item?.id && item.status === "SENT")
          .sort((a, b) => Number(Boolean(a.receivedAt)) - Number(Boolean(b.receivedAt)))[0]
      : null
  const canRequestEnforcement =
    isAuthority && ENFORCEMENT_BUTTON_STATUSES.has(incident.status)

  const statusMeta = getIncidentStatusMeta(incident.status)
  const isCancelled = incident.status === INCIDENT_STATUS.CANCELLED_BY_SCHOOL
  const steps = isAuthority ? AUTHORITY_STEPS : LIFECYCLE_STEPS
  const currentStepIndex = steps.findIndex(
    step => step.key === incident.status,
  )

  const allocations = Array.isArray(incident.allocations)
    ? incident.allocations
    : []
  const attachments = Array.isArray(incident.attachments)
    ? incident.attachments
    : []
  const reportFiles = attachments.filter(item => item?.stage !== "SCHOOL_REVIEW")
  const schoolReviewFiles = attachments.filter(
    item => item?.stage === "SCHOOL_REVIEW",
  )
  const forwardings = Array.isArray(incident.forwardings)
    ? incident.forwardings
    : []
  const histories = Array.isArray(incident.statusHistories)
    ? incident.statusHistories
    : Array.isArray(incident.histories)
      ? incident.histories
      : []
  const inspections = Array.isArray(incident.inspections)
    ? incident.inspections
    : []
  const plannedInspection =
    inspections.find(item => item?.status === "PLANNED") || null

  const incidentClasses = Array.isArray(incident.classes) && incident.classes.length > 0
    ? incident.classes
    : incident.reportedClass
      ? [incident.reportedClass]
      : []
  const reportedClassesText =
    incidentClasses.length > 0
      ? incidentClasses.map(c => c.name || c.className || c.id).join(", ")
      : "—"

  const exposedPortionCount =
    incident.exposedPortionCount ??
    incident.potentialExposedPortionCount ??
    null

  return (
    <div className={styles.page}>
      {/* Top Bar */}
      <div className={styles.pageHeader}>
        <div className={styles.headerLeft}>
          <Link to={basePath} className={styles.backBtn} aria-label="Quay lại danh sách">
            <ArrowBackOutlined />
          </Link>
          <div className={styles.headingGroup}>
            <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
              <span className={styles.codeChip}>{formatCode(incident.code)}</span>
              <IncidentStatusBadge
                label={statusMeta.label}
                tone={statusMeta.tone}
              />
              {statusMeta.nextActor ? (
                <span className={styles.nextActorTag}>
                  Bước kế: {statusMeta.nextActor}
                </span>
              ) : null}
            </div>
            <TruncatedText component="h1" className={styles.pageTitle}>
              {incident.title || "Báo cáo ngộ độc"}
            </TruncatedText>
          </div>
        </div>

        <div className={styles.headerActions}>
          {pendingForwarding ? (
            <Button
              type="button"
              variant="contained"
              color="primary"
              startIcon={<AssignmentTurnedInOutlined />}
              disabled={receiving}
              onClick={() => handleReceive(pendingForwarding.id)}
            >
              {receiving ? "Đang tiếp nhận…" : "Tiếp nhận"}
            </Button>
          ) : null}
          {canForward ? (
            <Button
              type="button"
              variant="contained"
              color="primary"
              startIcon={<SendOutlined />}
              onClick={() => setForwardOpen(true)}
            >
              Xác minh &amp; chuyển ATTP
            </Button>
          ) : null}
          {canCancel ? (
            <Button
              type="button"
              variant="outlined"
              color="error"
              startIcon={<CancelOutlined />}
              onClick={() => setCancelOpen(true)}
            >
              Hủy hồ sơ
            </Button>
          ) : null}
          {canRecordResult && plannedInspection ? (
            <Button
              type="button"
              variant="contained"
              color="primary"
              startIcon={<FactCheckOutlined />}
              onClick={() => setRecordingInspection(plannedInspection)}
            >
              Ghi kết quả
            </Button>
          ) : null}
          {canPlanInspection ? (
            <Button
              type="button"
              variant="contained"
              color="primary"
              startIcon={<EventNoteOutlined />}
              onClick={() => setPlanOpen(true)}
            >
              Lập đoàn kiểm tra
            </Button>
          ) : null}
          {canClose ? (
            <Button
              type="button"
              variant="outlined"
              color="primary"
              startIcon={<LockOutlined />}
              onClick={() => setCloseOpen(true)}
            >
              Đóng hồ sơ
            </Button>
          ) : null}
          {canRequestEnforcement ? (
            <Button
              type="button"
              variant="outlined"
              color="warning"
              startIcon={<GavelOutlined />}
              onClick={() => setEnforceOpen(true)}
            >
              Chế tài nguồn / NCC
            </Button>
          ) : null}
        </div>
      </div>

      {/* GĐ2 (D8): Thẻ tóm tắt mức ảnh hưởng song song 2 chỉ số */}
      <div className={styles.impactGrid} aria-label="Tóm tắt mức độ ảnh hưởng">
        <div className={`${styles.impactCard} ${styles.impactCardDanger}`}>
          <div className={`${styles.impactIcon} ${styles.impactIconDanger}`} aria-hidden="true">
            <Stethoscope size={20} />
          </div>
          <div className={styles.impactBody}>
            <span className={styles.impactLabel}>Số học sinh có triệu chứng</span>
            <div>
              <span className={styles.impactValue}>
                {incident.reportedSymptomaticCount != null
                  ? Number(incident.reportedSymptomaticCount).toLocaleString("vi-VN")
                  : "—"}
              </span>
              {incident.reportedSymptomaticCount != null ? (
                <span className={styles.impactUnit}>học sinh</span>
              ) : null}
            </div>
            <span className={styles.impactCaption}>
              Theo ghi nhận của người lập báo cáo sự cố
            </span>
          </div>
        </div>

        <div className={`${styles.impactCard} ${styles.impactCardInfo}`}>
          <div className={`${styles.impactIcon} ${styles.impactIconInfo}`} aria-hidden="true">
            <Utensils size={20} />
          </div>
          <div className={styles.impactBody}>
            <span className={styles.impactLabel}>Số suất ăn phơi nhiễm</span>
            <div>
              <span className={styles.impactValue}>
                {exposedPortionCount != null
                  ? Number(exposedPortionCount).toLocaleString("vi-VN")
                  : "—"}
              </span>
              {exposedPortionCount != null ? (
                <span className={styles.impactUnit}>suất ăn</span>
              ) : null}
            </div>
            <span className={styles.impactCaption}>
              Số suất ăn đã phân bổ theo mẻ nấu (không phải danh sách học sinh)
            </span>
          </div>
        </div>
      </div>

      {/* Overview Card + Lifecycle Stepper */}
      <section className={styles.surface}>
        {isCancelled ? (
          <div style={{ padding: "16px 24px", borderBottom: "1px solid #e8eeeb" }}>
            <div className={`${styles.banner} ${styles.bannerDanger}`}>
              <WarningAmberOutlined
                fontSize="small"
                sx={{ mt: "1px", flexShrink: 0 }}
              />
              <div>
                <strong>
                  Hồ sơ đã bị hủy tại trường —{" "}
                  {CANCELLATION_REASON_LABELS[incident.cancellationReason] ||
                    incident.cancellationReason ||
                    "Không rõ lý do"}
                </strong>
                {incident.cancellationNote ? (
                  <div style={{ marginTop: 4 }}>{incident.cancellationNote}</div>
                ) : null}
              </div>
            </div>
          </div>
        ) : (
          <div className={styles.stepperWrap} aria-label="Tiến độ xử lý hồ sơ">
            <ol className={styles.stepperList}>
              {steps.map((step, index) => {
                const isCompleted =
                  currentStepIndex > index ||
                  (incident.status === INCIDENT_STATUS.CLOSED &&
                    index === steps.length - 1)
                const isCurrent =
                  currentStepIndex === index &&
                  incident.status !== INCIDENT_STATUS.CLOSED

                return (
                  <li
                    key={step.key}
                    className={`${styles.stepItem} ${
                      isCompleted ? styles.stepCompleted : ""
                    } ${isCurrent ? styles.stepCurrent : ""}`}
                  >
                    <span className={styles.stepDot} aria-hidden="true">
                      {isCompleted ? (
                        <CheckOutlined sx={{ fontSize: 14 }} />
                      ) : (
                        index + 1
                      )}
                    </span>
                    <span className={styles.stepLabel}>{step.label}</span>
                  </li>
                )
              })}
            </ol>
          </div>
        )}

        <div className={styles.sectionBody}>
          <dl className={styles.metaGrid}>
            <div className={styles.metaRow}>
              <dt className={styles.metaLabel}>Nguồn báo cáo</dt>
              <TruncatedText component="dd" className={styles.metaValue}>
                {INCIDENT_SOURCE_LABELS[incident.source] || incident.source || "—"}
              </TruncatedText>
            </div>
            <div className={styles.metaRow}>
              <dt className={styles.metaLabel}>Thời điểm phát sinh</dt>
              <TruncatedText component="dd" className={styles.metaValue}>
                {formatDateTimeVi(incident.occurredAt)}
              </TruncatedText>
            </div>
            <div className={styles.metaRow}>
              <dt className={styles.metaLabel}>Các lớp liên quan</dt>
              <TruncatedText component="dd" className={styles.metaValue}>
                {reportedClassesText}
              </TruncatedText>
            </div>

            {isFullView ? (
              <>
                <div className={styles.metaRow}>
                  <dt className={styles.metaLabel}>Trường học</dt>
                  <TruncatedText component="dd" className={styles.metaValue}>
                    {incident.school?.name || "—"}
                  </TruncatedText>
                </div>
                <div className={styles.metaRow}>
                  <dt className={styles.metaLabel}>Người báo cáo</dt>
                  <TruncatedText component="dd" className={styles.metaValue}>
                    {incident.reportedBy?.fullName || "—"}
                  </TruncatedText>
                </div>
                <div className={styles.metaRow}>
                  <dt className={styles.metaLabel}>Nhận định sơ bộ</dt>
                  <TruncatedText component="dd" className={styles.metaValue}>
                    {incident.preliminaryAssessment
                      ? PRELIMINARY_ASSESSMENT_LABELS[
                          incident.preliminaryAssessment
                        ] || incident.preliminaryAssessment
                      : "Chưa có"}
                  </TruncatedText>
                </div>
                {!isAuthority ? (
                  <div className={styles.metaRow}>
                    <dt className={styles.metaLabel}>Đơn vị ATTP tiếp nhận</dt>
                    <TruncatedText component="dd" className={styles.metaValue}>
                      {incident.recipientUnit?.name || "Chưa chuyển"}
                    </TruncatedText>
                  </div>
                ) : null}
                {incident.reviewedBy ? (
                  <div className={styles.metaRow}>
                    <dt className={styles.metaLabel}>Người xác minh</dt>
                    <TruncatedText component="dd" className={styles.metaValue}>
                      {incident.reviewedBy.fullName}
                      {incident.reviewedAt
                        ? ` · ${formatDateTimeVi(incident.reviewedAt)}`
                        : ""}
                    </TruncatedText>
                  </div>
                ) : null}
                {incident.resolvedAt ? (
                  <div className={styles.metaRow}>
                    <dt className={styles.metaLabel}>Thời điểm đóng hồ sơ</dt>
                    <TruncatedText component="dd" className={styles.metaValue}>
                      {formatDateTimeVi(incident.resolvedAt)}
                    </TruncatedText>
                  </div>
                ) : null}
              </>
            ) : null}
          </dl>

          <div className={styles.dividerBlock}>
            <h2 className={styles.blockHeading}>Mô tả</h2>
            <p className={styles.proseText}>
              {incident.description || "—"}
            </p>
          </div>

          {incident.symptomDescription ? (
            <div className={styles.dividerBlock}>
              <h2 className={styles.blockHeading}>Triệu chứng</h2>
              <p className={styles.proseText}>{incident.symptomDescription}</p>
            </div>
          ) : null}

          {reportFiles.length > 0 ? (
            <div className={styles.dividerBlock}>
              <h2 className={styles.blockHeading}>Tệp chứng cứ gốc của phiếu</h2>
              <EvidenceAttachmentList attachments={reportFiles} />
            </div>
          ) : null}

          {isFullView && incident.preliminaryNote ? (
            <div className={styles.dividerBlock}>
              <h2 className={styles.blockHeading}>Ghi chú của trường</h2>
              <p className={styles.proseText}>{incident.preliminaryNote}</p>
            </div>
          ) : null}

          {/* Dữ liệu đính kèm SCHOOL_REVIEW cũ vẫn giữ hiển thị cho hồ sơ lịch sử */}
          {schoolReviewFiles.length > 0 ? (
            <div className={styles.dividerBlock}>
              <h2 className={styles.blockHeading}>Tệp xác minh cũ của trường</h2>
              <EvidenceAttachmentList attachments={schoolReviewFiles} />
            </div>
          ) : null}
        </div>
      </section>

            {/* v2.1 (E16–E19): Truy xuất thực phẩm theo kết quả kiểm tra, giống nhau cho mọi vai trò */}
      <FoodTraceSection
        incidentId={incident.id}
        reloadTick={traceReloadTick}
        canEditAssessments={assessmentsEditable}
        onEditAssessments={() => setEditAssessmentsOpen(true)}
      />

      <TraceTreeView incidentId={incident.id} reloadTick={traceReloadTick} />

      {/* GĐ2 (FR-208, FR-209, D12–D13): Trường liên đới & Gửi cảnh báo (chỉ ATTP) */}
      {isAuthority ? (
        <div ref={relatedSchoolsRef}>
          <RelatedSchoolsPanel
            incidentId={incident.id}
            incidentStatus={incident.status}
            preselectedSchoolIds={preselectedAlertSchoolIds}
            autoOpenAlertTick={autoOpenAlertTick}
            externalReloadTick={traceReloadTick}
          />
        </div>
      ) : null}

      {/* FULL-only: Bữa nghi ngờ / Suất ăn đã gắn lúc tạo phiếu (đã bỏ nút Gắn suất ăn thủ công - D5) */}
      {isFullView ? (
        <section className={styles.surface}>
          <div className={styles.sectionHeader}>
            <h2 className={styles.sectionTitle}>
              Bữa ăn nghi ngờ đã gắn lúc tạo phiếu ({allocations.length})
            </h2>
          </div>
          {allocations.length === 0 ? (
            <div className={styles.sectionBody}>
              <span className={styles.mutedText}>
                Chưa có bữa ăn nghi ngờ nào được gắn.
              </span>
            </div>
          ) : (
            <div className={styles.tableWrap}>
              <table className={styles.table} aria-label="Danh sách bữa ăn nghi ngờ">
                <thead>
                  <tr>
                    <th scope="col">Lớp</th>
                    <th scope="col">Ngày ăn</th>
                    <th scope="col">Bữa ăn</th>
                    <th scope="col">Trạng thái phát</th>
                  </tr>
                </thead>
                <tbody>
                  {allocations.map(alloc => (
                    <tr key={alloc.mealAllocationId}>
                      <td style={{ fontWeight: 600 }}>
                        {alloc.className || "—"}
                      </td>
                      <td className={styles.tabularNum}>
                        {formatDateVi(alloc.mealDate)}
                      </td>
                      <td>
                        {alloc.mealType
                          ? mealLabel(alloc.mealType, [], alloc.mealName)
                          : "—"}
                      </td>
                      <td>{alloc.status || "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {!isAuthority && forwardings.length > 0 ? (
            <div
              className={styles.sectionBody}
              style={{ borderTop: "1px solid #e8eeeb" }}
            >
              <h3 className={styles.blockHeading}>
                Chuyển tiếp ATTP ({forwardings.length})
              </h3>
              <div className={styles.tableWrap}>
                <table className={styles.table}>
                  <thead>
                    <tr>
                      <th scope="col">Đơn vị nhận</th>
                      <th scope="col">Trạng thái gửi</th>
                      <th scope="col">Phiên bản snapshot</th>
                      <th scope="col">Thời điểm gửi</th>
                    </tr>
                  </thead>
                  <tbody>
                    {forwardings.map((fw, idx) => {
                      const fwMeta = getForwardingStatusMeta(fw.status)
                      return (
                        <tr key={fw.id || idx}>
                          <td>
                            <TruncatedText style={{ maxWidth: 280 }}>
                              {fw.recipientOrganization || "—"}
                            </TruncatedText>
                          </td>
                          <td>
                            <IncidentStatusBadge
                              label={fwMeta.label}
                              tone={fwMeta.tone}
                            />
                          </td>
                          <td className={styles.tabularNum}>
                            {fw.traceSnapshotVersion != null
                              ? `v${fw.traceSnapshotVersion}`
                              : "—"}
                          </td>
                          <td className={styles.tabularNum}>
                            {formatDateTimeVi(fw.forwardedAt || fw.createdAt)}
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          ) : null}
        </section>
      ) : null}

      {/* FULL-only: Snapshot đối chiếu mã băm SHA-256 */}
      {isFullView ? (
        <TraceSnapshotSection
          incidentId={incident.id}
          traceSnapshots={incident.traceSnapshots}
          traceCompleteness={incident.traceCompleteness}
        />
      ) : null}

      {/* Inspections Section */}
      {inspections.length > 0 ? (
        <InspectionsSection
          inspections={inspections}
          canEditTeam={canUpdateTeam}
          onEditTeam={insp => setEditingTeam(insp)}
        />
      ) : null}

      {/* ATTP: Chế tài 3 nấc đã thực hiện / đề nghị cho hồ sơ */}
      {isAuthority && (enforcementActions.length > 0 || loadingEnforcements) ? (
        <section className={styles.surface}>
          <div className={styles.sectionHeader}>
            <h2 className={styles.sectionTitle}>
              Chế tài nguồn cung &amp; NCC ({enforcementActions.length})
            </h2>
            {canRequestEnforcement ? (
              <Button
                type="button"
                size="small"
                variant="outlined"
                color="warning"
                startIcon={<GavelOutlined />}
                onClick={() => setEnforceOpen(true)}
              >
                Thêm chế tài
              </Button>
            ) : null}
          </div>

          {loadingEnforcements && enforcementActions.length === 0 ? (
            <div className={styles.sectionBody}>
              <span className={styles.mutedText}>Đang tải...</span>
            </div>
          ) : (
            <div className={styles.tableWrap}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th scope="col">Đối tượng chế tài</th>
                    <th scope="col">Nấc &amp; loại chế tài</th>
                    <th scope="col">Quyết định</th>
                    <th scope="col">Thực thi</th>
                    <th scope="col">Thời điểm</th>
                    <th scope="col" className={styles.actionCell}>
                      Chi tiết
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {enforcementActions.map(act => {
                    const typeMeta = getActionTypeMeta(act.actionType)
                    const decMeta = getDecisionStatusMeta(act.decisionStatus)
                    const execMeta = getExecutionStatusMeta(act.executionStatus)
                    const actUrl = `${ROUTER.AUTHORITY_ENFORCEMENT_ACTIONS}/${act.id}`
                    const isSource =
                      act.actionType === ENFORCEMENT_ACTION_TYPE.SUSPEND_SOURCE ||
                      act.actionType === ENFORCEMENT_ACTION_TYPE.RESTORE_SOURCE

                    const sourceName =
                      act.sourceFacilityName || act.sourceFacility?.name || ""
                    return (
                      <tr key={act.id}>
                        <td style={{ fontWeight: 600 }}>
                          {isSource && sourceName ? (
                            <div>
                              <div>{sourceName}</div>
                              {act.supplier?.name ? (
                                <div className={styles.subline}>
                                  NCC: {act.supplier.name}
                                </div>
                              ) : null}
                            </div>
                          ) : (
                            <TruncatedText style={{ maxWidth: 240 }}>
                              {act.supplier?.name || "—"}
                            </TruncatedText>
                          )}
                        </td>
                        <td>
                          <IncidentStatusBadge
                            label={`${typeMeta.tierLabel ? `${typeMeta.tierLabel} · ` : ""}${typeMeta.shortLabel}`}
                            tone={typeMeta.tone}
                          />
                        </td>
                        <td>
                          <IncidentStatusBadge
                            label={decMeta.label}
                            tone={decMeta.tone}
                          />
                        </td>
                        <td>
                          <IncidentStatusBadge
                            label={execMeta.label}
                            tone={execMeta.tone}
                          />
                        </td>
                        <td className={styles.tabularNum}>
                          {formatDateTimeVi(act.createdAt)}
                        </td>
                        <td className={styles.actionCell}>
                          <Link to={actUrl} className={styles.detailLink}>
                            <span>Xem</span>
                            <ChevronRight fontSize="small" aria-hidden="true" />
                          </Link>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      ) : null}

      {/* History Timeline (D7: nhãn chuẩn hóa kèm tên người thực hiện, tổ chức & thời điểm) */}
      <section className={styles.surface}>
        <div className={styles.sectionHeader}>
          <h2 className={styles.sectionTitle}>Lịch sử trạng thái</h2>
        </div>
        <div className={styles.sectionBody}>
          {histories.length === 0 ? (
            <span className={styles.mutedText}>
              Chưa có lịch sử.
            </span>
          ) : (
            <ol className={styles.timeline}>
              {histories.map((entry, idx) => {
                const fromLabel = entry.fromStatus
                  ? getIncidentStatusMeta(entry.fromStatus).label
                  : "Khởi tạo phiếu"
                const toLabel = getIncidentStatusMeta(entry.toStatus).label
                const actorName = entry.actorName || entry.actor?.fullName || ""
                const actorOrgLabel =
                  ACTOR_ORG_TYPE_LABELS[entry.actorOrgType] || ""
                return (
                  <li key={entry.id || idx} className={styles.timelineItem}>
                    <div className={styles.timelineRail} aria-hidden="true">
                      <span className={styles.timelineDot} />
                      <span className={styles.timelineLine} />
                    </div>
                    <div className={styles.timelineContent}>
                      <div className={styles.timelineTop}>
                        <span className={styles.timelineStatusFlow}>
                          {fromLabel} → {toLabel}
                        </span>
                        <span className={styles.timelineTime}>
                          {formatDateTimeVi(entry.createdAt)}
                        </span>
                      </div>
                      {actorName || actorOrgLabel ? (
                        <span className={styles.mutedText}>
                          Thực hiện:{" "}
                          <strong>{actorName || "Hệ thống"}</strong>
                          {actorOrgLabel ? ` (${actorOrgLabel})` : ""}
                        </span>
                      ) : null}
                      {entry.note ? (
                        <p className={styles.proseText}>{entry.note}</p>
                      ) : null}
                    </div>
                  </li>
                )
              })}
            </ol>
          )}
        </div>
      </section>

      {/* Dialogs */}
      <ForwardIncidentDialog
        open={forwardOpen}
        incidentId={incident.id}
        onClose={() => setForwardOpen(false)}
        onConflict={handleConflict}
        onSuccess={() => {
          setForwardOpen(false)
          notice({
            msg: "Đã chuyển hồ sơ đến đơn vị ATTP",
            isSuccess: true,
          })
          onReload()
        }}
      />

      <CancelIncidentDialog
        open={cancelOpen}
        incidentId={incident.id}
        onClose={() => setCancelOpen(false)}
        onConflict={handleConflict}
        onSuccess={() => {
          setCancelOpen(false)
          notice({ msg: "Đã hủy báo cáo ngộ độc", isSuccess: true })
          onReload()
        }}
      />

      <PlanInspectionDialog
        open={planOpen || Boolean(editingTeam)}
        incidentId={incident.id}
        inspection={editingTeam}
        onClose={() => {
          setPlanOpen(false)
          setEditingTeam(null)
        }}
        onConflict={handleConflict}
        onSuccess={() => {
          notice({
            msg: editingTeam ? "Đã cập nhật đoàn kiểm tra" : "Đã lập đoàn kiểm tra",
            isSuccess: true,
          })
          setPlanOpen(false)
          setEditingTeam(null)
          onReload()
        }}
      />

      <RecordInspectionResultDialog
        open={Boolean(recordingInspection)}
        incidentId={incident.id}
        inspection={recordingInspection}
        onClose={() => setRecordingInspection(null)}
        onConflict={handleConflict}
        onSuccess={() => {
          setRecordingInspection(null)
          notice({ msg: "Đã lưu kết quả kiểm tra", isSuccess: true })
          setTraceReloadTick(prev => prev + 1)
          onReload()
        }}
      />

      <EditSampleAssessmentsDialog
        open={editAssessmentsOpen}
        incidentId={incident.id}
        onClose={() => setEditAssessmentsOpen(false)}
        onSuccess={() => {
          setEditAssessmentsOpen(false)
          notice({ msg: "Đã cập nhật xác nhận mẫu lưu", isSuccess: true })
          setTraceReloadTick(prev => prev + 1)
          onReload()
        }}
      />

      <CloseIncidentDialog
        open={closeOpen}
        incidentId={incident.id}
        onClose={() => setCloseOpen(false)}
        onConflict={handleConflict}
        onSuccess={() => {
          setCloseOpen(false)
          notice({ msg: "Đã đóng hồ sơ báo cáo ngộ độc", isSuccess: true })
          setTraceReloadTick(prev => prev + 1)
          onReload()
        }}
      />

      <RequestEnforcementDialog
        open={enforceOpen}
        incident={incident}
        onClose={() => setEnforceOpen(false)}
        onConflict={handleConflict}
        onSuccess={(created, actionType) => {
          setEnforceOpen(false)
          const meta = getActionTypeMeta(actionType)
          notice({
            msg: meta.immediate
              ? `Đã áp dụng ngay: ${meta.shortLabel}`
              : "Đã gửi đề nghị chế tài đến Quản trị hệ thống",
            isSuccess: true,
          })
          setEnforcementTick(prev => prev + 1)
          setTraceReloadTick(prev => prev + 1)
          onReload()

          // GĐ3 (Q4): Nếu đình chỉ nguồn cung trả về affectedSchoolsWithStock không rỗng -> gợi ý gửi cảnh báo
          const affected = Array.isArray(created?.affectedSchoolsWithStock)
            ? created.affectedSchoolsWithStock
            : []
          if (
            actionType === ENFORCEMENT_ACTION_TYPE.SUSPEND_SOURCE &&
            affected.length > 0
          ) {
            setAffectedStockPrompt({
              sourceFacilityName:
                created?.sourceFacilityName ||
                created?.sourceFacility?.name ||
                "Nguồn cung vừa đình chỉ",
              schools: affected,
            })
          }
        }}
      />

      {/* GĐ3 (Q4): Hộp thoại gợi ý cảnh báo các trường đang giữ lô tồn từ nguồn vừa đình chỉ */}
      <Dialog
        open={Boolean(affectedStockPrompt)}
        onClose={() => setAffectedStockPrompt(null)}
        maxWidth="sm"
        fullWidth
      >
        <DialogTitle sx={{ fontWeight: 700, fontSize: 18 }}>
          Phát hiện trường đang giữ lô tồn từ nguồn vừa đình chỉ
        </DialogTitle>
        <DialogContent dividers>
          <div className={styles.formStack}>
            <div className={`${styles.banner} ${styles.bannerWarning}`}>
              <WarningAmberOutlined fontSize="small" sx={{ mt: "1px", flexShrink: 0 }} />
              <span>
                Nguồn cung <strong>{affectedStockPrompt?.sourceFacilityName}</strong> đã
                bị đình chỉ trên toàn hệ thống. Hiện có{" "}
                <strong>{affectedStockPrompt?.schools?.length || 0} trường</strong> đang
                còn tồn kho nguyên liệu từ nguồn này. Hệ thống không tự gửi cảnh báo — bạn có muốn chuyển nhanh sang gửi cảnh báo cho các trường này không?
              </span>
            </div>

            <div className={styles.allocationPickList}>
              {(affectedStockPrompt?.schools || []).map(school => (
                <div
                  key={school.schoolId || school.id}
                  className={styles.treeItemRow}
                >
                  <div className={styles.treeItemTitle}>
                    <span>{school.schoolName || school.name || "Trường học"}</span>
                    {(school.lotCount ?? school.activeLotCount) != null ? (
                      <span className={styles.portionPill}>
                        {school.lotCount ?? school.activeLotCount} lô tồn
                      </span>
                    ) : null}
                  </div>
                  {Array.isArray(school.lots) && school.lots.length > 0 ? (
                    <div className={styles.treeItemMeta}>
                      Lô tồn:{" "}
                      {school.lots
                        .map(
                          l =>
                            `${l.lotCode || l.id}${l.ingredientName ? ` (${l.ingredientName})` : ""}`,
                        )
                        .join(", ")}
                    </div>
                  ) : null}
                </div>
              ))}
            </div>
          </div>
        </DialogContent>
        <DialogActions sx={{ px: 3, py: 2 }}>
          <Button
            type="button"
            variant="outlined"
            color="inherit"
            onClick={() => setAffectedStockPrompt(null)}
          >
            Để sau
          </Button>
          <Button
            type="button"
            variant="contained"
            color="warning"
            startIcon={<BellRing size={16} />}
            onClick={() =>
              handleJumpToAlertAffectedSchools(affectedStockPrompt?.schools)
            }
          >
            Chuyển nhanh sang gửi cảnh báo
          </Button>
        </DialogActions>
      </Dialog>
    </div>
  )
}

IncidentDetailView.propTypes = {
  basePath: PropTypes.string.isRequired,
  incident: PropTypes.object,
  loading: PropTypes.bool,
  error: PropTypes.object,
  isAuthority: PropTypes.bool,
  onReload: PropTypes.func.isRequired,
}

export default IncidentDetailView
