import React, { useEffect, useState } from "react"
import PropTypes from "prop-types"
import { ROLE_LABELS } from "src/constants/roles"
import {
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
} from "@mui/material"
import {
  AddOutlined,
  CheckOutlined,
  DeleteOutlineOutlined,
  EditOutlined,
  InfoOutlined,
  WarningAmberOutlined,
} from "@mui/icons-material"
import FoodSafetyIncidentService, {
  CULPRIT_NODE_TYPE,
  extractApiError,
  formatDateTimeVi,
  getCulpritTypeMeta,
  getFilesError,
  getInspectionStatusMeta,
  getSupplierFindingMeta,
  OVERALL_CONCLUSION_LABELS,
  SUPPLIER_FINDING,
} from "src/services/FoodSafetyIncidentService"
import IncidentStatusBadge from "./IncidentStatusBadge"
import { extractCulpritCandidatesFromTree } from "./TraceTreeView"
import {
  EvidenceAttachmentList,
  EvidenceFilePicker,
} from "src/components/EvidenceFiles"
import TruncatedText from "src/components/TruncatedText"
import styles from "../FoodSafetyIncidents.module.scss"

const MAX_TEAM_MEMBERS = 20
const MAX_MEMBER_TEXT = 150

let memberKeySeed = 0
const emptyMember = () => {
  memberKeySeed += 1
  return { key: memberKeySeed, fullName: "", jobTitle: "" }
}

const membersOf = inspection => {
  const list = Array.isArray(inspection?.members) ? inspection.members : []
  return list.length > 0
    ? list.map(member => ({ ...emptyMember(), ...member }))
    : [emptyMember()]
}

/**
 * Lập đoàn kiểm tra: danh sách người trong đoàn (họ và tên, chức vụ), thời điểm lập do hệ thống ghi.
 * Truyền `inspection` để sửa đoàn đã lập (chỉ khi hồ sơ đang kiểm tra).
 */
