import React, { useEffect, useMemo, useState } from "react"
import PropTypes from "prop-types"
import {
  Alert,
  Autocomplete,
  Button,
  Checkbox,
  Chip,
  DialogActions,
  DialogContent,
  IconButton,
  TextField,
  Tooltip,
} from "@mui/material"
import { CheckCircle2, Plus, RotateCcw, Save, ShieldCheck, Trash2 } from "lucide-react"
import PortionStepper from "src/pages/SCHOOL/DailyMealConfirm/component/PortionStepper"
import MealPortionService from "src/services/MealPortionService"
import { groupAllergyRows } from "src/utils/allergyGroups"
import styles from "./ClassAllergyEditor.module.scss"

const errorMessage = (failure, fallback) =>
  failure?.response?.data?.message || failure?.message || fallback

const SELECT_ALL_ID = "__SELECT_ALL__"
const MAX_VISIBLE_TAGS = 6

const foldText = text =>
  String(text || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[đĐ]/g, "d")
    .toLowerCase()
    .trim()

/** Lọc theo tên nguyên liệu: có dấu thì khớp đúng dấu; không dấu thì khớp theo tiền tố từ. */
const matchesIngredientQuery = (name, rawQuery) => {
  const qLower = String(rawQuery || "").toLowerCase().trim()
  if (!qLower) return true
  const qFold = foldText(qLower)
  const nameLower = String(name || "").toLowerCase()

  // Người dùng gõ có dấu (VD: "bò", "cá", "lạc") -> chỉ khớp đúng dấu, tránh lẫn "bột", "cà", "lách"
  if (qLower !== qFold) {
    const tokens = qLower.split(/\s+/).filter(Boolean)
    return tokens.every(token => nameLower.includes(token))
  }

  // Người dùng gõ không dấu (VD: "tom", "thit bo") -> khớp không dấu theo đầu từ hoặc chuỗi
  const foldedName = foldText(nameLower)
  const nameWords = foldedName.split(/[\s,()/+.-]+/).filter(Boolean)
  const tokens = qFold.split(/\s+/).filter(Boolean)
  return tokens.every(
    token =>
      nameWords.some(word => word.startsWith(token)) || foldedName.includes(token),
  )
}

let nextKey = 0
const newGroup = (items = [], count = "") => ({ key: `g${nextKey++}`, items, count })

const initialGroupsFrom = (allergies, startWithEmptyRow) => {
  const current = groupAllergyRows(allergies || [])
  if (current.length) {
    return current.map(group => newGroup(group.items, Number(group.count)))
  }
  return startWithEmptyRow ? [newGroup()] : []
}

const serializeGroups = groups =>
  JSON.stringify(
    groups
      .filter(group => group.items.length || group.count !== "")
      .map(group => ({
        ids: group.items.map(item => item.ingredientEntryId).sort(),
        count: Number(group.count) || 0,
      })),
  )

/**
 * Trình chỉnh sửa danh sách nhóm dị ứng của lớp (dùng cho trang Dị ứng của lớp và hộp thoại cập nhật nhanh).
 */
