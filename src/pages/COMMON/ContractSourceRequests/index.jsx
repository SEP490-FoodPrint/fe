import React, { useContext, useEffect, useState } from "react"
import {
  Alert,
  Button,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
} from "@mui/material"
import {
  CheckCircle2,
  Plus,
  RefreshCw,
  ShieldAlert,
  Store,
  XCircle,
} from "lucide-react"
import notice from "src/components/Notice"
import {
  FilterPills,
  PageTitleBar,
  ToolbarRow,
  listToolbarStyles as lt,
} from "src/components/ListToolbar"
import { ORG_TYPES, ROLES } from "src/constants/roles"
import { StoreContext } from "src/contexts"
import ContractSourceService, {
  CONTRACT_SOURCE_REQUEST_STATUS,
  CONTRACT_SOURCE_REQUEST_STATUS_OPTIONS,
  extractApiError,
  getSourceRequestStatusMeta,
} from "src/services/ContractSourceService"
import SourceFacilityService from "src/services/SourceFacilityService"
import SupplierSchoolService from "src/services/SupplierSchoolService"
import { formatCode, formatDateTimeVi } from "src/services/FoodSafetyIncidentService"
import styles from "./ContractSourceRequests.module.scss"

const TONE_CLASS = {
  success: styles.toneSuccess,
  warning: styles.toneWarning,
  danger: styles.toneDanger,
  info: styles.toneInfo,
  muted: styles.toneMuted,
}

function StatusPill({ label, tone = "muted" }) {
  return (
    <span className={`${styles.badge} ${TONE_CLASS[tone] || styles.toneMuted}`}>
      <span className={styles.badgeDot} aria-hidden="true" />
      <span>{label}</span>
    </span>
  )
}

