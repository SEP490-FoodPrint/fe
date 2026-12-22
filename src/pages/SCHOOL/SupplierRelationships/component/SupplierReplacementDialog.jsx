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
  IconButton,
  InputAdornment,
  MenuItem,
  Pagination,
  TextField,
} from "@mui/material"
import { Replace, Search, X } from "lucide-react"
import { FilterPills } from "src/components/ListToolbar"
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

const PAGE_SIZE = 10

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
  // Lọc theo tình trạng chọn và trang hiện tại của từng hợp đồng cũ
  const [choiceFilter, setChoiceFilter] = useState("ALL")
  const [pages, setPages] = useState({})
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")

  useEffect(() => {
    if (!open) return
    setSelected(buildInitialSelection(data?.terminations))
    setSupplierFilter("")
    setCategoryFilter("")
    setSearch("")
    setChoiceFilter("ALL")
    setPages({})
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
  const isChosen = (termId, entryId) => Boolean(selected[termId]?.[entryId])
  // Đếm theo bộ lọc NCC/danh mục/tìm kiếm (chưa áp dụng lọc tình trạng chọn)
  const baseItems = terminations
    .filter(term => !supplierFilter || term.supplierId === supplierFilter)
    .flatMap(term =>
      (term.items || [])
        .filter(item => matchesIngredientFilter(item, { categoryFilter, search }))
        .map(item => ({ termId: term.id, entryId: item.entryId })),
    )
  const choiceCounts = {
    ALL: baseItems.length,
    PENDING: baseItems.filter(item => !isChosen(item.termId, item.entryId)).length,
    CHOSEN: baseItems.filter(item => isChosen(item.termId, item.entryId)).length,
  }
  const filteredTerminations = terminations
    .filter(term => !supplierFilter || term.supplierId === supplierFilter)
    .map(term => ({
      ...term,
      items: (term.items || []).filter(
        item =>
          matchesIngredientFilter(item, { categoryFilter, search }) &&
          (choiceFilter === "ALL" ||
            (choiceFilter === "CHOSEN") === isChosen(term.id, item.entryId)),
      ),
    }))
    .filter(term => term.items.length > 0)
  const hasFilter = Boolean(
    supplierFilter || categoryFilter || search.trim() || choiceFilter !== "ALL",
  )
  const resetPages = () => setPages({})
  const clearFilters = () => {
    setSupplierFilter("")
    setCategoryFilter("")
    setSearch("")
    setChoiceFilter("ALL")
    resetPages()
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
      slotProps={{ paper: { className: styles.paper } }}
    >
      <DialogTitle component="div" className={styles.title}>
        <div className={styles.titleMain}>
          <span className={styles.titleIcon} aria-hidden="true">
            <Replace size={20} />
          </span>
          <div>
            <h2>Chọn nguyên liệu thay thế</h2>
            <small>Từ {supplierName}</small>
          </div>
        </div>
        <IconButton
          aria-label="Đóng"
          disabled={busy}
          onClick={onClose}
        >
          <X size={20} />
        </IconButton>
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
            onChange={event => {
              setSupplierFilter(event.target.value)
              resetPages()
            }}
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
            onChange={event => {
              setCategoryFilter(event.target.value)
              resetPages()
            }}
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
            placeholder="Tìm nguyên liệu…"
            value={search}
            onChange={event => {
              setSearch(event.target.value)
              resetPages()
            }}
            slotProps={{
              input: {
                startAdornment: (
                  <InputAdornment position="start">
                    <Search size={16} />
                  </InputAdornment>
                ),
              },
            }}
            className={`${styles.filterField} ${styles.searchField}`}
          />
        </div>
        <div className={styles.statusRow}>
          <FilterPills
            ariaLabel="Lọc theo tình trạng chọn"
            value={choiceFilter}
            onChange={id => {
              setChoiceFilter(id)
              resetPages()
            }}
            items={[
              { id: "ALL", label: "Tất cả", count: choiceCounts.ALL },
              { id: "PENDING", label: "Chưa chọn", count: choiceCounts.PENDING },
              { id: "CHOSEN", label: "Đã chọn", count: choiceCounts.CHOSEN },
            ]}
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

        {filteredTerminations.map(term => {
          const pageCount = Math.max(1, Math.ceil(term.items.length / PAGE_SIZE))
          const page = Math.min(pages[term.id] || 1, pageCount)
          const pageItems = term.items.slice(
            (page - 1) * PAGE_SIZE,
            page * PAGE_SIZE,
          )
          return (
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
                  {pageItems.map(item => {
                    const value = selected[term.id]?.[item.entryId] || ""
                    const options = (item.compatibleCandidateIds || [])
                      .map(id => candidateById.get(id))
                      .filter(Boolean)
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
                            className={value ? styles.chosenSelect : undefined}
                            onChange={event =>
                              setChoice(
                                term.id,
                                item.entryId,
                                event.target.value,
                              )
                            }
                            slotProps={{
                              select: {
                                displayEmpty: true,
                                renderValue: selectedId => {
                                  if (!selectedId)
                                    return (
                                      <span className={styles.placeholder}>
                                        Chọn nguyên liệu thay thế…
                                      </span>
                                    )
                                  const candidate = candidateById.get(selectedId)
                                  return candidate
                                    ? `${candidate.name} (${candidate.unit})`
                                    : selectedId
                                },
                              },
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
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
            {term.items.length > PAGE_SIZE && (
              <div className={styles.pagination}>
                <span>
                  {(page - 1) * PAGE_SIZE + 1}–
                  {Math.min(page * PAGE_SIZE, term.items.length)} trong{" "}
                  {term.items.length} nguyên liệu
                </span>
                <Pagination
                  size="small"
                  shape="rounded"
                  color="primary"
                  count={pageCount}
                  page={page}
                  onChange={(_, value) =>
                    setPages(previous => ({ ...previous, [term.id]: value }))
                  }
                />
              </div>
            )}
          </section>
          )
        })}

        {error && <Alert severity="error">{error}</Alert>}
      </DialogContent>
      <DialogActions className={styles.actions}>
        <span className={styles.actionsHint}>
          Đã chọn {totalChosen} nguyên liệu thay thế
        </span>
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
