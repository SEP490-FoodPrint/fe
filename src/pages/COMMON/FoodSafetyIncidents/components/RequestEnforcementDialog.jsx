import React, { useEffect, useMemo, useState } from "react"
import PropTypes from "prop-types"
import {
  Button,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
} from "@mui/material"
import { InfoOutlined, WarningAmberOutlined } from "@mui/icons-material"
import FoodSafetyIncidentService, {
  CULPRIT_NODE_TYPE,
  formatDateTimeVi,
  INCIDENT_STATUS,
  SUPPLIER_FINDING,
} from "src/services/FoodSafetyIncidentService"
import SupplierEnforcementService, {
  ENFORCEMENT_ACTION_TYPE,
  ENFORCEMENT_ACTION_TYPE_META,
  extractApiError,
} from "src/services/SupplierEnforcementService"
import { extractCulpritCandidatesFromTree } from "./TraceTreeView"
import styles from "../FoodSafetyIncidents.module.scss"

const RESTRICT_ELIGIBLE_STATUSES = new Set([
  INCIDENT_STATUS.AUTHORITY_ACKNOWLEDGED,
  INCIDENT_STATUS.UNDER_INSPECTION,
  INCIDENT_STATUS.INSPECTION_COMPLETED,
])

const SOURCE_ACTION_TYPES = new Set([
  ENFORCEMENT_ACTION_TYPE.SUSPEND_SOURCE,
  ENFORCEMENT_ACTION_TYPE.RESTORE_SOURCE,
])

function normalizeCulpritItem(item, candidateMap) {
  if (!item) return null
  const nodeType = item.nodeType || item.type || ""
  const targetId =
    item.targetId ||
    item.sourceFacilityId ||
    item.supplierId ||
    item.ingredientLotId ||
    item.id ||
    ""
  if (!nodeType || !targetId) return null
  const matched = candidateMap.get(`${nodeType}:${targetId}`)
  return {
    nodeType,
    targetId,
    label:
      item.label ||
      item.sourceFacility?.name ||
      item.supplier?.name ||
      matched?.label ||
      targetId,
    supplierId:
      item.supplierId ||
      item.sourceFacility?.supplierId ||
      item.supplier?.id ||
      matched?.supplierId ||
      (nodeType === CULPRIT_NODE_TYPE.SUPPLIER ? targetId : ""),
    supplierName:
      item.supplierName ||
      item.supplier?.name ||
      matched?.supplierName ||
      "",
    suspended: Boolean(item.suspended ?? matched?.suspended),
  }
}

/**
 * GĐ3 (D14–D17): Chế tài 3 nấc:
 * - Nấc 1: SUSPEND_SOURCE / RESTORE_SOURCE — Cán bộ ATTP quyết định hiệu lực ngay (đích: SOURCE_FACILITY culprit)
 * - Nấc 2: PAUSE_INTAKE — Chờ System Admin duyệt (đích: SUPPLIER culprit)
 * - Nấc 3: LOCK_ACCOUNT — Chờ System Admin duyệt (đích: SUPPLIER culprit)
 * - RESTORE: Gỡ chế tài NCC — Chờ System Admin duyệt (đích: SUPPLIER culprit)
 */
