import React, { useEffect, useMemo, useState } from "react"
import PropTypes from "prop-types"
import { Alert, Button, Chip, MenuItem, TextField } from "@mui/material"
import notice from "src/components/Notice"
import {
  collectCategoryOptions,
  collectSupplierOptions,
  dayText,
  matchesIngredientFilter,
  replacementChanges,
  sameHandling,
  savedChoice,
} from "src/lib/contractTermination"
import { handlingText } from "src/lib/ingredientHandling"
import ContractTerminationService from "src/services/ContractTerminationService"
import styles from "./ReplacementTable.module.scss"

const candidateLabel = item => `${item.name} – ${item.supplierName}`

/**
 * Bảng chọn nguyên liệu thay thế (nhân viên dinh dưỡng, BGH). Tên giống hệt thì hệ thống tự đổi khi hợp đồng
 * kết thúc; tên gần giống chỉ gợi ý. Chọn sau khi hợp đồng đã kết thúc thì đổi ngay.
 */
function ReplacementTable({ data, canEdit, onSaved }) {
  const [selected, setSelected] = useState({})
  const [supplierFilter, setSupplierFilter] = useState("")
  const [categoryFilter, setCategoryFilter] = useState("")
  const [search, setSearch] = useState("")
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  const completed = data.status === "COMPLETED"

  useEffect(() => {
    setSelected({})
    setSupplierFilter("")
    setCategoryFilter("")
    setSearch("")
  }, [data])

  const byId = useMemo(
    () => new Map(data.candidates.map(item => [item.entryId, item])),
    [data.candidates],
  )
  const supplierOptions = useMemo(
    () => collectSupplierOptions(data.candidates),
    [data.candidates],
  )
  const categoryOptions = useMemo(
    () => collectCategoryOptions(data.affected),
    [data.affected],
  )
  const filteredAffected = useMemo(
    () =>
      data.affected.filter(row =>
        matchesIngredientFilter(row, { categoryFilter, search }),
      ),
    [data.affected, categoryFilter, search],
  )
  const hasFilter = Boolean(supplierFilter || categoryFilter || search.trim())
  const clearFilters = () => {
    setSupplierFilter("")
    setCategoryFilter("")
    setSearch("")
  }
  const changes = replacementChanges(data.affected, selected)
  const waiting = data.affected.filter(
    row => !row.replacement && !row.autoToEntryId,
  ).length

  const save = async () => {
    if (!changes.length) return
    setBusy(true)
    setError("")
    try {
      const response = await ContractTerminationService.saveReplacements(
        data.id,
        changes,
      )
      onSaved(response.data)
      notice({
        msg: completed
          ? "Đã đổi sang nguyên liệu thay thế"
          : "Đã lưu nguyên liệu thay thế",
        isSuccess: true,
      })
    } catch (failure) {
      setError(failure?.message || "Chưa lưu được. Vui lòng thử lại.")
    } finally {
      setBusy(false)
    }
  }

  if (!data.affected.length)
    return (
      <section className={styles.card}>
        <h2 className={styles.title}>Nguyên liệu thay thế</h2>
        <p className={styles.hint}>
          Các nguyên liệu của hợp đồng này đều còn đặt được theo hợp đồng khác,
          không cần chọn nguyên liệu thay thế.
        </p>
      </section>
    )

  return (
    <section className={styles.card}>
      <div className={styles.head}>
        <div>
          <h2 className={styles.title}>Nguyên liệu thay thế</h2>
          <p className={styles.hint}>
            {completed
              ? canEdit
                ? "Hợp đồng đã kết thúc. Ban Giám hiệu chọn nguyên liệu thay thế từ nhà cung cấp mới đang hợp tác với trường: món đã ngừng dùng sẽ hoạt động trở lại, thông tin dị ứng đã tạm ẩn sẽ hiện lại (món đã bị bỏ khỏi thực đơn cần thêm lại vào thực đơn)."
                : "Hợp đồng đã kết thúc. Chỉ Ban Giám hiệu có quyền chọn nguyên liệu thay thế khi liên kết nhà cung cấp mới (hoặc tại đây)."
              : `Sau ngày ${dayText(data.effectiveOn)}, các nguyên liệu dưới đây không đặt được từ nhà cung cấp cũ nữa. Việc chọn nguyên liệu thay thế do Ban Giám hiệu thực hiện sau khi hợp đồng kết thúc và liên kết, kích hoạt hợp đồng với nhà cung cấp mới.`}
          </p>
        </div>
        {completed && (
          <Chip
            color={waiting ? "warning" : "success"}
            label={
              waiting
                ? `Còn ${waiting} nguyên liệu chưa có nguyên liệu thay thế`
                : "Tất cả đã có nguyên liệu thay thế"
            }
          />
        )}
      </div>

      {completed && waiting > 0 && !data.candidates.length && (
        <Alert severity="warning">
          Trường chưa có nhà cung cấp mới có nguyên liệu phù hợp. Ban Giám hiệu
          cần liên kết và kích hoạt hợp đồng với nhà cung cấp mới để chọn nguyên
          liệu thay thế.
        </Alert>
      )}

      <div className={styles.filters}>
        {completed && supplierOptions.length > 0 && (
          <TextField
            select
            size="small"
            label="Nhà cung cấp thay thế"
            value={supplierFilter}
            onChange={event => setSupplierFilter(event.target.value)}
            className={styles.filterField}
          >
            <MenuItem value="">Tất cả NCC</MenuItem>
            {supplierOptions.map(option => (
              <MenuItem key={option.value} value={option.value}>
                {option.label}
              </MenuItem>
            ))}
          </TextField>
        )}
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

      <div className={styles.tableWrap}>
        <table className={styles.table}>
          <thead>
            <tr>
              <th>Nguyên liệu cũ</th>
              <th>Đang dùng ở</th>
              <th>Nguyên liệu thay thế</th>
            </tr>
          </thead>
          <tbody>
            {!filteredAffected.length && (
              <tr>
                <td colSpan={3} className={styles.emptyFilter}>
                  Không có nguyên liệu nào phù hợp với bộ lọc hiện tại.
                </td>
              </tr>
            )}
            {filteredAffected.map(row => {
              const value = selected[row.entryId] ?? savedChoice(row)
              const compatibleIds = Array.isArray(row.compatibleCandidateIds)
                ? new Set(row.compatibleCandidateIds)
                : null
              const allOptions = data.candidates.filter(
                item =>
                  sameHandling(row, item) &&
                  (!compatibleIds ||
                    compatibleIds.has(item.entryId) ||
                    item.entryId === value),
              )
              const options = supplierFilter
                ? allOptions.filter(
                    item =>
                      item.supplierId === supplierFilter ||
                      item.entryId === value,
                  )
                : allOptions
              const supplierMatchCount = supplierFilter
                ? allOptions.filter(item => item.supplierId === supplierFilter)
                    .length
                : allOptions.length
              const auto = byId.get(row.autoToEntryId)
              const rawSuggested =
                !auto && row.suggestedToEntryId
                  ? byId.get(row.suggestedToEntryId)
                  : null
              const suggested =
                rawSuggested &&
                (!supplierFilter || rawSuggested.supplierId === supplierFilter)
                  ? rawSuggested
                  : null
              return (
                <tr key={row.entryId}>
                  <td>
                    <strong className={styles.name}>{row.name}</strong>
                    <span className={styles.meta}>
                      {handlingText(row)}
                      {row.category ? ` · ${row.category}` : ""}
                    </span>
                  </td>
                  <td className={styles.usage}>
                    <span>{row.dishCount} món</span>
                    {row.allergyCount > 0 && (
                      <span>{row.allergyCount} khai báo dị ứng của lớp</span>
                    )}
                    {Number(row.stockQuantity) > 0 && (
                      <span>
                        Còn trong kho: {Number(Number(row.stockQuantity).toFixed(3)).toLocaleString("vi-VN", { maximumFractionDigits: 3 })} {row.unit}
                      </span>
                    )}
                  </td>
                  <td className={styles.choice}>
                    {row.replacement?.appliedAt ? (
                      <span className={styles.done}>
                        Đã đổi sang “{row.replacement.name}” của{" "}
                        {row.replacement.supplierName}
                      </span>
                    ) : !completed ? (
                      <span className={styles.meta}>
                        Chờ Ban Giám hiệu chọn sau khi hợp đồng kết thúc và liên kết NCC mới
                      </span>
                    ) : !canEdit ? (
                      <span className={styles.meta}>
                        Chờ Ban Giám hiệu chọn nguyên liệu thay thế khi liên kết NCC mới
                      </span>
                    ) : (
                      <>
                        <TextField
                          select
                          size="small"
                          fullWidth
                          value={value}
                          disabled={!canEdit || busy}
                          onChange={event =>
                            setSelected(previous => ({
                              ...previous,
                              [row.entryId]: event.target.value,
                            }))
                          }
                          slotProps={{
                            htmlInput: {
                              "aria-label": `Nguyên liệu thay thế cho ${row.name}`,
                            },
                          }}
                        >
                          <MenuItem value="">Chưa chọn</MenuItem>
                          {options.map(item => (
                            <MenuItem key={item.entryId} value={item.entryId}>
                              {candidateLabel(item)}
                            </MenuItem>
                          ))}
                        </TextField>
                        {!value && suggested && (
                          <small className={styles.suggestNote}>
                            Gợi ý: “{suggested.name}” của{" "}
                            {suggested.supplierName}.{" "}
                            {canEdit && (
                              <button
                                type="button"
                                className={styles.linkButton}
                                onClick={() =>
                                  setSelected(previous => ({
                                    ...previous,
                                    [row.entryId]: suggested.entryId,
                                  }))
                                }
                              >
                                Chọn gợi ý này
                              </button>
                            )}
                          </small>
                        )}
                        {!value && !suggested && (
                          <small className={styles.missingNote}>
                            {supplierMatchCount
                              ? "Chưa chọn nguyên liệu thay thế."
                              : supplierFilter
                                ? "NCC đang lọc chưa có nguyên liệu cùng loại phù hợp."
                                : "Chưa có nhà cung cấp nào có nguyên liệu cùng loại để thay thế."}
                          </small>
                        )}
                      </>
                    )}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

      {error && <Alert severity="error">{error}</Alert>}
      {canEdit && (
        <div className={styles.actions}>
          {changes.length > 0 && (
            <Button disabled={busy} onClick={() => setSelected({})}>
              Bỏ thay đổi
            </Button>
          )}
          <Button
            variant="contained"
            disabled={busy || !changes.length}
            onClick={save}
          >
            {busy
              ? "Đang lưu…"
              : completed
                ? "Đổi sang nguyên liệu đã chọn"
                : "Lưu nguyên liệu thay thế"}
          </Button>
        </div>
      )}
    </section>
  )
}

ReplacementTable.propTypes = {
  data: PropTypes.object.isRequired,
  canEdit: PropTypes.bool,
  onSaved: PropTypes.func.isRequired,
}

export default ReplacementTable