export default function ClassAllergyEditor({
  active = true,
  variant = "page",
  allergies = [],
  maxStudents = 0,
  onSaved,
  onCancel,
  onSummaryChange,
}) {
  const isDialog = variant === "dialog"
  const [options, setOptions] = useState([])
  const [loadingOptions, setLoadingOptions] = useState(false)
  const [groups, setGroups] = useState(() => initialGroupsFrom(allergies, isDialog))
  const [error, setError] = useState("")
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!active) return undefined
    let mounted = true
    setError("")
    setGroups(initialGroupsFrom(allergies, isDialog))
    setLoadingOptions(true)
    MealPortionService.getClassAllergyOptions()
      .then(response => {
        if (mounted) setOptions(Array.isArray(response?.data) ? response.data : [])
      })
      .catch(failure => {
        if (mounted) setError(errorMessage(failure, "Không tải được danh sách nguyên liệu."))
      })
      .finally(() => {
        if (mounted) setLoadingOptions(false)
      })
    return () => {
      mounted = false
    }
  }, [active, allergies, isDialog])

  // Gộp nguyên liệu đã khai trước đó (có thể không còn trong danh sách NCC liên kết) vào lựa chọn
  const allOptions = useMemo(() => {
    const known = new Set(options.map(option => option.ingredientEntryId))
    const extra = new Map()
    for (const group of groups) {
      for (const item of group.items) {
        if (!known.has(item.ingredientEntryId)) extra.set(item.ingredientEntryId, item)
      }
    }
    return [...extra.values(), ...options]
  }, [options, groups])

  const optionById = useMemo(
    () => new Map(allOptions.map(option => [option.ingredientEntryId, option])),
    [allOptions],
  )

  const filled = useMemo(
    () => groups.filter(group => group.items.length || group.count !== ""),
    [groups],
  )
  const total = useMemo(
    () => filled.reduce((sum, group) => sum + (Number(group.count) || 0), 0),
    [filled],
  )

  const baselineSerialized = useMemo(
    () => serializeGroups(initialGroupsFrom(allergies, false)),
    [allergies],
  )
  const dirty = useMemo(
    () => serializeGroups(groups) !== baselineSerialized,
    [groups, baselineSerialized],
  )

  useEffect(() => {
    onSummaryChange?.({
      total,
      groupCount: filled.length,
      dirty,
    })
  }, [total, filled.length, dirty, onSummaryChange])

  const groupError = group => {
    if (!group.items.length && group.count === "") return ""
    if (!group.items.length) return "Chọn ít nhất một nguyên liệu"
    const value = Number(group.count)
    if (group.count === "" || !Number.isInteger(value) || value < 1) {
      return "Nhập từ 1 em"
    }
    return ""
  }

  const setKey = group =>
    group.items.map(item => item.ingredientEntryId).sort().join("|")
  const duplicate = filled.some(
    (group, index) =>
      group.items.length &&
      filled.findIndex(other => setKey(other) === setKey(group)) !== index,
  )
  const totalError =
    maxStudents && total > maxStudents
      ? `Tổng ${total} học sinh vượt sĩ số đăng ký (${maxStudents} em).`
      : ""
  const valid = filled.every(group => !groupError(group)) && !duplicate && !totalError
  const stepperMax = Math.max(1, Number(maxStudents) || 999)

  const update = (key, patch) =>
    setGroups(current =>
      current.map(group => (group.key === key ? { ...group, ...patch } : group)),
    )

  const addGroup = () => {
    if (saving || groups.length >= 50) return
    setGroups(current => [...current, newGroup([], 1)])
  }

  const reset = () => {
    setError("")
    setGroups(initialGroupsFrom(allergies, isDialog))
  }

  const save = async () => {
    if (!valid || saving) return
    setSaving(true)
    setError("")
    try {
      await MealPortionService.saveClassAllergies(
        filled.map(group => ({
          ingredientEntryIds: group.items.map(item => item.ingredientEntryId),
          affectedCount: Number(group.count),
        })),
      )
      onSaved?.()
    } catch (failure) {
      setError(errorMessage(failure, "Không lưu được hồ sơ dị ứng."))
    } finally {
      setSaving(false)
    }
  }

  const rowsContent = (
    <>
      {error && (
        <div className={styles.alertSlot}>
          <Alert severity="warning">{error}</Alert>
        </div>
      )}

      {groups.length === 0 ? (
        <div className={styles.emptyState}>
          <span className={styles.emptyIcon} aria-hidden="true">
            <ShieldCheck size={22} />
          </span>
          <h3>Chưa có nhóm dị ứng nào</h3>
          <p>
            Thêm nhóm nguyên liệu cần tránh để tự động trừ suất thường và cảnh báo cho bếp khi lên thực đơn.
          </p>
          <Button
            variant="contained"
            disableElevation
            startIcon={<Plus size={16} />}
            disabled={saving}
            onClick={addGroup}
          >
            Thêm nhóm đầu tiên
          </Button>
        </div>
      ) : (
        <div className={styles.listSurface}>
          {!isDialog && (
            <div className={styles.listColsHead} aria-hidden="true">
              <span>Nhóm</span>
              <span>Nguyên liệu cần tránh</span>
              <span className={styles.colRight}>Số học sinh</span>
              <span />
            </div>
          )}

          {groups.map((group, index) => {
            const message = groupError(group)
            return (
              <div
                key={group.key}
                className={`${styles.row} ${isDialog ? styles.rowDialog : ""} ${
                  message ? styles.rowError : ""
                }`}
              >
                <div className={styles.rowIndexCell}>
                  <span className={styles.indexBadge} aria-label={`Nhóm ${index + 1}`}>
                    {index + 1}
                  </span>
                </div>

                <div className={styles.rowIngredients}>
                  <Autocomplete
                    multiple
                    disableCloseOnSelect
                    options={allOptions}
                    loading={loadingOptions}
                    value={group.items.map(
                      item => optionById.get(item.ingredientEntryId) || item,
                    )}
                    filterOptions={(opts, state) => {
                      const rawQuery = String(state.inputValue || "").trim()
                      const filtered = rawQuery
                        ? opts.filter(option =>
                            matchesIngredientQuery(option.name, rawQuery),
                          )
                        : opts
                      if (!filtered.length) return []
                      return [
                        {
                          ingredientEntryId: SELECT_ALL_ID,
                          name: "Chọn tất cả",
                          __selectAll: true,
                          matchingOptions: filtered,
                          isFiltered: Boolean(rawQuery),
                        },
                        ...filtered,
                      ]
                    }}
                    onChange={(_, value, _reason, details) => {
                      let nextItems
                      if (details?.option?.__selectAll) {
                        const matching = details.option.matchingOptions || []
                        const selectedIds = new Set(
                          group.items.map(item => item.ingredientEntryId),
                        )
                        const matchingIds = new Set(
                          matching.map(item => item.ingredientEntryId),
                        )
                        const allMatched =
                          matching.length > 0 &&
                          matching.every(item =>
                            selectedIds.has(item.ingredientEntryId),
                          )
                        if (allMatched) {
                          nextItems = group.items.filter(
                            item => !matchingIds.has(item.ingredientEntryId),
                          )
                        } else {
                          const existing = [...group.items]
                          for (const option of matching) {
                            if (!selectedIds.has(option.ingredientEntryId)) {
                              existing.push({
                                ingredientEntryId: option.ingredientEntryId,
                                name: option.name,
                              })
                            }
                          }
                          nextItems = existing
                        }
                      } else {
                        nextItems = value
                          .filter(option => !option.__selectAll)
                          .map(option => ({
                            ingredientEntryId: option.ingredientEntryId,
                            name: option.name,
                          }))
                      }
                      update(group.key, {
                        items: nextItems,
                        ...(nextItems.length > 0 && group.count === ""
                          ? { count: 1 }
                          : {}),
                      })
                    }}
                    getOptionLabel={option => option.name}
                    isOptionEqualToValue={(option, value) =>
                      option.ingredientEntryId === value.ingredientEntryId
                    }
                    noOptionsText={
                      loadingOptions ? "Đang tải..." : "Không có nguyên liệu phù hợp"
                    }
                    renderTags={(value, getTagProps) => {
                      const shown =
                        value.length > MAX_VISIBLE_TAGS
                          ? value.slice(0, MAX_VISIBLE_TAGS - 1)
                          : value
                      return (
                        <>
                          {shown.map((option, tagIndex) => (
                            <Chip
                              {...getTagProps({ index: tagIndex })}
                              key={option.ingredientEntryId}
                              size="small"
                              className={styles.tagChip}
                              label={option.name}
                            />
                          ))}
                          {value.length > MAX_VISIBLE_TAGS && (
                            <Chip
                              size="small"
                              className={styles.moreChip}
                              label={`+${value.length - (MAX_VISIBLE_TAGS - 1)} nguyên liệu`}
                            />
                          )}
                        </>
                      )
                    }}
                    renderOption={(props, option, { selected: isSelected }) => {
                      if (option.__selectAll) {
                        const matching = option.matchingOptions || []
                        const selectedIds = new Set(
                          group.items.map(item => item.ingredientEntryId),
                        )
                        const allChecked =
                          matching.length > 0 &&
                          matching.every(item =>
                            selectedIds.has(item.ingredientEntryId),
                          )
                        const someChecked =
                          !allChecked &&
                          matching.some(item =>
                            selectedIds.has(item.ingredientEntryId),
                          )
                        return (
                          <li
                            {...props}
                            key={SELECT_ALL_ID}
                            className={`${props.className || ""} ${styles.selectAllOption}`}
                          >
                            <Checkbox
                              size="small"
                              checked={allChecked}
                              indeterminate={someChecked}
                              sx={{ mr: 1, p: 0.5 }}
                            />
                            <div className={styles.selectAllText}>
                              <span>
                                {option.isFiltered
                                  ? `Chọn tất cả kết quả (${matching.length})`
                                  : `Chọn tất cả (${matching.length})`}
                              </span>
                              <small>
                                {allChecked ? "Bấm để bỏ chọn" : "Chọn nhanh theo bộ lọc"}
                              </small>
                            </div>
                          </li>
                        )
                      }
                      return (
                        <li {...props} key={option.ingredientEntryId}>
                          <Checkbox
                            size="small"
                            checked={isSelected}
                            sx={{ mr: 1, p: 0.5 }}
                          />
                          <div className={styles.optionText}>
                            <span>{option.name}</span>
                            <small>
                              {[
                                option.category,
                                option.supplierName && `NCC: ${option.supplierName}`,
                              ]
                                .filter(Boolean)
                                .join(" · ")}
                            </small>
                          </div>
                        </li>
                      )
                    }}
                    renderInput={params => (
                      <TextField
                        {...params}
                        size="small"
                        className={styles.ingredientInput}
                        placeholder={
                          group.items.length
                            ? "Thêm nguyên liệu..."
                            : "Tìm & chọn nguyên liệu tránh..."
                        }
                        error={Boolean(message) && !group.items.length}
                        helperText={!group.items.length && message ? message : undefined}
                      />
                    )}
                  />
                </div>

                <div className={styles.rowCount}>
                  <PortionStepper
                    size="md"
                    min={1}
                    max={stepperMax}
                    label={`số học sinh nhóm ${index + 1}`}
                    value={group.count}
                    disabled={saving}
                    onChange={value => update(group.key, { count: value })}
                  />
                  {Boolean(message) && Boolean(group.items.length) && (
                    <span className={styles.fieldError}>{message}</span>
                  )}
                </div>

                <div className={styles.rowDelete}>
                  <Tooltip title="Xoá nhóm">
                    <span>
                      <IconButton
                        size="small"
                        className={styles.deleteBtn}
                        aria-label={`Xoá nhóm ${index + 1}`}
                        disabled={saving}
                        onClick={() =>
                          setGroups(current =>
                            current.filter(item => item.key !== group.key),
                          )
                        }
                      >
                        <Trash2 size={16} />
                      </IconButton>
                    </span>
                  </Tooltip>
                </div>
              </div>
            )
          })}
        </div>
      )}

      {(duplicate || totalError || (!filled.length && allergies.length > 0)) && (
        <div className={styles.alertSlot}>
          {duplicate && (
            <Alert severity="warning">
              Có hai nhóm trùng đúng một tập nguyên liệu. Hãy gộp số học sinh vào một nhóm.
            </Alert>
          )}
          {totalError && <Alert severity="warning">{totalError}</Alert>}
          {!filled.length && allergies.length > 0 && (
            <Alert severity="info">
              Bạn đã xoá hết nhóm dị ứng. Lưu lúc này sẽ xoá toàn bộ hồ sơ dị ứng của lớp.
            </Alert>
          )}
        </div>
      )}
    </>
  )

  if (isDialog) {
    return (
      <>
        <DialogContent dividers sx={{ p: 0 }}>
          <div className={styles.dialogHeaderHint}>
            Em dị ứng nhiều món (VD: Sữa và Lạc) thì gộp vào cùng 1 nhóm để không tính trùng.
            {groups.length > 0 && (
              <Button
                size="small"
                startIcon={<Plus size={15} />}
                disabled={saving || groups.length >= 50}
                onClick={addGroup}
              >
                Thêm nhóm
              </Button>
            )}
          </div>
          {rowsContent}
        </DialogContent>
        <DialogActions sx={{ px: 3, py: 1.75, justifyContent: "space-between" }}>
          <span className={styles.dialogTotal}>
            Tổng: <strong>{total}</strong>/{maxStudents || "–"} em
          </span>
          <div className={styles.footerButtons}>
            <Button onClick={onCancel} disabled={saving}>
              Huỷ
            </Button>
            <Button
              variant="contained"
              disableElevation
              onClick={save}
              disabled={!valid || saving}
              startIcon={<Save size={16} />}
            >
              {saving ? "Đang lưu..." : "Lưu"}
            </Button>
          </div>
        </DialogActions>
      </>
    )
  }

  return (
    <section className={styles.card} aria-label="Danh sách nhóm dị ứng">
      <div className={styles.cardHead}>
        <div className={styles.cardHeadText}>
          <h2>Danh sách nhóm dị ứng</h2>
        </div>
        {groups.length > 0 && (
          <Button
            variant="outlined"
            startIcon={<Plus size={16} />}
            disabled={saving || groups.length >= 50}
            onClick={addGroup}
          >
            Thêm nhóm
          </Button>
        )}
      </div>

      {rowsContent}

      <footer className={styles.cardFooter}>
        <div className={styles.footerStatus}>
          {dirty ? (
            <span className={styles.dirtyHint}>
              <span className={styles.statusDotAmber} />
              Có thay đổi chưa lưu
            </span>
          ) : (
            <span className={styles.cleanHint}>
              <CheckCircle2 size={15} aria-hidden="true" />
              Đã đồng bộ ({total} em dị ứng)
            </span>
          )}
        </div>

        <div className={styles.footerButtons}>
          {dirty && (
            <Button
              variant="text"
              color="inherit"
              startIcon={<RotateCcw size={15} />}
              disabled={saving}
              onClick={reset}
            >
              Hoàn tác
            </Button>
          )}
          <Button
            variant="contained"
            disableElevation
            startIcon={<Save size={16} />}
            disabled={!valid || saving || !dirty}
            onClick={save}
          >
            {saving ? "Đang lưu..." : "Lưu thay đổi"}
          </Button>
        </div>
      </footer>
    </section>
  )
}

ClassAllergyEditor.propTypes = {
  active: PropTypes.bool,
  variant: PropTypes.oneOf(["page", "dialog"]),
  allergies: PropTypes.arrayOf(PropTypes.object),
  maxStudents: PropTypes.number,
  onSaved: PropTypes.func,
  onCancel: PropTypes.func,
  onSummaryChange: PropTypes.func,
}
