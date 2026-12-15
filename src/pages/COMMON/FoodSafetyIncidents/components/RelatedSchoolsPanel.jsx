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
import {
  AlertTriangle,
  BellRing,
  Building2,
  Info,
  RefreshCw,
  Send,
  ShieldAlert,
} from "lucide-react"
import notice from "src/components/Notice"
import FoodSafetyIncidentService, {
  extractApiError,
  formatDateVi,
  getRelatedSchoolMatchMeta,
  INCIDENT_STATUS,
} from "src/services/FoodSafetyIncidentService"
import IncidentStatusBadge from "./IncidentStatusBadge"
import styles from "../FoodSafetyIncidents.module.scss"

const ALERT_ENABLED_STATUSES = new Set([
  INCIDENT_STATUS.AUTHORITY_ACKNOWLEDGED,
  INCIDENT_STATUS.UNDER_INSPECTION,
  INCIDENT_STATUS.INSPECTION_COMPLETED,
  INCIDENT_STATUS.CLOSED,
])

function formatMatchedDetails(item) {
  const parts = []
  if (Array.isArray(item.matchedIngredients) && item.matchedIngredients.length > 0) {
    parts.push(`Nguyên liệu: ${item.matchedIngredients.join(", ")}`)
  } else if (item.ingredientName) {
    parts.push(`Nguyên liệu: ${item.ingredientName}`)
  }
  if (Array.isArray(item.matchedLots) && item.matchedLots.length > 0) {
    parts.push(`Lô: ${item.matchedLots.join(", ")}`)
  } else if (Array.isArray(item.matchedLotCodes) && item.matchedLotCodes.length > 0) {
    parts.push(`Lô: ${item.matchedLotCodes.join(", ")}`)
  } else if (item.lotCode) {
    parts.push(`Lô: ${item.lotCode}`)
  }
  if (Array.isArray(item.matchedSourceFacilities) && item.matchedSourceFacilities.length > 0) {
    parts.push(`Nguồn: ${item.matchedSourceFacilities.join(", ")}`)
  } else if (item.sourceFacilityName) {
    parts.push(`Nguồn: ${item.sourceFacilityName}`)
  }
  if (Array.isArray(item.matchedSuppliers) && item.matchedSuppliers.length > 0) {
    parts.push(`NCC: ${item.matchedSuppliers.join(", ")}`)
  } else if (item.supplierName) {
    parts.push(`NCC: ${item.supplierName}`)
  }
  if (item.deliveryDate) {
    parts.push(`Ngày giao: ${formatDateVi(item.deliveryDate)}`)
  }
  if (item.contextSummary && parts.length === 0) {
    parts.push(item.contextSummary)
  }
  return parts.join(" · ") || "Khớp dữ liệu giao nhận trong ngày"
}