function ContractSourceRequests() {
  const { userStore } = useContext(StoreContext)
  const currentUser = userStore?.user
  const role = currentUser?.role || currentUser?.roleCode || ""
  const orgType = currentUser?.orgType || ""

  const isSchoolBgh =
    role === ROLES.SCHOOL_MANAGEMENT_BOARD || orgType === ORG_TYPES.SCHOOL
  const isSupplier =
    orgType === ORG_TYPES.SUPPLIER ||
    role === ROLES.INGREDIENT_SUPPLIER_ADMIN ||
    role === ROLES.INGREDIENT_SUPPLIER

  const [items, setItems] = useState([])
  const [statusFilter, setStatusFilter] = useState("")
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 20,
    hasNext: false,
  })
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")
  const [reloadTick, setReloadTick] = useState(0)

  // BGH approve/reject dialog
  const [decisionTarget, setDecisionTarget] = useState(null) // { request, action: 'approve' | 'reject' }
  const [decisionNote, setDecisionNote] = useState("")
  const [decisionError, setDecisionError] = useState("")
  const [deciding, setDeciding] = useState(false)

  // Supplier cancel state
  const [cancellingId, setCancellingId] = useState("")

  // Supplier create request dialog
  const [createOpen, setCreateOpen] = useState(false)
  const [schools, setSchools] = useState([])
  const [selectedSchoolId, setSelectedSchoolId] = useState("")
  const [contracts, setContracts] = useState([])
  const [selectedContractId, setSelectedContractId] = useState("")
  const [selectedIngredientId, setSelectedIngredientId] = useState("")
  const [facilities, setFacilities] = useState([])
  const [selectedFacilityId, setSelectedFacilityId] = useState("")
  const [requestNote, setRequestNote] = useState("")
  const [createError, setCreateError] = useState("")
  const [creating, setCreating] = useState(false)
  const [loadingCreateOptions, setLoadingCreateOptions] = useState(false)

  useEffect(() => {
    const controller = new AbortController()
    setLoading(true)
    setError("")

    ContractSourceService.listRequests(
      {
        page: pagination.page,
        limit: pagination.limit,
        status: statusFilter,
      },
      controller.signal,
    )
      .then(result => {
        if (controller.signal.aborted) return
        setItems(result.items || [])
        setPagination(result.pagination)
      })
      .catch(err => {
        if (err?.name === "CanceledError" || controller.signal.aborted) return
        setError(
          extractApiError(
            err,
            "Không thể tải danh sách yêu cầu bổ sung nguồn cung.",
          ).message,
        )
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })

    return () => controller.abort()
  }, [pagination.page, pagination.limit, statusFilter, reloadTick])

  // Load options for Supplier create modal
  useEffect(() => {
    if (!createOpen || !isSupplier) return undefined
    const controller = new AbortController()
    setLoadingCreateOptions(true)
    setCreateError("")
    setSelectedSchoolId("")
    setContracts([])
    setSelectedContractId("")
    setSelectedIngredientId("")
    setSelectedFacilityId("")
    setRequestNote("")

    Promise.all([
      SupplierSchoolService.listSchools({ page: 1, limit: 100, signal: controller.signal }),
      SourceFacilityService.list({ page: 1, limit: 100, signal: controller.signal }),
    ])
      .then(([schoolsRes, facilitiesRes]) => {
        if (controller.signal.aborted) return
        setSchools(schoolsRes.items || [])
        setFacilities(
          (facilitiesRes.items || []).filter(f => f.status === "ACTIVE"),
        )
      })
      .catch(err => {
        if (err?.name === "CanceledError" || controller.signal.aborted) return
        setCreateError(
          extractApiError(err, "Không thể tải danh sách trường và cơ sở nguồn cung.").message,
        )
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoadingCreateOptions(false)
      })

    return () => controller.abort()
  }, [createOpen, isSupplier])

  // Load active contracts when supplier picks a school
  useEffect(() => {
    if (!createOpen || !selectedSchoolId) {
      setContracts([])
      setSelectedContractId("")
      setSelectedIngredientId("")
      return undefined
    }
    const controller = new AbortController()
    SupplierSchoolService.listContracts(selectedSchoolId, {
      page: 1,
      limit: 50,
      signal: controller.signal,
    })
      .then(res => {
        if (controller.signal.aborted) return
        const active = (res.items || []).filter(c => c.status === "ACTIVE")
        setContracts(active)
        if (active.length === 1) {
          setSelectedContractId(active[0].id)
        } else {
          setSelectedContractId("")
        }
        setSelectedIngredientId("")
      })
      .catch(() => {
        if (!controller.signal.aborted) setContracts([])
      })

    return () => controller.abort()
  }, [createOpen, selectedSchoolId])

  const selectedContract = contracts.find(c => c.id === selectedContractId) || null
  const contractIngredients = selectedContract?.items || selectedContract?.ingredients || []

  const handleDecisionSubmit = async event => {
    event.preventDefault()
    if (!decisionTarget || deciding) return
    const { request, action } = decisionTarget
    const trimmed = decisionNote.trim()

    if (action === "reject" && trimmed.length < 3) {
      setDecisionError("Vui lòng nhập lý do từ chối yêu cầu bổ sung nguồn cung.")
      return
    }

    setDeciding(true)
    setDecisionError("")
    try {
      if (action === "approve") {
        await ContractSourceService.approveRequest(request.id, {
          decisionNote: trimmed,
        })
        notice({
          msg: `Đã phê duyệt yêu cầu ${formatCode(request.code)} và thêm nguồn vào hợp đồng`,
          isSuccess: true,
        })
      } else {
        await ContractSourceService.rejectRequest(request.id, {
          decisionNote: trimmed,
        })
        notice({
          msg: `Đã từ chối yêu cầu ${formatCode(request.code)}`,
          isSuccess: true,
        })
      }
      setDecisionTarget(null)
      setDecisionNote("")
      setReloadTick(prev => prev + 1)
    } catch (err) {
      setDecisionError(
        extractApiError(err, "Không thể xử lý yêu cầu lúc này.").message,
      )
    } finally {
      setDeciding(false)
    }
  }

  const handleCancelRequest = async req => {
    if (!req?.id || cancellingId) return
    setCancellingId(req.id)
    try {
      await ContractSourceService.cancelRequest(req.id)
      notice({
        msg: `Đã hủy yêu cầu ${formatCode(req.code)}`,
        isSuccess: true,
      })
      setReloadTick(prev => prev + 1)
    } catch (err) {
      notice({
        msg: extractApiError(err, "Không thể hủy yêu cầu lúc này.").message,
        isSuccess: false,
      })
    } finally {
      setCancellingId("")
    }
  }

  const handleCreateSubmit = async event => {
    event.preventDefault()
    if (creating) return
    if (!selectedContractId || !selectedIngredientId || !selectedFacilityId) {
      setCreateError("Vui lòng chọn đầy đủ Trường, Hợp đồng, Nguyên liệu và Cơ sở nguồn cung.")
      return
    }

    setCreating(true)
    setCreateError("")
    try {
      const created = await ContractSourceService.createRequest({
        contractId: selectedContractId,
        ingredientId: selectedIngredientId,
        sourceFacilityId: selectedFacilityId,
        note: requestNote,
      })
      notice({
        msg: `Đã gửi yêu cầu bổ sung nguồn cung ${formatCode(created?.code)} tới BGH nhà trường`,
        isSuccess: true,
      })
      setCreateOpen(false)
      setReloadTick(prev => prev + 1)
    } catch (err) {
      setCreateError(
        extractApiError(err, "Không thể gửi yêu cầu bổ sung nguồn cung.").message,
      )
    } finally {
      setCreating(false)
    }
  }

  return (
    <div className={styles.page}>
      <div>
        <PageTitleBar
          icon={<Store size={20} />}
          title="Yêu cầu bổ sung nguồn cung hợp đồng"
          actions={
            <>
              <Button
                type="button"
                variant="outlined"
                color="inherit"
                size="small"
                startIcon={<RefreshCw size={15} />}
                onClick={() => setReloadTick(prev => prev + 1)}
                disabled={loading}
              >
                Làm mới
              </Button>
              {isSupplier ? (
                <Button
                  type="button"
                  variant="contained"
                  color="primary"
                  startIcon={<Plus size={16} />}
                  onClick={() => setCreateOpen(true)}
                >
                  Đề xuất thêm nguồn cung
                </Button>
              ) : null}
            </>
          }
        />
        <p className={lt.intro}>
          {isSchoolBgh
            ? "Xem xét và phê duyệt đề xuất bổ sung cơ sở nguồn cung giữa kỳ từ các nhà cung cấp đang có hợp đồng hiệu lực với nhà trường."
            : "Gửi đề xuất bổ sung cơ sở nguồn cung vào hợp đồng giữa kỳ và theo dõi trạng thái phê duyệt của Ban Giám Hiệu."}
        </p>
      </div>

      <ToolbarRow
        divider
        left={
          <FilterPills
            ariaLabel="Lọc theo trạng thái yêu cầu bổ sung nguồn cung"
            value={statusFilter}
            onChange={val => {
              setStatusFilter(val)
              setPagination(prev => ({ ...prev, page: 1 }))
            }}
            items={CONTRACT_SOURCE_REQUEST_STATUS_OPTIONS.map(opt => ({
              id: opt.value || "",
              label: opt.value ? opt.label : "Tất cả",
            }))}
          />
        }
      />

      <section className={styles.surface}>
        {error ? (
          <div className={styles.stateBox} role="alert">
            <div className={`${styles.stateIcon} ${styles.stateIconError}`}>
              <ShieldAlert size={22} />
            </div>
            <p className={styles.stateTitle}>Không thể tải danh sách yêu cầu</p>
            <p className={styles.stateDesc}>{error}</p>
            <Button
              type="button"
              variant="outlined"
              onClick={() => setReloadTick(prev => prev + 1)}
            >
              Thử lại
            </Button>
          </div>
        ) : loading && items.length === 0 ? (
          <div className={styles.stateBox} role="status">
            <CircularProgress size={26} />
            <p className={styles.stateDesc}>Đang tải danh sách yêu cầu bổ sung nguồn cung...</p>
          </div>
        ) : items.length === 0 ? (
          <div className={styles.stateBox}>
            <div className={styles.stateIcon}>
              <Store size={22} />
            </div>
            <p className={styles.stateTitle}>Chưa có yêu cầu bổ sung nguồn cung nào</p>
            <p className={styles.stateDesc}>
              {isSupplier
                ? "Khi cần bổ sung thêm cơ sở sản xuất/nuôi trồng vào hợp đồng đang hiệu lực, hãy gửi yêu cầu để nhà trường phê duyệt."
                : "Khi nhà cung cấp gửi yêu cầu bổ sung cơ sở nguồn cung mới vào hợp đồng, yêu cầu sẽ xuất hiện tại đây để BGH duyệt hoặc từ chối."}
            </p>
          </div>
        ) : (
          <>
            <div className={styles.tableWrap}>
              <table className={styles.table} aria-label="Danh sách yêu cầu bổ sung nguồn cung">
                <thead>
                  <tr>
                    <th scope="col">Mã yêu cầu / Ngày gửi</th>
                    <th scope="col">{isSchoolBgh ? "Nhà cung cấp / Hợp đồng" : "Trường / Hợp đồng"}</th>
                    <th scope="col">Nguyên liệu / Nguồn cung đề xuất</th>
                    <th scope="col">Trạng thái</th>
                    <th scope="col">Ghi chú / Quyết định</th>
                    <th scope="col" style={{ textAlign: "right" }}>Thao tác</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map(req => {
                    const statusMeta = getSourceRequestStatusMeta(req.status)
                    const isPending = req.status === CONTRACT_SOURCE_REQUEST_STATUS.PENDING
                    const partnerName = isSchoolBgh
                      ? req.supplierName || req.supplier?.name || req.contract?.supplier?.name || "Nhà cung cấp"
                      : req.schoolName || req.school?.name || req.contract?.school?.name || "Trường học"
                    const contractNo = req.contractNumber || req.contract?.number || "—"
                    const sourceCode = req.sourceFacilityCode || req.sourceFacility?.facilityCode || ""

                    return (
                      <tr key={req.id}>
                        <td>
                          <span className={styles.codeChip}>{formatCode(req.code)}</span>
                          <div className={styles.subline}>
                            {formatDateTimeVi(req.requestedAt || req.createdAt)}
                          </div>
                        </td>
                        <td>
                          <div style={{ fontWeight: 600 }}>{partnerName}</div>
                          <div className={styles.subline}>HĐ: {contractNo}</div>
                        </td>
                        <td>
                          <div style={{ fontWeight: 600 }}>
                            {req.ingredient?.name || req.ingredientName || "—"}
                          </div>
                          <div>
                            ← {req.sourceFacilityName || req.sourceFacility?.name || "—"}
                          </div>
                          {sourceCode ? (
                            <div className={styles.subline}>{sourceCode}</div>
                          ) : null}
                          {req.sourceSuspended ? (
                            <div style={{ marginTop: 4 }}>
                              <StatusPill label="Đang bị đình chỉ" tone="danger" />
                            </div>
                          ) : null}
                        </td>
                        <td>
                          <StatusPill label={statusMeta.label} tone={statusMeta.tone} />
                        </td>
                        <td>
                          {req.note ? <div>Đề xuất: {req.note}</div> : null}
                          {req.decisionNote ? (
                            <div className={styles.subline}>
                              Phản hồi: {req.decisionNote}
                            </div>
                          ) : null}
                          {!req.note && !req.decisionNote ? "—" : null}
                        </td>
                        <td style={{ textAlign: "right" }}>
                          {isPending && isSchoolBgh ? (
                            <div className={styles.actionRow}>
                              <Button
                                type="button"
                                size="small"
                                variant="contained"
                                color="primary"
                                startIcon={<CheckCircle2 size={14} />}
                                onClick={() => {
                                  setDecisionTarget({ request: req, action: "approve" })
                                  setDecisionNote("")
                                  setDecisionError("")
                                }}
                              >
                                Duyệt
                              </Button>
                              <Button
                                type="button"
                                size="small"
                                variant="outlined"
                                color="error"
                                startIcon={<XCircle size={14} />}
                                onClick={() => {
                                  setDecisionTarget({ request: req, action: "reject" })
                                  setDecisionNote("")
                                  setDecisionError("")
                                }}
                              >
                                Từ chối
                              </Button>
                            </div>
                          ) : isPending && isSupplier ? (
                            <Button
                              type="button"
                              size="small"
                              variant="outlined"
                              color="error"
                              disabled={cancellingId === req.id}
                              onClick={() => handleCancelRequest(req)}
                            >
                              {cancellingId === req.id ? "Đang hủy..." : "Hủy yêu cầu"}
                            </Button>
                          ) : (
                            <span className={styles.subline}>
                              {req.decidedAt ? formatDateTimeVi(req.decidedAt) : "—"}
                            </span>
                          )}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>

            <div className={styles.mobileList}>
              {items.map(req => {
                const statusMeta = getSourceRequestStatusMeta(req.status)
                const isPending = req.status === CONTRACT_SOURCE_REQUEST_STATUS.PENDING
                const partnerName = isSchoolBgh
                  ? req.supplierName || req.supplier?.name || req.contract?.supplier?.name || "Nhà cung cấp"
                  : req.schoolName || req.school?.name || req.contract?.school?.name || "Trường học"

                return (
                  <div key={req.id} className={styles.mobileCard}>
                    <div className={styles.mobileCardTop}>
                      <span className={styles.codeChip}>{formatCode(req.code)}</span>
                      <StatusPill label={statusMeta.label} tone={statusMeta.tone} />
                    </div>
                    <div style={{ fontWeight: 600 }}>
                      {req.ingredientName || req.ingredient?.name} ←{" "}
                      {req.sourceFacilityName || req.sourceFacility?.name}
                    </div>
                    <div className={styles.subline}>
                      {partnerName} · HĐ: {req.contractNumber || req.contract?.number || "—"}
                    </div>
                    <div className={styles.subline}>
                      Gửi lúc: {formatDateTimeVi(req.requestedAt || req.createdAt)}
                      {req.decidedAt ? ` · Xử lý: ${formatDateTimeVi(req.decidedAt)}` : ""}
                    </div>
                    {req.sourceSuspended ? (
                      <div>
                        <StatusPill label="Nguồn đang bị đình chỉ" tone="danger" />
                      </div>
                    ) : null}
                    {req.note ? <div className={styles.subline}>Ghi chú: {req.note}</div> : null}
                    {req.decisionNote ? (
                      <div className={styles.subline}>Phản hồi: {req.decisionNote}</div>
                    ) : null}
                    {isPending && isSchoolBgh ? (
                      <div className={styles.actionRow}>
                        <Button
                          size="small"
                          variant="contained"
                          onClick={() => {
                            setDecisionTarget({ request: req, action: "approve" })
                            setDecisionNote("")
                            setDecisionError("")
                          }}
                        >
                          Duyệt
                        </Button>
                        <Button
                          size="small"
                          variant="outlined"
                          color="error"
                          onClick={() => {
                            setDecisionTarget({ request: req, action: "reject" })
                            setDecisionNote("")
                            setDecisionError("")
                          }}
                        >
                          Từ chối
                        </Button>
                      </div>
                    ) : isPending && isSupplier ? (
                      <Button
                        size="small"
                        variant="outlined"
                        color="error"
                        disabled={cancellingId === req.id}
                        onClick={() => handleCancelRequest(req)}
                      >
                        Hủy yêu cầu
                      </Button>
                    ) : null}
                  </div>
                )
              })}
            </div>

            <div className={styles.paginationFooter}>
              <span className={styles.paginationInfo}>
                Trang {pagination.page} · {items.length} yêu cầu
              </span>
              <div className={styles.paginationActions}>
                <Button
                  type="button"
                  size="small"
                  variant="outlined"
                  disabled={pagination.page <= 1 || loading}
                  onClick={() =>
                    setPagination(prev => ({ ...prev, page: prev.page - 1 }))
                  }
                >
                  Trang trước
                </Button>
                <Button
                  type="button"
                  size="small"
                  variant="outlined"
                  disabled={!pagination.hasNext || loading}
                  onClick={() =>
                    setPagination(prev => ({ ...prev, page: prev.page + 1 }))
                  }
                >
                  Trang sau
                </Button>
              </div>
            </div>
          </>
        )}
      </section>

      {/* BGH Approve / Reject Dialog */}
      <Dialog
        open={Boolean(decisionTarget)}
        onClose={deciding ? undefined : () => setDecisionTarget(null)}
        maxWidth="sm"
        fullWidth
      >
        <form onSubmit={handleDecisionSubmit} noValidate>
          <DialogTitle sx={{ fontWeight: 700, fontSize: 18 }}>
            {decisionTarget?.action === "approve"
              ? `Phê duyệt yêu cầu ${formatCode(decisionTarget?.request?.code)}`
              : `Từ chối yêu cầu ${formatCode(decisionTarget?.request?.code)}`}
          </DialogTitle>
          <DialogContent dividers>
            <div className={styles.formStack}>
              <Alert
                severity={decisionTarget?.action === "approve" ? "info" : "warning"}
              >
                {decisionTarget?.action === "approve"
                  ? `Khi phê duyệt, cơ sở "${decisionTarget?.request?.sourceFacilityName || decisionTarget?.request?.sourceFacility?.name || ""}" sẽ được bổ sung ngay vào danh sách nguồn cung được duyệt của nguyên liệu "${decisionTarget?.request?.ingredientName || decisionTarget?.request?.ingredient?.name || ""}" trong hợp đồng.`
                  : "Nhà cung cấp sẽ không được cung ứng nguyên liệu này từ nguồn cung bị từ chối."}
              </Alert>

              {decisionError ? <Alert severity="error">{decisionError}</Alert> : null}

              <div className={styles.fieldGroup}>
                <label htmlFor="decision-note-input" className={styles.fieldLabel}>
                  {decisionTarget?.action === "approve"
                    ? "Ghi chú phê duyệt (không bắt buộc)"
                    : "Lý do từ chối"}
                  {decisionTarget?.action === "reject" ? (
                    <span className={styles.requiredMark}>*</span>
                  ) : null}
                </label>
                <textarea
                  id="decision-note-input"
                  className={styles.textareaInput}
                  maxLength={1000}
                  value={decisionNote}
                  onChange={e => {
                    setDecisionNote(e.target.value)
                    if (decisionError) setDecisionError("")
                  }}
                  placeholder={
                    decisionTarget?.action === "approve"
                      ? "VD: Đã đối chiếu hồ sơ chứng nhận cơ sở nguồn cung."
                      : "VD: Cơ sở nguồn cung chưa bổ sung đủ giấy tờ truy xuất..."
                  }
                  disabled={deciding}
                />
              </div>
            </div>
          </DialogContent>
          <DialogActions sx={{ px: 3, py: 2 }}>
            <Button
              type="button"
              variant="outlined"
              color="inherit"
              onClick={() => setDecisionTarget(null)}
              disabled={deciding}
            >
              Đóng
            </Button>
            <Button
              type="submit"
              variant="contained"
              color={decisionTarget?.action === "approve" ? "primary" : "error"}
              disabled={deciding}
            >
              {deciding
                ? "Đang xử lý..."
                : decisionTarget?.action === "approve"
                  ? "Xác nhận duyệt"
                  : "Xác nhận từ chối"}
            </Button>
          </DialogActions>
        </form>
      </Dialog>

      {/* Supplier Create Request Dialog */}
      <Dialog
        open={createOpen}
        onClose={creating ? undefined : () => setCreateOpen(false)}
        maxWidth="sm"
        fullWidth
      >
        <form onSubmit={handleCreateSubmit} noValidate>
          <DialogTitle sx={{ fontWeight: 700, fontSize: 18 }}>
            Đề xuất bổ sung nguồn cung vào hợp đồng
          </DialogTitle>
          <DialogContent dividers>
            <div className={styles.formStack}>
              {createError ? <Alert severity="error">{createError}</Alert> : null}

              {loadingCreateOptions ? (
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <CircularProgress size={18} />
                  <span>Đang tải danh sách trường và cơ sở nguồn cung...</span>
                </div>
              ) : (
                <>
                  <div className={styles.fieldGroup}>
                    <label htmlFor="csr-school" className={styles.fieldLabel}>
                      Trường đối tác<span className={styles.requiredMark}>*</span>
                    </label>
                    <select
                      id="csr-school"
                      className={styles.selectInput}
                      value={selectedSchoolId}
                      onChange={e => setSelectedSchoolId(e.target.value)}
                      disabled={creating}
                    >
                      <option value="">-- Chọn trường học --</option>
                      {schools.map(s => (
                        <option key={s.id} value={s.id}>
                          {s.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className={styles.fieldGroup}>
                    <label htmlFor="csr-contract" className={styles.fieldLabel}>
                      Hợp đồng đang hiệu lực<span className={styles.requiredMark}>*</span>
                    </label>
                    <select
                      id="csr-contract"
                      className={styles.selectInput}
                      value={selectedContractId}
                      onChange={e => {
                        setSelectedContractId(e.target.value)
                        setSelectedIngredientId("")
                      }}
                      disabled={creating || !selectedSchoolId}
                    >
                      <option value="">
                        {!selectedSchoolId
                          ? "-- Chọn trường trước --"
                          : contracts.length === 0
                            ? "Chưa có hợp đồng đang hiệu lực"
                            : "-- Chọn hợp đồng --"}
                      </option>
                      {contracts.map(c => (
                        <option key={c.id} value={c.id}>
                          {c.number || c.id}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className={styles.fieldGroup}>
                    <label htmlFor="csr-ingredient" className={styles.fieldLabel}>
                      Nguyên liệu trong hợp đồng<span className={styles.requiredMark}>*</span>
                    </label>
                    <select
                      id="csr-ingredient"
                      className={styles.selectInput}
                      value={selectedIngredientId}
                      onChange={e => setSelectedIngredientId(e.target.value)}
                      disabled={creating || !selectedContractId}
                    >
                      <option value="">-- Chọn nguyên liệu --</option>
                      {contractIngredients.map(item => {
                        const ingId = item.ingredientId || item.id
                        return (
                          <option key={ingId} value={ingId}>
                            {item.name}
                          </option>
                        )
                      })}
                    </select>
                  </div>

                  <div className={styles.fieldGroup}>
                    <label htmlFor="csr-facility" className={styles.fieldLabel}>
                      Cơ sở nguồn cung đề xuất bổ sung<span className={styles.requiredMark}>*</span>
                    </label>
                    <select
                      id="csr-facility"
                      className={styles.selectInput}
                      value={selectedFacilityId}
                      onChange={e => setSelectedFacilityId(e.target.value)}
                      disabled={creating}
                    >
                      <option value="">-- Chọn cơ sở nguồn cung đang hoạt động --</option>
                      {facilities.map(fac => (
                        <option key={fac.id} value={fac.id}>
                          {fac.name}
                          {fac.facilityCode ? ` (${fac.facilityCode})` : ""}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className={styles.fieldGroup}>
                    <label htmlFor="csr-note" className={styles.fieldLabel}>
                      Ghi chú gửi BGH (không bắt buộc)
                    </label>
                    <textarea
                      id="csr-note"
                      className={styles.textareaInput}
                      maxLength={1000}
                      value={requestNote}
                      onChange={e => setRequestNote(e.target.value)}
                      placeholder="VD: Cơ sở đạt chuẩn VietGAP, bổ sung nguồn cung ổn định cho học kỳ mới..."
                      disabled={creating}
                    />
                  </div>
                </>
              )}
            </div>
          </DialogContent>
          <DialogActions sx={{ px: 3, py: 2 }}>
            <Button
              type="button"
              variant="outlined"
              color="inherit"
              onClick={() => setCreateOpen(false)}
              disabled={creating}
            >
              Hủy
            </Button>
            <Button
              type="submit"
              variant="contained"
              color="primary"
              disabled={creating || loadingCreateOptions}
            >
              {creating ? "Đang gửi..." : "Gửi yêu cầu"}
            </Button>
          </DialogActions>
        </form>
      </Dialog>
    </div>
  )
}

export default ContractSourceRequests
