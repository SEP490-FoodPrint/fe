import React, { useEffect, useMemo, useState } from "react"
import PropTypes from "prop-types"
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
import notice from "src/components/Notice"
import {
  collectCategoryOptions,
  collectSupplierOptions,
  dayText,
  matchesIngredientFilter,
} from "src/lib/contractTermination"
import { displayName } from "src/lib/displayName"
import { handlingText } from "src/lib/ingredientHandling"
import ContractTerminationService from "src/services/ContractTerminationService"
import styles from "./SupplierReplacementDialog.module.scss"

function buildInitialSelection(terminations) {
  const initial = {}
  for (const term of terminations || []) {
    const map = {}
    for (const item of term.items || []) {
      if (item.autoToEntryId) map[item.entryId] = item.autoToEntryId
    }
    initial[term.id] = map
  }
  return initial
}

/**
 * Hộp thoại chọn nguyên liệu thay thế từ nhà cung cấp mới liên kết cho các hợp đồng cũ đã kết thúc.
 */
function SupplierReplacementDialog({ open, data, onClose, onApplied }) {
  const [selected, setSelected] = useState({})
  const [supplierFilter, setSupplierFilter] = useState("")
  const [categoryFilter, setCategoryFilter] = useState("")
  const [search, setSearch] = useState("")
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")

  useEffect(() => {
    if (!open) return
    setSelected(buildInitialSelection(data?.terminations))
    setSupplierFilter("")
    setCategoryFilter("")
    setSearch("")
    setError("")
  }, [open, data])

  const candidateById = useMemo(
    () => new Map((data?.candidates || []).map(item => [item.entryId, item])),
    [data],
  )

  const pendingPayloads = useMemo(() => {
    const groups = []
    for (const term of data?.terminations || []) {
      const choices = selected[term.id] || {}
      const items = []
      for (const item of term.items || []) {
        const toEntryId = choices[item.entryId]
        if (toEntryId) items.push({ fromEntryId: item.entryId, toEntryId })
      }
      if (items.length) groups.push({ terminationId: term.id, items })
    }
    return groups
  }, [data, selected])

  const totalChosen = useMemo(
    () => pendingPayloads.reduce((sum, group) => sum + group.items.length, 0),
    [pendingPayloads],
  )

  const setChoice = (terminationId, fromEntryId, toEntryId) => {
    setSelected(previous => ({
      ...previous,
      [terminationId]: {
        ...(previous[terminationId] || {}),
        [fromEntryId]: toEntryId,
      },
    }))
  }

  const applyReplacements = async () => {
    if (!totalChosen || busy) return
    setBusy(true)
    setError("")
    let appliedCount = 0
    try {
      for (const group of pendingPayloads) {
        await ContractTerminationService.saveReplacements(
          group.terminationId,
          group.items,
        )
        appliedCount += group.items.length
      }
      notice({
        msg: `Đã áp dụng ${appliedCount} nguyên liệu thay thế từ ${displayName(data?.supplier?.name)}`,
        isSuccess: true,
      })
      await onApplied?.()
      onClose()
    } catch (failure) {
      setError(
        failure?.response?.data?.message ||
          failure?.message ||
          "Chưa lưu được nguyên liệu thay thế. Vui lòng thử lại.",
      )
      if (appliedCount > 0) await onApplied?.()
    } finally {
      setBusy(false)
    }
  }

  const terminations = data?.terminations || []
  const supplierName = displayName(data?.supplier?.name) || "nhà cung cấp mới"

  const supplierOptions = useMemo(
    () => collectSupplierOptions(terminations),
    [terminations],
  )
  const categoryOptions = useMemo(
    () =>
      collectCategoryOptions(terminations.flatMap(term => term.items || [])),
    [terminations],
  )
  const filteredTerminations = useMemo(
    () =>
      terminations
        .filter(term => !supplierFilter || term.supplierId === supplierFilter)
        .map(term => ({
          ...term,
          items: (term.items || []).filter(item =>
            matchesIngredientFilter(item, { categoryFilter, search }),
          ),
        }))
        .filter(term => term.items.length > 0),
    [terminations, supplierFilter, categoryFilter, search],
  )
  const hasFilter = Boolean(supplierFilter || categoryFilter || search.trim())
  const clearFilters = () => {
    setSupplierFilter("")
    setCategoryFilter("")
    setSearch("")
  }

  return (
    <Dialog
      open={open}
      onClose={() => {
        if (!busy) onClose()
      }}
      maxWidth="md"
      fullWidth
      scroll="paper"
    >
      <DialogTitle>
        Chọn nguyên liệu thay thế từ {supplierName}
      </DialogTitle>
      <DialogContent dividers className={styles.content}>
        <Alert severity="info">
          Các nguyên liệu dưới đây thuộc hợp đồng cũ đã kết thúc và chưa có
          nguồn thay thế. Chọn nguyên liệu tương ứng từ{" "}
          <strong>{supplierName}</strong> để áp dụng ngay cho món ăn, thực đơn
          và thông tin dị ứng của trường.
        </Alert>

        <div className={styles.filters}>
          <TextField
            select
            size="small"
            label="Nhà cung cấp cũ"
            value={supplierFilter}
            onChange={event => setSupplierFilter(event.target.value)}
            className={styles.filterField}
          >
            <MenuItem value="">Tất cả NCC cũ</MenuItem>
            {supplierOptions.map(option => (
              <MenuItem key={option.value} value={option.value}>
                {displayName(option.label)}
              </MenuItem>
            ))}
          </TextField>
          <TextField
            select
            size="small"
            label="Danh mục nguyên liệu"
            value={categoryFilter}
            onChange={event => setCategoryFilter(event.target.value)}
            className={styles.filterField}
          >
            <MenuItem value="">Tất cả danh mục</MenuItem>
            {categoryOptions.map(option => (
              <MenuItem key={option.value} value={option.value}>
                {option.label}
              </MenuItem>
            ))}
          </TextField>
          <TextField
            size="small"
            label="Tìm nguyên liệu"
            placeholder="Nhập tên nguyên liệu…"
            value={search}
            onChange={event => setSearch(event.target.value)}
            className={styles.filterField}
          />
          {hasFilter && (
            <Button size="small" onClick={clearFilters}>
              Xóa bộ lọc
            </Button>
          )}
        </div>

        {!filteredTerminations.length && (
          <Alert severity="info">
            Không có nguyên liệu nào phù hợp với bộ lọc hiện tại.
          </Alert>
        )}

        {filteredTerminations.map(term => (
          <section key={term.id} className={styles.section}>
            <div className={styles.sectionHead}>
              <div>
                <h3 className={styles.sectionTitle}>
                  Hợp đồng cũ với {displayName(term.supplierName)}
                  {term.contractNumber
                    ? ` (${displayName(term.contractNumber)})`
                    : ""}
                </h3>
                <p className={styles.sectionMeta}>
                  Đã kết thúc sau ngày {dayText(term.effectiveOn)} ·{" "}
                  {term.items.length}/{term.unmappedTotal} nguyên liệu chưa ghép
                  có mặt hàng phù hợp tại {supplierName}
                </p>
              </div>
              <Chip
                size="small"
                color="primary"
                variant="outlined"
                label={`${term.items.length} nguyên liệu`}
              />
            </div>

            <div className={styles.tableWrap}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>Nguyên liệu cũ</th>
                    <th>Đang ảnh hưởng</th>
                    <th>Nguyên liệu thay thế từ {supplierName}</th>
                  </tr>
                </thead>
                <tbody>
                  {term.items.map(item => {
                    const value = selected[term.id]?.[item.entryId] || ""
                    const options = (item.compatibleCandidateIds || [])
                      .map(id => candidateById.get(id))
                      .filter(Boolean)
                    const suggested = item.suggestedToEntryId
                      ? candidateById.get(item.suggestedToEntryId)
                      : null
                    const isAuto =
                      Boolean(item.autoToEntryId) &&
                      value === item.autoToEntryId

                    return (
                      <tr key={item.entryId}>
                        <td>
                          <strong className={styles.name}>{item.name}</strong>
                          <span className={styles.meta}>
                            {handlingText(item)} · ĐVT: {item.unit}
                            {item.category ? ` · ${item.category}` : ""}
                          </span>
                        </td>
                        <td className={styles.usage}>
                          <span>{item.dishCount} món</span>
                          {item.allergyCount > 0 && (
                            <span>{item.allergyCount} khai báo dị ứng</span>
                          )}
                        </td>
                        <td className={styles.choice}>
                          <TextField
                            select
                            size="small"
                            fullWidth
                            disabled={busy}
                            value={value}
                            onChange={event =>
                              setChoice(
                                term.id,
                                item.entryId,
                                event.target.value,
                              )
                            }
                            slotProps={{
                              htmlInput: {
                                "aria-label": `Nguyên liệu thay thế cho ${item.name}`,
                              },
                            }}
                          >
                            <MenuItem value="">Bỏ qua (chưa chọn)</MenuItem>
                            {options.map(candidate => (
                              <MenuItem
                                key={candidate.entryId}
                                value={candidate.entryId}
                              >
                                {candidate.name} ({candidate.unit})
                              </MenuItem>
                            ))}
                          </TextField>
                          {isAuto && (
                            <small className={styles.autoNote}>
                              Khớp tên với nguyên liệu cũ — sẵn sàng áp dụng.
                            </small>
                          )}
                          {!value && suggested && (
                            <small className={styles.suggestNote}>
                              Gợi ý gần nhất: “{suggested.name}”.{" "}
                              <button
                                type="button"
                                className={styles.linkButton}
                                onClick={() =>
                                  setChoice(
                                    term.id,
                                    item.entryId,
                                    suggested.entryId,
                                  )
                                }
                              >
                                Chọn gợi ý này
                              </button>
                            </small>
                          )}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </section>
        ))}

        {error && <Alert severity="error">{error}</Alert>}
      </DialogContent>
      <DialogActions>
        <Button disabled={busy} onClick={onClose}>
          Để sau
        </Button>
        <Button
          variant="contained"
          disabled={busy || totalChosen === 0}
          onClick={applyReplacements}
        >
          {busy
            ? "Đang áp dụng…"
            : `Áp dụng nguyên liệu thay thế (${totalChosen})`}
        </Button>
      </DialogActions>
    </Dialog>
  )
}

SupplierReplacementDialog.propTypes = {
  open: PropTypes.bool.isRequired,
  data: PropTypes.object,
  onClose: PropTypes.func.isRequired,
  onApplied: PropTypes.func,
}

export default SupplierReplacementDialog