function RelatedSchoolsPanel({
  incidentId,
  incidentStatus,
  preselectedSchoolIds = [],
  autoOpenAlertTick = 0,
  externalReloadTick = 0,
}) {
  const [schools, setSchools] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")
  const [reloadTick, setReloadTick] = useState(0)

  const [selectedIds, setSelectedIds] = useState([])
  const [modalOpen, setModalOpen] = useState(false)
  const [message, setMessage] = useState("")
  const [messageError, setMessageError] = useState("")
  const [submitError, setSubmitError] = useState("")
  const [sending, setSending] = useState(false)

  const canSendAlert = ALERT_ENABLED_STATUSES.has(incidentStatus)

  useEffect(() => {
    if (!incidentId) return undefined
    const controller = new AbortController()
    setLoading(true)
    setError("")

    FoodSafetyIncidentService.getRelatedSchools(incidentId, controller.signal)
      .then(result => {
        if (controller.signal.aborted) return
        setSchools(Array.isArray(result.items) ? result.items : [])
      })
      .catch(err => {
        if (err?.name === "CanceledError" || controller.signal.aborted) return
        setError(
          extractApiError(
            err,
            "Không thể tải danh sách trường liên đới trên hệ thống.",
          ).message,
        )
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })

    return () => controller.abort()
  }, [incidentId, reloadTick, externalReloadTick])

  // Khi vừa đình chỉ nguồn cung có affectedSchoolsWithStock → tự chọn và mở modal gửi cảnh báo
  useEffect(() => {
    if (!autoOpenAlertTick || !Array.isArray(preselectedSchoolIds) || preselectedSchoolIds.length === 0) {
      return
    }
    const availableSet = new Set(schools.map(s => s.schoolId || s.id))
    const matched = preselectedSchoolIds.filter(id => availableSet.has(id))
    if (matched.length > 0) {
      setSelectedIds(matched)
      setMessage(
        "Cơ quan ATTP đã ra quyết định đình chỉ nguồn cung liên quan. Đề nghị Nhà trường rà soát ngay các lô hàng đang lưu kho từ nguồn cung nêu trên và tạm ngừng đưa vào chế biến cho đến khi có thông báo mới.",
      )
      setMessageError("")
      setSubmitError("")
      setModalOpen(true)
    } else if (schools.length > 0) {
      setSelectedIds([schools[0].schoolId || schools[0].id])
    }
  }, [autoOpenAlertTick, preselectedSchoolIds, schools])

  const allSchoolIds = useMemo(
    () => schools.map(s => s.schoolId || s.id).filter(Boolean),
    [schools],
  )

  const allSelected =
    allSchoolIds.length > 0 && selectedIds.length === allSchoolIds.length

  const toggleOne = id => {
    setSelectedIds(prev =>
      prev.includes(id) ? prev.filter(item => item !== id) : [...prev, id],
    )
  }

  const toggleAll = () => {
    if (allSelected) setSelectedIds([])
    else setSelectedIds(allSchoolIds)
  }

  const handleOpenModal = () => {
    setMessageError("")
    setSubmitError("")
    setModalOpen(true)
  }

  const handleSendAlerts = async event => {
    event.preventDefault()
    if (sending) return
    const trimmed = message.trim()
    if (trimmed.length < 10) {
      setMessageError("Vui lòng nhập lời nhắn cảnh báo tối thiểu 10 ký tự.")
      return
    }
    if (trimmed.length > 2000) {
      setMessageError("Lời nhắn cảnh báo tối đa 2000 ký tự.")
      return
    }

    setSending(true)
    setSubmitError("")
    setMessageError("")
    try {
      const res = await FoodSafetyIncidentService.sendSchoolAlerts(incidentId, {
        schoolIds: selectedIds,
        message: trimmed,
      })
      const sentCount = Array.isArray(res?.items)
        ? res.items.length
        : Array.isArray(res?.alerts)
          ? res.alerts.length
          : selectedIds.length
      notice({
        msg: `Đã gửi cảnh báo tới ${sentCount} trường liên đới (email ẩn danh trường nguồn)`,
        isSuccess: true,
      })
      setModalOpen(false)
      setMessage("")
      setSelectedIds([])
      setReloadTick(prev => prev + 1)
    } catch (err) {
      const parsed = extractApiError(
        err,
        "Không thể gửi cảnh báo trường liên đới lúc này.",
      )
      if (parsed.fields?.message) setMessageError(parsed.fields.message)
      setSubmitError(parsed.message)
    } finally {
      setSending(false)
    }
  }

  return (
    <section className={styles.surface} aria-labelledby="related-schools-heading">
      <div className={styles.sectionHeader}>
        <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
          <Building2 size={18} color="#0a8066" aria-hidden="true" />
          <h2 id="related-schools-heading" className={styles.sectionTitle}>
            Trường liên đới trên hệ thống ({schools.length})
          </h2>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
          <Button
            type="button"
            size="small"
            variant="outlined"
            color="inherit"
            startIcon={<RefreshCw size={14} />}
            onClick={() => setReloadTick(prev => prev + 1)}
            disabled={loading}
          >
            Làm mới
          </Button>
          <Button
            type="button"
            size="small"
            variant="contained"
            color="warning"
            startIcon={<BellRing size={15} />}
            disabled={!canSendAlert || selectedIds.length === 0}
            onClick={handleOpenModal}
          >
            Gửi cảnh báo ({selectedIds.length})
          </Button>
        </div>
      </div>

      <div className={styles.sectionBody}>
        {!canSendAlert ? (
          <div className={`${styles.banner} ${styles.bannerInfo}`}>
            <Info size={16} style={{ flexShrink: 0, marginTop: 2 }} />
            <span>
              Cần tiếp nhận hồ sơ (từ trạng thái <strong>ATTP đã tiếp nhận</strong> trở đi) để kích hoạt gửi cảnh báo tới các trường liên đới.
            </span>
          </div>
        ) : null}

        {loading && schools.length === 0 ? (
          <div className={styles.stateBox} role="status">
            <CircularProgress size={24} />
            <p className={styles.stateDesc}>Đang rà soát các trường có chung lô, nguồn cung hoặc nhà cung cấp...</p>
          </div>
        ) : error ? (
          <div className={styles.stateBox} role="alert">
            <p className={styles.stateTitle}>Không tải được danh sách trường liên đới</p>
            <p className={styles.stateDesc}>{error}</p>
            <Button
              type="button"
              size="small"
              variant="outlined"
              onClick={() => setReloadTick(prev => prev + 1)}
            >
              Thử lại
            </Button>
          </div>
        ) : schools.length === 0 ? (
          <div className={styles.stateBox}>
            <p className={styles.stateTitle}>Không phát hiện trường liên đới khác</p>
            <p className={styles.stateDesc}>
              Không có trường nào khác trên hệ thống nhận cùng lô nguyên liệu, cùng nguồn cung hoặc cùng nhà cung cấp trong cùng ngày giao.
            </p>
          </div>
        ) : (
          <div className={styles.tableWrap}>
            <table className={styles.table} aria-label="Danh sách trường liên đới">
              <thead>
                <tr>
                  <th scope="col" style={{ width: 42 }}>
                    <input
                      type="checkbox"
                      className={styles.alertCheckbox}
                      checked={allSelected}
                      onChange={toggleAll}
                      disabled={!canSendAlert}
                      aria-label="Chọn tất cả trường liên đới"
                    />
                  </th>
                  <th scope="col">Trường học</th>
                  <th scope="col">Mức liên đới</th>
                  <th scope="col">Chi tiết nguyên liệu / lô / nguồn khớp</th>
                  <th scope="col">Đã cảnh báo</th>
                </tr>
              </thead>
              <tbody>
                {schools.map(item => {
                  const sid = item.schoolId || item.id
                  const checked = selectedIds.includes(sid)
                  const matchMeta = getRelatedSchoolMatchMeta(item.matchLevel)
                  const alertCount = Number(item.alertCount ?? item.alertsSentCount ?? 0)
                  return (
                    <tr key={sid}>
                      <td>
                        <input
                          type="checkbox"
                          className={styles.alertCheckbox}
                          checked={checked}
                          onChange={() => toggleOne(sid)}
                          disabled={!canSendAlert}
                          aria-label={`Chọn trường ${item.schoolName || item.name}`}
                        />
                      </td>
                      <td>
                        <div style={{ fontWeight: 600 }}>
                          {item.schoolName || item.name || "Trường học"}
                        </div>
                        {item.schoolCode || item.address ? (
                          <div className={styles.subline}>
                            {[item.schoolCode, item.address].filter(Boolean).join(" · ")}
                          </div>
                        ) : null}
                        {/* v2.1 (E15): trường liên quan tới lô được xác nhận có vấn đề (backend xếp lên đầu) */}
                        {item.linkedToIssue === true ? (
                          <span className={styles.linkedIssueTag}>
                            <AlertTriangle size={12} aria-hidden="true" />
                            <span>Liên quan lô có vấn đề</span>
                          </span>
                        ) : null}
                      </td>
                      <td>
                        <IncidentStatusBadge
                          label={matchMeta.label}
                          tone={matchMeta.tone}
                        />
                      </td>
                      <td>
                        <span className={styles.contextSummaryText}>
                          {formatMatchedDetails(item)}
                        </span>
                      </td>
                      <td className={styles.tabularNum}>
                        {alertCount > 0 ? (
                          <span className={`${styles.badge} ${styles.toneWarning}`}>
                            {alertCount} lần
                          </span>
                        ) : (
                          <span className={styles.mutedText}>Chưa gửi</span>
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal soạn lời nhắn cảnh báo */}
      <Dialog
        open={modalOpen}
        onClose={sending ? undefined : () => setModalOpen(false)}
        maxWidth="sm"
        fullWidth
      >
        <form onSubmit={handleSendAlerts} noValidate>
          <DialogTitle sx={{ fontWeight: 700, fontSize: 18 }}>
            Gửi cảnh báo tới {selectedIds.length} trường liên đới
          </DialogTitle>
          <DialogContent dividers>
            <div className={styles.formStack}>
              <div className={`${styles.banner} ${styles.bannerInfo}`}>
                <Info size={16} style={{ flexShrink: 0, marginTop: 2 }} />
                <span>
                  <strong>Bảo mật thông tin (D13):</strong> Email cảnh báo sẽ{" "}
                  <strong>không nêu tên trường xảy ra sự cố</strong>, mã phiếu hay thông tin học sinh — chỉ gửi thông tin nguyên liệu, lô, nhà cung cấp, nguồn cung liên quan, mức liên đới và lời nhắn của ATTP tới BGH trường nhận.
                </span>
              </div>

              {submitError ? (
                <div className={`${styles.banner} ${styles.bannerDanger}`} role="alert">
                  <ShieldAlert size={16} style={{ flexShrink: 0, marginTop: 2 }} />
                  <span>{submitError}</span>
                </div>
              ) : null}

              <div className={styles.fieldGroup}>
                <span className={styles.fieldLabel}>
                  Trường nhận cảnh báo ({selectedIds.length})
                </span>
                <div className={styles.chipList}>
                  {selectedIds.map(sid => {
                    const found = schools.find(s => (s.schoolId || s.id) === sid)
                    return (
                      <span key={sid} className={styles.codeChip}>
                        {found?.schoolName || found?.name || sid.slice(0, 8)}
                      </span>
                    )
                  })}
                </div>
              </div>

              <div className={styles.fieldGroup}>
                <label htmlFor="school-alert-message" className={styles.fieldLabel}>
                  Lời nhắn hướng dẫn từ cơ quan ATTP
                  <span className={styles.requiredMark}>*</span>
                </label>
                <textarea
                  id="school-alert-message"
                  maxLength={2000}
                  className={`${styles.textareaInput} ${
                    messageError ? styles.inputError : ""
                  }`}
                  placeholder="Ví dụ: Đề nghị Nhà trường kiểm tra ngay lô thịt lợn giao sáng nay, tạm dừng sử dụng nếu còn tồn kho và báo cáo tình trạng sức khỏe học sinh..."
                  value={message}
                  onChange={e => {
                    setMessage(e.target.value)
                    if (messageError) setMessageError("")
                  }}
                  disabled={sending}
                />
                {messageError ? (
                  <span className={styles.fieldError}>{messageError}</span>
                ) : (
                  <span className={styles.fieldHint}>
                    Có thể gửi lại nhiều lần khi có diễn biến mới; mỗi lần gửi sẽ tạo mã cảnh báo FP-SA mới.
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
              onClick={() => setModalOpen(false)}
              disabled={sending}
            >
              Hủy
            </Button>
            <Button
              type="submit"
              variant="contained"
              color="warning"
              startIcon={<Send size={15} />}
              disabled={sending}
            >
              {sending ? "Đang gửi..." : "Gửi cảnh báo ngay"}
            </Button>
          </DialogActions>
        </form>
      </Dialog>
    </section>
  )
}

RelatedSchoolsPanel.propTypes = {
  incidentId: PropTypes.string.isRequired,
  incidentStatus: PropTypes.string,
  preselectedSchoolIds: PropTypes.arrayOf(PropTypes.string),
  autoOpenAlertTick: PropTypes.number,
  externalReloadTick: PropTypes.number,
}

export default RelatedSchoolsPanel
