import React, { useMemo, useRef, useState } from "react"
import PropTypes from "prop-types"
import {
  Button,
  IconButton,
  InputAdornment,
  MenuItem,
  Popover,
  TextField,
} from "@mui/material"
import { Check, ChevronDown, Search, X } from "lucide-react"
import {
  UNCATEGORIZED_KEY,
  collectCategoryOptions,
  collectSupplierOptions,
  matchesVietnameseText,
} from "src/lib/contractTermination"
import styles from "./ReplacementPicker.module.scss"

/**
 * Ô chọn nguyên liệu thay thế tích hợp tìm kiếm, lọc nhà cung cấp và danh mục ngay trong dropdown của từng dòng.
 */
function ReplacementPicker({
  options,
  value,
  selectedOption,
  disabled,
  ariaLabel,
  onChange,
}) {
  const anchorRef = useRef(null)
  const [anchorEl, setAnchorEl] = useState(null)
  const [search, setSearch] = useState("")
  const [supplierFilter, setSupplierFilter] = useState("")
  const [categoryFilter, setCategoryFilter] = useState("")

  const open = Boolean(anchorEl)
  const supplierOptions = useMemo(
    () => collectSupplierOptions(options),
    [options],
  )
  const categoryOptions = useMemo(
    () => collectCategoryOptions(options),
    [options],
  )

  const filteredOptions = useMemo(() => {
    const query = search.trim()
    return options.filter(item => {
      if (supplierFilter && item.supplierId !== supplierFilter) return false
      if (categoryFilter) {
        const cat = item.category?.trim() || ""
        if (
          categoryFilter === UNCATEGORIZED_KEY
            ? cat !== ""
            : cat !== categoryFilter
        )
          return false
      }
      if (
        query &&
        !matchesVietnameseText(`${item.name} ${item.supplierName}`, query)
      )
        return false
      return true
    })
  }, [options, supplierFilter, categoryFilter, search])

  const openPicker = () => {
    if (disabled) return
    setSearch("")
    setSupplierFilter("")
    setCategoryFilter("")
    setAnchorEl(anchorRef.current)
  }

  const closePicker = () => setAnchorEl(null)

  const choose = nextId => {
    onChange(nextId)
    closePicker()
  }

  const hasFilter = Boolean(supplierFilter || categoryFilter || search.trim())
  const clearFilters = () => {
    setSupplierFilter("")
    setCategoryFilter("")
    setSearch("")
  }

  return (
    <>
      <div
        ref={anchorRef}
        className={`${styles.triggerWrap} ${disabled ? styles.disabled : ""}`}
      >
        <button
          type="button"
          className={styles.trigger}
          aria-label={ariaLabel}
          aria-expanded={open}
          disabled={disabled}
          onClick={openPicker}
        >
          <span
            className={
              selectedOption ? styles.selectedText : styles.placeholder
            }
          >
            {selectedOption
              ? `${selectedOption.name} – ${selectedOption.supplierName}`
              : "Chọn nguyên liệu thay thế…"}
          </span>
          <ChevronDown size={16} className={styles.chevron} />
        </button>
        {selectedOption && !disabled && (
          <button
            type="button"
            className={styles.clearBtn}
            aria-label="Bỏ chọn nguyên liệu thay thế"
            onClick={() => onChange("")}
          >
            <X size={14} />
          </button>
        )}
      </div>

      <Popover
        open={open}
        anchorEl={anchorEl}
        onClose={closePicker}
        anchorOrigin={{ vertical: "bottom", horizontal: "left" }}
        transformOrigin={{ vertical: "top", horizontal: "left" }}
        slotProps={{
          paper: { className: styles.paper },
        }}
      >
        <div className={styles.popoverBody}>
          <TextField
            autoFocus
            size="small"
            fullWidth
            placeholder="Tìm tên nguyên liệu hoặc NCC…"
            value={search}
            onChange={event => setSearch(event.target.value)}
            slotProps={{
              input: {
                startAdornment: (
                  <InputAdornment position="start">
                    <Search size={15} />
                  </InputAdornment>
                ),
                endAdornment: search ? (
                  <InputAdornment position="end">
                    <IconButton
                      size="small"
                      aria-label="Xóa từ khóa"
                      onClick={() => setSearch("")}
                    >
                      <X size={14} />
                    </IconButton>
                  </InputAdornment>
                ) : null,
              },
            }}
          />

          {(supplierOptions.length > 0 || categoryOptions.length > 0) && (
            <div className={styles.filterRow}>
              <TextField
                select
                size="small"
                fullWidth
                label="Nhà cung cấp"
                value={supplierFilter}
                onChange={event => setSupplierFilter(event.target.value)}
                slotProps={{
                  inputLabel: { shrink: true },
                  select: { displayEmpty: true },
                }}
              >
                <MenuItem value="">Tất cả NCC</MenuItem>
                {supplierOptions.map(option => (
                  <MenuItem key={option.value} value={option.value}>
                    {option.label}
                  </MenuItem>
                ))}
              </TextField>

              <TextField
                select
                size="small"
                fullWidth
                label="Danh mục"
                value={categoryFilter}
                onChange={event => setCategoryFilter(event.target.value)}
                slotProps={{
                  inputLabel: { shrink: true },
                  select: { displayEmpty: true },
                }}
              >
                <MenuItem value="">Tất cả danh mục</MenuItem>
                {categoryOptions.map(option => (
                  <MenuItem key={option.value} value={option.value}>
                    {option.label}
                  </MenuItem>
                ))}
              </TextField>
            </div>
          )}

          <div className={styles.list}>
            {selectedOption && (
              <button
                type="button"
                className={styles.resetOption}
                onClick={() => choose("")}
              >
                Bỏ chọn (Chưa chọn)
              </button>
            )}

            {filteredOptions.length > 0 ? (
              filteredOptions.map(item => {
                const active = item.entryId === value
                return (
                  <button
                    key={item.entryId}
                    type="button"
                    className={`${styles.option} ${active ? styles.optionActive : ""}`}
                    title={`${item.name} – ${item.supplierName}${item.category ? ` · ${item.category}` : ""}${item.unit ? ` · ĐVT: ${item.unit}` : ""}`}
                    onClick={() => choose(item.entryId)}
                  >
                    <span className={styles.optionText}>
                      <strong>{item.name}</strong>
                      <small>
                        {item.supplierName}
                        {item.category ? ` · ${item.category}` : ""}
                        {item.unit ? ` · ĐVT: ${item.unit}` : ""}
                      </small>
                    </span>
                    {active && (
                      <span className={styles.optionRight}>
                        <Check size={15} />
                      </span>
                    )}
                  </button>
                )
              })
            ) : (
              <div className={styles.empty}>
                <span>Không có nguyên liệu phù hợp.</span>
                {hasFilter && (
                  <Button size="small" onClick={clearFilters}>
                    Xóa lọc
                  </Button>
                )}
              </div>
            )}
          </div>
        </div>
      </Popover>
    </>
  )
}

ReplacementPicker.propTypes = {
  options: PropTypes.arrayOf(PropTypes.object).isRequired,
  value: PropTypes.string,
  selectedOption: PropTypes.object,
  disabled: PropTypes.bool,
  ariaLabel: PropTypes.string.isRequired,
  onChange: PropTypes.func.isRequired,
}

export default ReplacementPicker