export function PlanInspectionDialog({
  open,
  incidentId,
  inspection,
  onClose,
  onSuccess,
  onConflict,
}) {
  const isEdit = Boolean(inspection?.id)
  const [members, setMembers] = useState(() => [emptyMember()])
  const [fieldErrors, setFieldErrors] = useState({})
  const [submitError, setSubmitError] = useState("")
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    if (open) {
      setMembers(membersOf(inspection))
      setFieldErrors({})
      setSubmitError("")
    }
  }, [open, inspection])

  // Lỗi theo vị trí (members.<i>.<field>) nên xóa/thêm người thì bỏ toàn bộ lỗi theo dòng.
  const clearMemberErrors = () =>
    setFieldErrors(prev =>
      Object.fromEntries(
        Object.entries(prev).filter(([key]) => !key.startsWith("members")),
      ),
    )

  const updateMember = (index, field, value) => {
    setMembers(prev =>
      prev.map((member, i) =>
        i === index ? { ...member, [field]: value } : member,
      ),
    )
    setFieldErrors(prev => ({
      ...prev,
      members: "",
      [`members.${index}.${field}`]: "",
    }))
  }

  const addMember = () => {
    setMembers(prev =>
      prev.length >= MAX_TEAM_MEMBERS ? prev : [...prev, emptyMember()],
    )
    clearMemberErrors()
  }

  const removeMember = index => {
    setMembers(prev => prev.filter((_, i) => i !== index))
    clearMemberErrors()
  }

  const handleSubmit = async event => {
    event.preventDefault()
    if (submitting) return
    const payloadMembers = members.map(member => ({
      fullName: member.fullName.trim(),
      jobTitle: member.jobTitle.trim(),
    }))
    const errors = {}
    payloadMembers.forEach((member, index) => {
      if (!member.fullName) {
        errors[`members.${index}.fullName`] = "Nhập họ và tên."
      } else if (member.fullName.length > MAX_MEMBER_TEXT) {
        errors[`members.${index}.fullName`] = `Tối đa ${MAX_MEMBER_TEXT} ký tự.`
      }
      if (!member.jobTitle) {
        errors[`members.${index}.jobTitle`] = "Nhập chức vụ."
      } else if (member.jobTitle.length > MAX_MEMBER_TEXT) {
        errors[`members.${index}.jobTitle`] = `Tối đa ${MAX_MEMBER_TEXT} ký tự.`
      }
    })
    if (payloadMembers.length === 0) {
      errors.members = "Đoàn kiểm tra cần ít nhất 1 người."
    }

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors)
      return
    }

    setSubmitting(true)
    setSubmitError("")
    setFieldErrors({})
    try {
      const saved = isEdit
        ? await FoodSafetyIncidentService.updateInspectionTeam(
            incidentId,
            inspection.id,
            { members: payloadMembers },
          )
        : await FoodSafetyIncidentService.createInspection(incidentId, {
            members: payloadMembers,
          })
      onSuccess(saved)
    } catch (error) {
      const parsed = extractApiError(
        error,
        isEdit
          ? "Không thể sửa đoàn kiểm tra lúc này."
          : "Không thể lập đoàn kiểm tra lúc này.",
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
      maxWidth="sm"
      fullWidth
    >
      <form onSubmit={handleSubmit} noValidate>
        <DialogTitle sx={{ fontWeight: 700, fontSize: 18 }}>
          {isEdit ? "Sửa đoàn kiểm tra" : "Lập đoàn kiểm tra"}
        </DialogTitle>
        <DialogContent dividers>
          <div className={styles.formStack}>
            {submitError ? (
              <div className={`${styles.banner} ${styles.bannerDanger}`} role="alert">
                <WarningAmberOutlined
                  fontSize="small"
                  sx={{ mt: "1px", flexShrink: 0 }}
                />
                <span>{submitError}</span>
              </div>
            ) : null}

            <div className={styles.memberList}>
              <div className={styles.memberHead} aria-hidden="true">
                <span className={styles.fieldLabel}>
                  Họ và tên<span className={styles.requiredMark}>*</span>
                </span>
                <span className={styles.fieldLabel}>
                  Chức vụ<span className={styles.requiredMark}>*</span>
                </span>
                <span />
              </div>

              {members.map((member, index) => {
                const nameError = fieldErrors[`members.${index}.fullName`]
                const titleError = fieldErrors[`members.${index}.jobTitle`]
                return (
                  <div key={member.key} className={styles.memberRow}>
                    <div className={styles.memberCell}>
                      <input
                        type="text"
                        aria-label={`Họ và tên người thứ ${index + 1}`}
                        maxLength={MAX_MEMBER_TEXT}
                        className={`${styles.textInput} ${nameError ? styles.inputError : ""}`}
                        placeholder="VD: Nguyễn Văn An"
                        value={member.fullName}
                        onChange={e =>
                          updateMember(index, "fullName", e.target.value)
                        }
                        disabled={submitting}
                      />
                      {nameError ? (
                        <span className={styles.fieldError}>{nameError}</span>
                      ) : null}
                    </div>
                    <div className={styles.memberCell}>
                      <input
                        type="text"
                        aria-label={`Chức vụ người thứ ${index + 1}`}
                        maxLength={MAX_MEMBER_TEXT}
                        className={`${styles.textInput} ${titleError ? styles.inputError : ""}`}
                        placeholder="VD: Trưởng đoàn"
                        value={member.jobTitle}
                        onChange={e =>
                          updateMember(index, "jobTitle", e.target.value)
                        }
                        disabled={submitting}
                      />
                      {titleError ? (
                        <span className={styles.fieldError}>{titleError}</span>
                      ) : null}
                    </div>
                    <IconButton
                      aria-label={`Xóa người thứ ${index + 1}`}
                      size="small"
                      onClick={() => removeMember(index)}
                      disabled={submitting || members.length <= 1}
                      sx={{ mt: "4px" }}
                    >
                      <DeleteOutlineOutlined fontSize="small" />
                    </IconButton>
                  </div>
                )
              })}

              {fieldErrors.members ? (
                <span className={styles.fieldError}>{fieldErrors.members}</span>
              ) : null}

              <div>
                <Button
                  type="button"
                  variant="text"
                  color="primary"
                  size="small"
                  startIcon={<AddOutlined />}
                  onClick={addMember}
                  disabled={submitting || members.length >= MAX_TEAM_MEMBERS}
                >
                  Thêm người
                </Button>
              </div>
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
            color="primary"
            disabled={submitting}
          >
            {submitting
              ? "Đang lưu..."
              : isEdit
                ? "Lưu"
                : "Lập đoàn kiểm tra"}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  )
}