function RequestEnforcementDialog({
  open,
  incident,
  onClose,
  onSuccess,
  onConflict,
}) {
  const incidentId = incident?.id || ""
  const canRestrict = RESTRICT_ELIGIBLE_STATUSES.has(incident?.status)

  const availableActionTypes = useMemo(() => {
    const types = []
    if (canRestrict) {
      types.push(ENFORCEMENT_ACTION_TYPE.SUSPEND_SOURCE)
    }
    types.push(ENFORCEMENT_ACTION_TYPE.RESTORE_SOURCE)
    if (canRestrict) {
      types.push(
        ENFORCEMENT_ACTION_TYPE.PAUSE_INTAKE,
        ENFORCEMENT_ACTION_TYPE.LOCK_ACCOUNT,
      )
    }
    types.push(ENFORCEMENT_ACTION_TYPE.RESTORE)
    return types
  }, [canRestrict])

  const [treeCandidates, setTreeCandidates] = useState([])
  const [treeCulprits, setTreeCulprits] = useState([])
  const [loadingTargets, setLoadingTargets] = useState(false)

  const [actionType, setActionType] = useState(availableActionTypes[0])
  const [targetId, setTargetId] = useState("")
  const [evidenceInspectionId, setEvidenceInspectionId] = useState("")
  const [reason, setReason] = useState("")
  const [fieldErrors, setFieldErrors] = useState({})
  const [submitError, setSubmitError] = useState("")
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    if (!open || !incidentId) return undefined
    setActionType(availableActionTypes[0])
    setTargetId("")
    setEvidenceInspectionId("")
    setReason("")
    setFieldErrors({})
    setSubmitError("")

    const controller = new AbortController()
    setLoadingTargets(true)
    FoodSafetyIncidentService.getTraceTree(incidentId, controller.signal)
      .then(data => {
        if (controller.signal.aborted) return
        const roots = Array.isArray(data?.nodes)
          ? data.nodes
          : Array.isArray(data?.roots)
            ? data.roots
            : Array.isArray(data?.tree)
              ? data.tree
              : Array.isArray(data)
                ? data
                : []
        setTreeCandidates(extractCulpritCandidatesFromTree(roots))
        setTreeCulprits(Array.isArray(data?.culprits) ? data.culprits : [])
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setTreeCandidates([])
          setTreeCulprits([])
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoadingTargets(false)
      })

    return () => controller.abort()
  }, [open, incidentId, availableActionTypes])

  const candidateMap = useMemo(() => {
    const map = new Map()
    treeCandidates.forEach(item => {
      map.set(`${item.nodeType}:${item.targetId}`, item)
    })
    return map
  }, [treeCandidates])

  const normalizedCulprits = useMemo(() => {
    const source =
      Array.isArray(incident?.culprits) && incident.culprits.length > 0
        ? incident.culprits
        : treeCulprits
    const seen = new Set()
    const list = []
    source.forEach(item => {
      const norm = normalizeCulpritItem(item, candidateMap)
      if (!norm) return
      const key = `${norm.nodeType}:${norm.targetId}`
      if (seen.has(key)) return
      seen.add(key)
      list.push(norm)
    })
    return list
  }, [incident?.culprits, treeCulprits, candidateMap])

  const isSourceAction = SOURCE_ACTION_TYPES.has(actionType)
  const requiredNodeType = isSourceAction
    ? CULPRIT_NODE_TYPE.SOURCE_FACILITY
    : CULPRIT_NODE_TYPE.SUPPLIER

  const eligibleTargets = useMemo(() => {
    return normalizedCulprits.filter(item => item.nodeType === requiredNodeType)
  }, [normalizedCulprits, requiredNodeType])

  // Auto-select single target when switching actionType
  useEffect(() => {
    if (eligibleTargets.length === 1) {
      setTargetId(eligibleTargets[0].targetId)
    } else if (!eligibleTargets.some(item => item.targetId === targetId)) {
      setTargetId("")
    }
  }, [eligibleTargets, targetId])

  const selectedTarget = useMemo(
    () => eligibleTargets.find(item => item.targetId === targetId) || null,
    [eligibleTargets, targetId],
  )

  const selectedSupplierId = isSourceAction
    ? selectedTarget?.supplierId || ""
    : targetId

  // Completed inspections containing AT_FAULT finding for the chosen supplierId (for LOCK_ACCOUNT)
  const eligibleEvidenceInspections = useMemo(() => {
    const inspections = Array.isArray(incident?.inspections)
      ? incident.inspections
      : []
    if (!selectedSupplierId) return []
    return inspections.filter(insp => {
      if (insp.status !== "COMPLETED") return false
      const findings = Array.isArray(insp.findings) ? insp.findings : []
      return findings.some(
        f =>
          (f.supplierId === selectedSupplierId ||
            f.supplier?.id === selectedSupplierId) &&
          f.finding === SUPPLIER_FINDING.AT_FAULT,
      )
    })
  }, [incident?.inspections, selectedSupplierId])

  useEffect(() => {
    if (actionType !== ENFORCEMENT_ACTION_TYPE.LOCK_ACCOUNT) {
      setEvidenceInspectionId("")
      return
    }
    const stillValid = eligibleEvidenceInspections.some(
      insp => insp.id === evidenceInspectionId,
    )
    if (!stillValid) {
      setEvidenceInspectionId(eligibleEvidenceInspections[0]?.id || "")
    }
  }, [actionType, eligibleEvidenceInspections, evidenceInspectionId])

  const selectedActionMeta = ENFORCEMENT_ACTION_TYPE_META[actionType]

  const validate = () => {
    const errors = {}
    if (!targetId) {
      errors.targetId = isSourceAction
        ? "Chọn nguồn cung đã được đánh dấu đỏ."
        : "Chọn nhà cung cấp đã được đánh dấu đỏ."
    }
    if (
      actionType === ENFORCEMENT_ACTION_TYPE.LOCK_ACCOUNT &&
      !evidenceInspectionId
    ) {
      errors.evidenceInspectionId = "Chọn đoàn kiểm tra có kết luận NCC vi phạm."
    }
    const trimmedReason = reason.trim()
    if (trimmedReason.length < 10) {
      errors.reason = "Lý do cần tối thiểu 10 ký tự."
    } else if (trimmedReason.length > 2000) {
      errors.reason = "Lý do tối đa 2000 ký tự."
    }
    return errors
  }

  const handleSubmit = async event => {
    event.preventDefault()
    if (submitting || !incidentId) return
    const errors = validate()
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors)
      return
    }

    const payload = {
      actionType,
      reason: reason.trim(),
    }

    if (isSourceAction) {
      payload.sourceFacilityId = targetId
      payload.supplierId = selectedSupplierId
    } else {
      payload.supplierId = targetId
    }

    if (actionType === ENFORCEMENT_ACTION_TYPE.LOCK_ACCOUNT) {
      payload.evidenceInspectionId = evidenceInspectionId
    }

    setSubmitting(true)
    setSubmitError("")
    setFieldErrors({})
    try {
      const created = await SupplierEnforcementService.requestEnforcement(
        incidentId,
        payload,
      )
      onSuccess(created, actionType)
    } catch (error) {
      const parsed = extractApiError(
        error,
        "Không thể thực hiện yêu cầu chế tài lúc này.",
      )
      if (parsed.status === 400 && Object.keys(parsed.fields).length > 0) {
        setFieldErrors(parsed.fields)
      }
      if (parsed.status === 409) {
        onConflict?.(parsed.message)
      }
      setSubmitError(parsed.message)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Dialog
      open={open}
      onClose={submitting ? undefined : onClose}
      maxWidth="md"
      fullWidth
    >
      <form onSubmit={handleSubmit} noValidate>
        <DialogTitle sx={{ fontWeight: 700, fontSize: 18 }}>
          Chế tài 3 nấc đối với nguồn cung &amp; nhà cung cấp
        </DialogTitle>
        <DialogContent dividers>
          <div className={styles.formStack}>
            <div className={`${styles.banner} ${styles.bannerInfo}`}>
              <InfoOutlined fontSize="small" sx={{ mt: "1px", flexShrink: 0 }} />
              <span>
                <strong>Quy tắc D15:</strong> Chỉ ra quyết định chế tài lên{" "}
                <strong>Nguồn cung</strong> (Nấc 1 — hiệu lực ngay) hoặc{" "}
                <strong>Nhà cung cấp</strong> (Nấc 2 &amp; 3 — System Admin duyệt) đã được{" "}
                <strong>đánh dấu đỏ (thủ phạm)</strong> trên cây truy xuất của hồ sơ này.
              </span>
            </div>

            {submitError ? (
              <div className={`${styles.banner} ${styles.bannerDanger}`} role="alert">
                <WarningAmberOutlined
                  fontSize="small"
                  sx={{ mt: "1px", flexShrink: 0 }}
                />
                <span>{submitError}</span>
              </div>
            ) : null}

            {/* Chọn nấc chế tài */}
            <div className={styles.fieldGroup}>
              <span className={styles.fieldLabel}>
                Chọn biện pháp chế tài
                <span className={styles.requiredMark}>*</span>
              </span>
              <div className={styles.tierCardGrid} role="radiogroup" aria-label="Loại chế tài">
                {availableActionTypes.map(type => {
                  const meta = ENFORCEMENT_ACTION_TYPE_META[type]
                  const active = actionType === type
                  const isDanger = meta.tone === "danger"
                  return (
                    <button
                      key={type}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      disabled={submitting}
                      onClick={() => {
                        setActionType(type)
                        setFieldErrors({})
                        setSubmitError("")
                      }}
                      className={`${styles.tierCard} ${
                        active
                          ? isDanger
                            ? styles.tierCardDangerActive
                            : styles.tierCardActive
                          : ""
                      }`}
                    >
                      <span
                        className={`${styles.tierTag} ${
                          meta.immediate ? styles.tierTagImmediate : ""
                        }`}
                      >
                        {meta.tierLabel}
                      </span>
                      <div>
                        <div className={styles.tierCardTitle}>{meta.label}</div>
                        <div className={styles.tierCardDesc}>{meta.description}</div>
                      </div>
                    </button>
                  )
                })}
              </div>
            </div>

            {/* Chọn đối tượng từ danh sách culprits đã đánh dấu đỏ */}
            <div className={styles.fieldGroup}>
              <label htmlFor="enforce-target" className={styles.fieldLabel}>
                {isSourceAction
                  ? "Nguồn cung bị đánh dấu đỏ"
                  : "Nhà cung cấp bị đánh dấu đỏ"}
                <span className={styles.requiredMark}>*</span>
              </label>

              {loadingTargets ? (
                <div className={styles.mutedText} style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <CircularProgress size={16} />
                  <span>Đang kiểm tra danh sách thủ phạm đã đánh dấu đỏ...</span>
                </div>
              ) : eligibleTargets.length === 0 ? (
                <div className={`${styles.banner} ${styles.bannerWarning}`}>
                  <WarningAmberOutlined fontSize="small" sx={{ mt: "1px", flexShrink: 0 }} />
                  <span>
                    {isSourceAction
                      ? "Chưa có Nguồn cung (SOURCE_FACILITY) nào được đánh dấu đỏ trên cây truy xuất của hồ sơ này. Hãy bấm \"Chỉnh sửa thủ phạm\" trên cây truy xuất để đánh dấu nguồn cung trước khi đình chỉ/gỡ đình chỉ."
                      : "Chưa có Nhà cung cấp (SUPPLIER) nào được đánh dấu đỏ trên cây truy xuất của hồ sơ này. Hãy bấm \"Chỉnh sửa thủ phạm\" trên cây truy xuất để đánh dấu nhà cung cấp trước khi đề nghị chế tài Nấc 2 hoặc Nấc 3."}
                  </span>
                </div>
              ) : (
                <select
                  id="enforce-target"
                  className={`${styles.selectInput} ${
                    fieldErrors.targetId ||
                    fieldErrors.supplierId ||
                    fieldErrors.sourceFacilityId
                      ? styles.inputError
                      : ""
                  }`}
                  style={{ width: "100%" }}
                  value={targetId}
                  onChange={e => {
                    setTargetId(e.target.value)
                    setFieldErrors(prev => ({
                      ...prev,
                      targetId: "",
                      supplierId: "",
                      sourceFacilityId: "",
                      evidenceInspectionId: "",
                    }))
                  }}
                  disabled={submitting}
                >
                  <option value="">
                    {isSourceAction
                      ? "Chọn nguồn cung đã đánh dấu đỏ"
                      : "Chọn nhà cung cấp đã đánh dấu đỏ"}
                  </option>
                  {eligibleTargets.map(item => (
                    <option key={item.targetId} value={item.targetId}>
                      {item.label}
                      {isSourceAction && item.supplierName
                        ? ` — NCC: ${item.supplierName}`
                        : ""}
                      {item.suspended ? " (Đang bị đình chỉ)" : ""}
                    </option>
                  ))}
                </select>
              )}

              {fieldErrors.targetId ||
              fieldErrors.supplierId ||
              fieldErrors.sourceFacilityId ? (
                <span className={styles.fieldError}>
                  {fieldErrors.targetId ||
                    fieldErrors.supplierId ||
                    fieldErrors.sourceFacilityId}
                </span>
              ) : null}
            </div>

            {actionType === ENFORCEMENT_ACTION_TYPE.LOCK_ACCOUNT ? (
              <div className={styles.fieldGroup}>
                <label htmlFor="enforce-evidence" className={styles.fieldLabel}>
                  Đoàn kiểm tra căn cứ
                  <span className={styles.requiredMark}>*</span>
                </label>
                <select
                  id="enforce-evidence"
                  className={`${styles.selectInput} ${
                    fieldErrors.evidenceInspectionId ? styles.inputError : ""
                  }`}
                  style={{ width: "100%" }}
                  value={evidenceInspectionId}
                  onChange={e => {
                    setEvidenceInspectionId(e.target.value)
                    setFieldErrors(prev => ({
                      ...prev,
                      evidenceInspectionId: "",
                    }))
                  }}
                  disabled={submitting || !selectedSupplierId}
                >
                  <option value="">
                    {!selectedSupplierId
                      ? "Chọn nhà cung cấp trước"
                      : eligibleEvidenceInspections.length === 0
                        ? "Chưa có đoàn kết luận NCC này vi phạm"
                        : "Chọn đoàn kiểm tra"}
                  </option>
                  {eligibleEvidenceInspections.map((insp, idx) => (
                    <option key={insp.id} value={insp.id}>
                      Đoàn kiểm tra #{idx + 1} · {formatDateTimeVi(insp.scheduledAt)}
                    </option>
                  ))}
                </select>
                {fieldErrors.evidenceInspectionId ? (
                  <span className={styles.fieldError}>
                    {fieldErrors.evidenceInspectionId}
                  </span>
                ) : null}
              </div>
            ) : null}

            <div className={styles.fieldGroup}>
              <label htmlFor="enforce-reason" className={styles.fieldLabel}>
                Lý do quyết định / đề nghị chế tài
                <span className={styles.requiredMark}>*</span>
              </label>
              <textarea
                id="enforce-reason"
                maxLength={2000}
                className={`${styles.textareaInput} ${
                  fieldErrors.reason ? styles.inputError : ""
                }`}
                placeholder={
                  isSourceAction
                    ? "VD: Nguồn cung cấp thịt có dấu hiệu nhiễm khuẩn theo kết quả kiểm tra sơ bộ."
                    : "VD: NCC giao thực phẩm không đảm bảo ATTP, đề nghị áp dụng chế tài."
                }
                value={reason}
                onChange={e => {
                  setReason(e.target.value)
                  setFieldErrors(prev => ({ ...prev, reason: "" }))
                }}
                disabled={submitting}
              />
              {fieldErrors.reason ? (
                <span className={styles.fieldError}>{fieldErrors.reason}</span>
              ) : (
                <span className={styles.fieldHint}>
                  NCC chỉ nhận email thông báo quyết định chế tài, không kèm chi tiết phiếu sự cố hay tên trường (D17).
                </span>
              )}
            </div>
          </div>
        </DialogContent>
        <DialogActions sx={{ px: 3, py: 2 }}>
          <Button
            type="button"
            variant="outlined"
            color="inherit"
            onClick={onClose}
            disabled={submitting}
          >
            Hủy
          </Button>
          <Button
            type="submit"
            variant="contained"
            color={
              selectedActionMeta?.tone === "danger"
                ? "error"
                : selectedActionMeta?.tone === "success"
                  ? "success"
                  : "primary"
            }
            disabled={submitting || eligibleTargets.length === 0}
          >
            {submitting
              ? "Đang xử lý..."
              : selectedActionMeta?.immediate
                ? "Áp dụng ngay"
                : "Gửi đề nghị System Admin"}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  )
}

RequestEnforcementDialog.propTypes = {
  open: PropTypes.bool.isRequired,
  incident: PropTypes.object,
  onClose: PropTypes.func.isRequired,
  onSuccess: PropTypes.func.isRequired,
  onConflict: PropTypes.func,
}

export default RequestEnforcementDialog
