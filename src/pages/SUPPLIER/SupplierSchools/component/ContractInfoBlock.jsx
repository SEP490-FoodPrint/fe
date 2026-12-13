import React, { useEffect, useState } from "react"
import PropTypes from "prop-types"
import { Link } from "react-router-dom"
import {
  Alert,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  MenuItem,
  TextField,
} from "@mui/material"
import { Plus } from "lucide-react"
import notice from "src/components/Notice"
import ROUTER from "src/router/ROUTER"
import ContractSourceService, {
  extractApiError,
  getSourceOriginMeta,
} from "src/services/ContractSourceService"
import SourceFacilityService from "src/services/SourceFacilityService"
import {
  CONTRACT_STATUS,
  formatDateTimeVi,
  formatDateVi,
} from "src/services/SupplierSchoolService"
import { formatCode } from "src/services/FoodSafetyIncidentService"
import ContractDocumentList from "./ContractDocumentList"
import styles from "./ContractInfoBlock.module.scss"

function ContractInfoBlock({
  contract,
  downloadingDocId = null,
  docErrors = {},
  onPreviewDocument,
  onDownloadDocument,
}) {
  const [proposeTarget, setProposeTarget] = useState(null) // { ingredientId, ingredientName, existingIds }
  const [facilities, setFacilities] = useState([])
  const [loadingFacilities, setLoadingFacilities] = useState(false)
  const [selectedFacilityId, setSelectedFacilityId] = useState("")
  const [proposeNote, setProposeNote] = useState("")
  const [proposeError, setProposeError] = useState("")
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    if (!proposeTarget) return undefined
    const controller = new AbortController()
    setLoadingFacilities(true)
    setProposeError("")
    setSelectedFacilityId("")
    setProposeNote("")

    SourceFacilityService.list({ page: 1, limit: 100, signal: controller.signal })
      .then(res => {
        if (controller.signal.aborted) return
        setFacilities((res.items || []).filter(f => f.status === "ACTIVE"))
      })
      .catch(err => {
        if (err?.name === "CanceledError" || controller.signal.aborted) return
        setProposeError(
          extractApiError(err, "Không thể tải danh sách cơ sở nguồn cung.").message,
        )
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoadingFacilities(false)
      })

    return () => controller.abort()
  }, [proposeTarget])

  if (!contract) return null

  const isClosed =
    contract.status === CONTRACT_STATUS.CLOSED ||
    Boolean(contract.closedAt) ||
    Boolean(contract.closeReason)
  const isActive = contract.status === CONTRACT_STATUS.ACTIVE && !isClosed

  const items =
    Array.isArray(contract.items) && contract.items.length > 0
      ? contract.items
      : (contract.ingredients || []).map(item => ({
          ingredientId: item.id,
          name: item.name,
          approvedSources: item.approvedSources || [],
          missingApprovedSources: Boolean(item.missingApprovedSources),
        }))

  const handleSubmitPropose = async event => {
    event.preventDefault()
    if (!proposeTarget || submitting) return
    if (!selectedFacilityId) {
      setProposeError("Vui lòng chọn cơ sở nguồn cung muốn đề xuất.")
      return
    }
    setSubmitting(true)
    setProposeError("")
    try {
      const created = await ContractSourceService.createRequest({
        contractId: contract.id,
        ingredientId: proposeTarget.ingredientId,
        sourceFacilityId: selectedFacilityId,
        note: proposeNote,
      })
      notice({
        msg: `Đã gửi đề xuất bổ sung nguồn cung ${formatCode(created?.code)} tới BGH nhà trường`,
        isSuccess: true,
      })
      setProposeTarget(null)
    } catch (err) {
      setProposeError(
        extractApiError(err, "Không thể gửi đề xuất thêm nguồn cung.").message,
      )
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className={styles.contractBody}>
      {contract.missingApprovedSources && isActive ? (
        <Alert
          severity="warning"
          sx={{ mb: 1.5 }}
          action={
            <Button
              component={Link}
              to={ROUTER.SUPPLIER_CONTRACT_SOURCE_REQUESTS}
              size="small"
              color="inherit"
            >
              Xem yêu cầu
            </Button>
          }
        >
          <strong>Hợp đồng có nguyên liệu chưa đăng ký nguồn cung — chưa thể cung ứng.</strong>{" "}
          Hãy bấm &ldquo;Đề xuất thêm nguồn&rdquo; ở từng nguyên liệu bên dưới để BGH phê duyệt.
        </Alert>
      ) : null}

      <dl className={styles.metaRowsGrid}>
        <div className={styles.inlineRow}>
          <dt>Ngày ký</dt>
          <dd>{formatDateVi(contract.signedOn)}</dd>
        </div>
        <div className={styles.inlineRow}>
          <dt>Kích hoạt lúc</dt>
          <dd>{formatDateTimeVi(contract.activatedAt)}</dd>
        </div>
        <div className={styles.inlineRow}>
          <dt>Ngày bắt đầu</dt>
          <dd>{formatDateVi(contract.startsOn)}</dd>
        </div>
        <div className={styles.inlineRow}>
          <dt>Ngày kết thúc</dt>
          <dd>{formatDateVi(contract.endsOn)}</dd>
        </div>
        {isClosed ? (
          <div className={styles.inlineRow}>
            <dt>Đóng lúc</dt>
            <dd>{formatDateTimeVi(contract.closedAt)}</dd>
          </div>
        ) : null}
        {contract.scopeNote ? (
          <div className={`${styles.inlineRow} ${styles.fullSpanRow}`}>
            <dt>Phạm vi cung cấp</dt>
            <dd>{contract.scopeNote}</dd>
          </div>
        ) : null}
        {isClosed ? (
          <div className={`${styles.inlineRow} ${styles.fullSpanRow}`}>
            <dt>Lý do đóng</dt>
            <dd>{contract.closeReason || "Chưa ghi nhận lý do"}</dd>
          </div>
        ) : null}
        <div className={`${styles.inlineRow} ${styles.fullSpanRow}`}>
          <dt>Nguyên liệu &amp; nguồn cung đã duyệt</dt>
          <dd>
            {items.length > 0 ? (
              <div style={{ display: "flex", flexDirection: "column", gap: 8, width: "100%" }}>
                {items.map(item => {
                  const ingId = item.ingredientId || item.id
                  const sources = Array.isArray(item.approvedSources)
                    ? item.approvedSources
                    : []
                  const isMissing = sources.length === 0
                  return (
                    <div
                      key={ingId}
                      style={{
                        padding: "8px 12px",
                        borderRadius: 8,
                        border: isMissing ? "1px solid #f59e0b" : "1px solid #e2e8f0",
                        background: isMissing ? "#fffbeb" : "#f8fafc",
                      }}
                    >
                      <div
                        style={{
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "space-between",
                          gap: 8,
                          flexWrap: "wrap",
                          marginBottom: 6,
                        }}
                      >
                        <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                          <strong style={{ fontSize: 13.5 }}>{item.name}</strong>
                          {isMissing ? (
                            <Chip
                              size="small"
                              color="warning"
                              variant="outlined"
                              label="Chưa đăng ký nguồn cung"
                            />
                          ) : null}
                        </div>
                        {isActive ? (
                          <Button
                            type="button"
                            size="small"
                            variant="outlined"
                            startIcon={<Plus size={14} />}
                            onClick={() =>
                              setProposeTarget({
                                ingredientId: ingId,
                                ingredientName: item.name,
                                existingIds: new Set(
                                  sources.map(s => s.sourceFacilityId || s.id),
                                ),
                              })
                            }
                          >
                            Đề xuất thêm nguồn
                          </Button>
                        ) : null}
                      </div>

                      {sources.length === 0 ? (
                        <span className={styles.mutedValue}>
                          Chưa có cơ sở nguồn cung nào được trường phê duyệt.
                        </span>
                      ) : (
                        <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                          {sources.map(src => {
                            const facId = src.sourceFacilityId || src.id
                            const originMeta = getSourceOriginMeta(src.origin)
                            const isSuspended = Boolean(src.suspended || src.isSuspended)
                            return (
                              <Chip
                                key={facId}
                                size="small"
                                color={isSuspended ? "error" : "default"}
                                variant={isSuspended ? "filled" : "outlined"}
                                label={`${src.name}${src.origin ? ` · ${originMeta.label}` : ""}${isSuspended ? " · Đang bị đình chỉ" : ""}`}
                              />
                            )
                          })}
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>
            ) : (
              <span className={styles.mutedValue}>Chưa có dữ liệu</span>
            )}
          </dd>
        </div>
      </dl>

      <div className={styles.documentsSection}>
        <ContractDocumentList
          contractId={contract.id}
          documents={contract.documents || []}
          downloadingDocId={downloadingDocId}
          docErrors={docErrors}
          onPreview={onPreviewDocument}
          onDownload={onDownloadDocument}
        />
      </div>

      {/* Modal NCC đề xuất thêm nguồn cung giữa kỳ (D19) */}
      <Dialog
        open={Boolean(proposeTarget)}
        onClose={submitting ? undefined : () => setProposeTarget(null)}
        maxWidth="sm"
        fullWidth
      >
        <form onSubmit={handleSubmitPropose} noValidate>
          <DialogTitle sx={{ fontWeight: 700, fontSize: 18 }}>
            Đề xuất thêm nguồn cung — {proposeTarget?.ingredientName}
          </DialogTitle>
          <DialogContent dividers>
            <div style={{ display: "flex", flexDirection: "column", gap: 14, paddingTop: 4 }}>
              {proposeError ? <Alert severity="error">{proposeError}</Alert> : null}
              <TextField
                select
                size="small"
                fullWidth
                label="Cơ sở nguồn cung đang hoạt động"
                value={selectedFacilityId}
                onChange={e => {
                  setSelectedFacilityId(e.target.value)
                  if (proposeError) setProposeError("")
                }}
                disabled={submitting || loadingFacilities}
              >
                {facilities
                  .filter(f => !proposeTarget?.existingIds?.has(f.id))
                  .map(fac => (
                    <MenuItem key={fac.id} value={fac.id}>
                      {fac.name}
                      {fac.facilityCode ? ` (${fac.facilityCode})` : ""}
                    </MenuItem>
                  ))}
              </TextField>

              <TextField
                multiline
                minRows={2}
                size="small"
                fullWidth
                label="Ghi chú gửi BGH (không bắt buộc)"
                placeholder="VD: Cơ sở sản xuất đạt chuẩn VietGAP, bổ sung nguồn dự phòng..."
                value={proposeNote}
                onChange={e => setProposeNote(e.target.value)}
                disabled={submitting}
              />
            </div>
          </DialogContent>
          <DialogActions sx={{ px: 3, py: 2 }}>
            <Button
              type="button"
              variant="outlined"
              color="inherit"
              onClick={() => setProposeTarget(null)}
              disabled={submitting}
            >
              Hủy
            </Button>
            <Button
              type="submit"
              variant="contained"
              color="primary"
              disabled={submitting || loadingFacilities || !selectedFacilityId}
            >
              {submitting ? "Đang gửi..." : "Gửi yêu cầu tới BGH"}
            </Button>
          </DialogActions>
        </form>
      </Dialog>
    </div>
  )
}

ContractInfoBlock.propTypes = {
  contract: PropTypes.shape({
    id: PropTypes.string.isRequired,
    number: PropTypes.string,
    status: PropTypes.string,
    signedOn: PropTypes.string,
    startsOn: PropTypes.string,
    endsOn: PropTypes.string,
    scopeNote: PropTypes.string,
    missingApprovedSources: PropTypes.bool,
    activatedAt: PropTypes.string,
    closedAt: PropTypes.string,
    closeReason: PropTypes.string,
    items: PropTypes.array,
    ingredients: PropTypes.arrayOf(
      PropTypes.shape({
        id: PropTypes.string,
        name: PropTypes.string,
      }),
    ),
    documents: PropTypes.arrayOf(
      PropTypes.shape({
        id: PropTypes.string,
        kind: PropTypes.string,
        fileName: PropTypes.string,
        mimeType: PropTypes.string,
        size: PropTypes.number,
        createdAt: PropTypes.string,
      }),
    ),
  }),
  downloadingDocId: PropTypes.string,
  docErrors: PropTypes.objectOf(PropTypes.string),
  onPreviewDocument: PropTypes.func,
  onDownloadDocument: PropTypes.func,
}

export default ContractInfoBlock