PlanInspectionDialog.propTypes = {
  open: PropTypes.bool.isRequired,
  incidentId: PropTypes.string.isRequired,
  inspection: PropTypes.shape({
    id: PropTypes.string,
    members: PropTypes.arrayOf(
      PropTypes.shape({ fullName: PropTypes.string, jobTitle: PropTypes.string }),
    ),
  }),
  onClose: PropTypes.func.isRequired,
  onSuccess: PropTypes.func.isRequired,
  onConflict: PropTypes.func,
}

/**
 * Ghi kết quả đoàn kiểm tra (một lần, không sửa): file kết quả bắt buộc (1–5),
 * tóm tắt kết luận, NCC vi phạm và đánh dấu thủ phạm (Lô NL, NCC, Nguồn cung) trên cây truy xuất (D10).
 */
export function RecordInspectionResultDialog({
  open,
  incidentId,
  inspection,
  onClose,
  onSuccess,
  onConflict,
}) {
  const [resultSummary, setResultSummary] = useState("")
  const [atFaultIds, setAtFaultIds] = useState([])
  const [selectedCulpritKeys, setSelectedCulpritKeys] = useState([])
  const [culpritCandidates, setCulpritCandidates] = useState([])
  const [loadingCandidates, setLoadingCandidates] = useState(false)
  const [files, setFiles] = useState([])
  const [suppliers, setSuppliers] = useState([])
  const [loadingSuppliers, setLoadingSuppliers] = useState(false)
  const [fieldErrors, setFieldErrors] = useState({})
  const [submitError, setSubmitError] = useState("")
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    if (!open || !incidentId) return undefined
    setResultSummary("")
    setAtFaultIds([])
    setSelectedCulpritKeys([])
    setFiles([])
    setFieldErrors({})
    setSubmitError("")

    const controller = new AbortController()
    setLoadingSuppliers(true)
    setLoadingCandidates(true)

    FoodSafetyIncidentService.getInspectionSuppliers(
      incidentId,
      controller.signal,
    )
      .then(res => {
        if (!controller.signal.aborted) setSuppliers(res.items || [])
      })
      .catch(() => {
        if (!controller.signal.aborted) setSuppliers([])
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoadingSuppliers(false)
      })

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
        const candidates = extractCulpritCandidatesFromTree(roots)
        setCulpritCandidates(candidates)
        const preMarked = Array.isArray(data?.culprits)
          ? data.culprits
              .map(c => {
                const t = c.nodeType || c.type
                const tid =
                  c.targetId ||
                  c.ingredientLotId ||
                  c.supplierId ||
                  c.sourceFacilityId
                return t && tid ? `${t}:${tid}` : ""
              })
              .filter(Boolean)
          : []
        setSelectedCulpritKeys(preMarked)
      })
      .catch(() => {
        if (!controller.signal.aborted) setCulpritCandidates([])
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoadingCandidates(false)
      })

    return () => controller.abort()
  }, [open, incidentId, inspection?.id])

  const toggleSupplier = supplierId => {
    setAtFaultIds(prev =>
      prev.includes(supplierId)
        ? prev.filter(id => id !== supplierId)
        : [...prev, supplierId],
    )
    setFieldErrors(prev => ({ ...prev, atFaultSupplierIds: "" }))
  }

  const toggleCulpritCandidate = candidate => {
    const key = `${candidate.nodeType}:${candidate.targetId}`
    setSelectedCulpritKeys(prev =>
      prev.includes(key) ? prev.filter(k => k !== key) : [...prev, key],
    )
    if (candidate.nodeType === CULPRIT_NODE_TYPE.SUPPLIER) {
      setAtFaultIds(prev =>
        prev.includes(candidate.targetId) ? prev : [...prev, candidate.targetId],
      )
    }
    setFieldErrors(prev => ({ ...prev, culprits: "" }))
  }

  const validate = () => {
    const errors = {}
    if (files.length === 0) errors.files = "Cần ít nhất 1 file kết quả."
    const length = resultSummary.trim().length
    if (length < 10) errors.resultSummary = "Tối thiểu 10 ký tự."
    else if (length > 4000) errors.resultSummary = "Tối đa 4000 ký tự."
    return errors
  }

  const handleSubmit = async event => {
    event.preventDefault()
    if (submitting || !inspection?.id) return
    const errors = validate()
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors)
      return
    }

    const culprits = selectedCulpritKeys
      .map(key => {
        const idx = key.indexOf(":")
        if (idx === -1) return null
        return {
          nodeType: key.slice(0, idx),
          targetId: key.slice(idx + 1),
        }
      })
      .filter(Boolean)

    setSubmitting(true)
    setSubmitError("")
    setFieldErrors({})
    try {
      const response = await FoodSafetyIncidentService.recordInspectionResult(
        incidentId,
        inspection.id,
        {
          resultSummary: resultSummary.trim(),
          atFaultSupplierIds: atFaultIds,
          culprits,
          files,
        },
      )
      onSuccess(response)
    } catch (error) {
      const parsed = extractApiError(
        error,
        "Không thể ghi kết quả lúc này.",
      )
      if (parsed.status === 400 && Object.keys(parsed.fields).length > 0) {
        // Gộp lỗi lồng nhau (vd. atFaultSupplierIds.0, culprits.0, files.1) về trường gốc.
        const grouped = {}
        for (const [key, message] of Object.entries(parsed.fields)) {
          const root = key.split(".")[0]
          grouped[root] = grouped[root] ? `${grouped[root]} ${message}` : message
        }
        setFieldErrors(grouped)
      }
      if (parsed.status === 413) {
        setFieldErrors(prev => ({ ...prev, files: getFilesError(parsed) }))
      }
      if (parsed.status === 409) {
        onConflict?.(parsed.message)
      }
      setSubmitError(parsed.message)
    } finally {
      setSubmitting(false)
    }
  }

  const candidateGroups = [
    {
      type: CULPRIT_NODE_TYPE.INGREDIENT_LOT,
      title: "Lô nguyên liệu",
      items: culpritCandidates.filter(
        c => c.nodeType === CULPRIT_NODE_TYPE.INGREDIENT_LOT,
      ),
    },
    {
      type: CULPRIT_NODE_TYPE.SUPPLIER,
      title: "Nhà cung cấp",
      items: culpritCandidates.filter(
        c => c.nodeType === CULPRIT_NODE_TYPE.SUPPLIER,
      ),
    },
    {
      type: CULPRIT_NODE_TYPE.SOURCE_FACILITY,
      title: "Nguồn cung",
      items: culpritCandidates.filter(
        c => c.nodeType === CULPRIT_NODE_TYPE.SOURCE_FACILITY,
      ),
    },
  ]

  return (
    <Dialog
      open={open}
      onClose={submitting ? undefined : onClose}
      maxWidth="md"
      fullWidth
    >
      <form onSubmit={handleSubmit} noValidate>
        <DialogTitle sx={{ fontWeight: 700, fontSize: 18 }}>
          Ghi kết quả kiểm tra &amp; Đánh dấu thủ phạm
        </DialogTitle>
        <DialogContent dividers>
          <div className={styles.formStack}>
            {submitError ? (
              <div className={`${styles.banner} ${styles.bannerDanger}`} role="alert">
                <WarningAmberOutlined
                  fontSize="small"
                  sx={{ mt: "1px", flexShrink: 0 }}
                />
                <span>{submitError}</span>
              </div>
            ) : null}

            <EvidenceFilePicker
              value={files}
              onChange={next => {
                setFiles(next)
                setFieldErrors(prev => ({ ...prev, files: "" }))
              }}
              disabled={submitting}
              label="File kết quả"
              required
              error={fieldErrors.files || ""}
            />

            <div className={styles.fieldGroup}>
              <label htmlFor="result-summary" className={styles.fieldLabel}>
                Tóm tắt kết luận
                <span className={styles.requiredMark}>*</span>
              </label>
              <textarea
                id="result-summary"
                maxLength={4000}
                className={`${styles.textareaInput} ${
                  fieldErrors.resultSummary ? styles.inputError : ""
                }`}
                placeholder="VD: Thịt lợn của NCC A quá hạn sử dụng."
                value={resultSummary}
                onChange={e => {
                  setResultSummary(e.target.value)
                  setFieldErrors(prev => ({ ...prev, resultSummary: "" }))
                }}
                disabled={submitting}
              />
              {fieldErrors.resultSummary ? (
                <span className={styles.fieldError}>
                  {fieldErrors.resultSummary}
                </span>
              ) : null}
            </div>

            {/* Đánh dấu 3 loại thủ phạm trên cây truy xuất (D10) */}
            <div className={styles.fieldGroup}>
              <span className={styles.fieldLabel}>
                Đánh dấu thủ phạm gây ngộ độc trên cây truy xuất ({selectedCulpritKeys.length} đã chọn)
              </span>
              <span className={styles.fieldHint}>
                Chọn Lô nguyên liệu, Nhà cung cấp hoặc Nguồn cung vi phạm. Nhánh cha trên cây truy xuất sẽ tự động tô đỏ; hệ thống sẽ gửi email kết quả tới BGH và người báo cáo. Có thể chỉnh sửa lại trước khi đóng phiếu.
              </span>
              {loadingCandidates ? (
                <span className={styles.mutedText}>Đang tải các nút từ cây truy xuất...</span>
              ) : culpritCandidates.length === 0 ? (
                <span className={styles.mutedText}>
                  Cây truy xuất hiện chưa có dữ liệu Lô nguyên liệu / NCC / Nguồn cung.
                </span>
              ) : (
                <div style={{ display: "flex", flexDirection: "column", gap: 10, marginTop: 4 }}>
                  {candidateGroups.map(group =>
                    group.items.length > 0 ? (
                      <div key={group.type}>
                        <div className={styles.mutedText} style={{ fontWeight: 600, marginBottom: 6 }}>
                          {group.title} ({group.items.length})
                        </div>
                        <div className={styles.chipRow}>
                          {group.items.map(candidate => {
                            const key = `${candidate.nodeType}:${candidate.targetId}`
                            const selected = selectedCulpritKeys.includes(key)
                            const meta = getCulpritTypeMeta(candidate.nodeType)
                            return (
                              <Chip
                                key={key}
                                label={`${meta.shortLabel}: ${candidate.label}`}
                                clickable
                                color={selected ? "error" : "default"}
                                variant={selected ? "filled" : "outlined"}
                                icon={selected ? <CheckOutlined /> : undefined}
                                onClick={() => toggleCulpritCandidate(candidate)}
                                disabled={submitting}
                                aria-pressed={selected}
                              />
                            )
                          })}
                        </div>
                      </div>
                    ) : null,
                  )}
                </div>
              )}
              {fieldErrors.culprits ? (
                <span className={styles.fieldError}>{fieldErrors.culprits}</span>
              ) : null}
            </div>

            <div className={styles.fieldGroup}>
              <span className={styles.fieldLabel}>NCC vi phạm (căn cứ khóa tài khoản NCC)</span>
              {loadingSuppliers ? (
                <span className={styles.mutedText}>Đang tải...</span>
              ) : suppliers.length === 0 ? (
                <span className={styles.mutedText}>Không có NCC liên quan.</span>
              ) : (
                <div className={styles.chipRow}>
                  {suppliers.map(supplier => {
                    const selected = atFaultIds.includes(supplier.id)
                    return (
                      <Chip
                        key={supplier.id}
                        label={supplier.name}
                        clickable
                        color={selected ? "error" : "default"}
                        variant={selected ? "filled" : "outlined"}
                        icon={selected ? <CheckOutlined /> : undefined}
                        onClick={() => toggleSupplier(supplier.id)}
                        disabled={submitting}
                        aria-pressed={selected}
                      />
                    )
                  })}
                </div>
              )}
              {fieldErrors.atFaultSupplierIds ? (
                <span className={styles.fieldError}>
                  {fieldErrors.atFaultSupplierIds}
                </span>
              ) : null}
            </div>

            <span className={styles.fieldHint}>
              Biên bản kết quả lưu một lần; danh sách thủ phạm vẫn có thể chỉnh sửa trực tiếp trên cây truy xuất trước khi đóng phiếu.
            </span>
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
            color="primary"
            disabled={submitting}
          >
            {submitting ? "Đang lưu..." : "Lưu kết quả"}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  )
}

RecordInspectionResultDialog.propTypes = {
  open: PropTypes.bool.isRequired,
  incidentId: PropTypes.string.isRequired,
  inspection: PropTypes.object,
  onClose: PropTypes.func.isRequired,
  onSuccess: PropTypes.func.isRequired,
  onConflict: PropTypes.func,
}

export function CloseIncidentDialog({
  open,
  incidentId,
  onClose,
  onSuccess,
  onConflict,
}) {
  const [note, setNote] = useState("")
  const [submitError, setSubmitError] = useState("")
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    if (open) {
      setNote("")
      setSubmitError("")
    }
  }, [open])

  const handleSubmit = async event => {
    event.preventDefault()
    if (submitting) return
    const payload = note.trim() ? { note: note.trim() } : {}
    setSubmitting(true)
    setSubmitError("")
    try {
      const res = await FoodSafetyIncidentService.closeIncident(
        incidentId,
        payload,
      )
      onSuccess(res)
    } catch (error) {
      const parsed = extractApiError(error, "Không thể đóng hồ sơ lúc này.")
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
      maxWidth="sm"
      fullWidth
    >
      <form onSubmit={handleSubmit} noValidate>
        <DialogTitle sx={{ fontWeight: 700, fontSize: 18 }}>
          Đóng hồ sơ
        </DialogTitle>
        <DialogContent dividers>
          <div className={styles.formStack}>
            <div className={`${styles.banner} ${styles.bannerInfo}`}>
              <InfoOutlined fontSize="small" sx={{ mt: "1px", flexShrink: 0 }} />
              <span>Đóng hồ sơ không gỡ chế tài NCC đang áp dụng.</span>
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

            <div className={styles.fieldGroup}>
              <label htmlFor="close-incident-note" className={styles.fieldLabel}>
                Ghi chú (không bắt buộc)
              </label>
              <textarea
                id="close-incident-note"
                maxLength={2000}
                className={styles.textareaInput}
                placeholder="VD: Đề xuất theo dõi thêm"
                value={note}
                onChange={e => setNote(e.target.value)}
                disabled={submitting}
              />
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
            color="primary"
            disabled={submitting}
          >
            {submitting ? "Đang đóng..." : "Đóng hồ sơ"}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  )
}

CloseIncidentDialog.propTypes = {
  open: PropTypes.bool.isRequired,
  incidentId: PropTypes.string.isRequired,
  onClose: PropTypes.func.isRequired,
  onSuccess: PropTypes.func.isRequired,
  onConflict: PropTypes.func,
}

/**
 * Đoàn kiểm tra của hồ sơ. Nút "Lập đoàn kiểm tra" / "Ghi kết quả" nằm ở đầu trang chi tiết;
 * nút "Sửa" ở đây chỉ hiện khi hồ sơ đang kiểm tra và đoàn chưa có kết quả.
 */
function InspectionsSection({ inspections, canEditTeam, onEditTeam }) {
  const list = Array.isArray(inspections) ? inspections : []

  return (
    <section className={styles.surface}>
      <div className={styles.sectionHeader}>
        <h2 className={styles.sectionTitle}>
          Đoàn kiểm tra ({list.length})
        </h2>
      </div>

      <div className={styles.sectionBody}>
        {list.length === 0 ? (
          <span className={styles.mutedText}>
            Chưa có đoàn kiểm tra.
          </span>
        ) : (
          list.map((insp, idx) => {
            const statusMeta = getInspectionStatusMeta(insp.status)
            const findingsList = Array.isArray(insp.findings) ? insp.findings : []
            // Kết quả cũ: bảng đánh giá từng NCC (có CLEARED/INCONCLUSIVE hoặc ghi chú).
            const legacyFindings = findingsList.some(
              f => f.finding !== SUPPLIER_FINDING.AT_FAULT || f.evidenceNote,
            )
            const canEdit = canEditTeam && insp.status === "PLANNED"
            const members = Array.isArray(insp.members) ? insp.members : []

            return (
              <div key={insp.id || idx} className={styles.inspectionItem}>
                <div className={styles.inspectionTop}>
                  <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
                    <strong>Đoàn kiểm tra #{idx + 1}</strong>
                    <IncidentStatusBadge
                      label={statusMeta.label}
                      tone={statusMeta.tone}
                    />
                    <span className={styles.mutedText}>
                      <span className={styles.tabularNum}>
                        {formatDateTimeVi(insp.scheduledAt)}
                      </span>
                    </span>
                  </div>

                  {canEdit ? (
                    <Button
                      type="button"
                      variant="outlined"
                      color="primary"
                      size="small"
                      startIcon={<EditOutlined />}
                      onClick={() => onEditTeam(insp)}
                    >
                      Sửa
                    </Button>
                  ) : null}
                </div>

                {members.length > 0 ? (
                  <div>
                    <div className={styles.blockHeading}>Thành viên</div>
                    <ul className={styles.memberViewList}>
                      {members.map((member, memberIdx) => (
                        <li key={memberIdx}>
                          <strong>{member.fullName}</strong>
                          <span className={styles.mutedText}>
                            {member.jobTitle}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : insp.teamDescription ? (
                  // Đợt cũ: đoàn kiểm tra nhập dạng mô tả tự do.
                  <div>
                    <div className={styles.blockHeading}>Thành viên</div>
                    <p className={styles.proseText}>{insp.teamDescription}</p>
                  </div>
                ) : null}

                {insp.status === "COMPLETED" ? (
                  <div className={styles.metaGrid}>
                    <div className={styles.metaRow}>
                      <span className={styles.metaLabel}>Người ghi</span>
                      <TruncatedText className={styles.metaValue}>
                        {insp.recordedBy?.fullName || "—"}
                        {insp.recordedBy?.roleCode
                          ? ` (${ROLE_LABELS[insp.recordedBy.roleCode] || insp.recordedBy.roleCode})`
                          : ""}
                        {insp.completedAt || insp.recordedAt
                          ? ` · ${formatDateTimeVi(insp.completedAt || insp.recordedAt)}`
                          : ""}
                      </TruncatedText>
                    </div>
                    {/* Kết quả cũ có kết luận chung; kết quả mới chỉ có tóm tắt + file. */}
                    {insp.overallConclusion ? (
                      <div className={styles.metaRow}>
                        <span className={styles.metaLabel}>Kết luận chung</span>
                        <TruncatedText className={styles.metaValue}>
                          {OVERALL_CONCLUSION_LABELS[insp.overallConclusion] ||
                            insp.overallConclusion}
                        </TruncatedText>
                      </div>
                    ) : null}
                    {legacyFindings ? null : (
                      <div className={styles.metaRow}>
                        <span className={styles.metaLabel}>NCC vi phạm</span>
                        <TruncatedText className={styles.metaValue}>
                          {findingsList.length > 0
                            ? findingsList
                                .map(f => f.supplier?.name || f.supplierName || f.supplierId)
                                .join(", ")
                            : "Không có"}
                        </TruncatedText>
                      </div>
                    )}
                  </div>
                ) : null}

                {insp.resultSummary ? (
                  <div>
                    <div className={styles.blockHeading}>Tóm tắt kết luận</div>
                    <p className={styles.proseText}>{insp.resultSummary}</p>
                  </div>
                ) : null}

                {legacyFindings ? (
                  <div className={styles.tableWrap}>
                    <table
                      className={styles.table}
                      aria-label={`Kết quả đánh giá nhà cung cấp đoàn ${idx + 1}`}
                    >
                      <thead>
                        <tr>
                          <th scope="col">Nhà cung cấp</th>
                          <th scope="col">Đánh giá</th>
                          <th scope="col">Ghi chú</th>
                        </tr>
                      </thead>
                      <tbody>
                        {findingsList.map((f, fIdx) => {
                          const fMeta = getSupplierFindingMeta(f.finding)
                          return (
                            <tr key={f.id || f.supplierId || fIdx}>
                              <td style={{ fontWeight: 600 }}>
                                <TruncatedText style={{ maxWidth: 240 }}>
                                  {f.supplier?.name || f.supplierName || f.supplierId}
                                </TruncatedText>
                              </td>
                              <td>
                                <IncidentStatusBadge
                                  label={fMeta.label}
                                  tone={fMeta.tone}
                                />
                              </td>
                              <td>
                                <TruncatedText style={{ maxWidth: 320 }}>
                                  {f.evidenceNote || "—"}
                                </TruncatedText>
                              </td>
                            </tr>
                          )
                        })}
                      </tbody>
                    </table>
                  </div>
                ) : null}

                {Array.isArray(insp.attachments) &&
                insp.attachments.length > 0 ? (
                  <div>
                    <div className={styles.blockHeading}>File kết quả</div>
                    <EvidenceAttachmentList attachments={insp.attachments} />
                  </div>
                ) : null}
              </div>
            )
          })
        )}
      </div>
    </section>
  )
}

InspectionsSection.propTypes = {
  inspections: PropTypes.array,
  canEditTeam: PropTypes.bool,
  onEditTeam: PropTypes.func,
}

export default InspectionsSection
