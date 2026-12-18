import React from "react"
import PropTypes from "prop-types"
import { Box, MenuItem, TextField, Typography } from "@mui/material"
import styles from "./ListToolbar.module.scss"

/** Tiêu đề màn (không đóng khung) + nút hành động bên phải. */
export function PageTitleBar({ icon, title, actions, before }) {
  return (
    <Box className={styles.titleBar}>
      <Box className={styles.titleGroup}>
        {before}
        {icon && <Box className={styles.iconBadge}>{icon}</Box>}
        <Typography variant="h5" component="h1" className={styles.title}>
          {title}
        </Typography>
      </Box>
      {actions && <Box className={styles.actions}>{actions}</Box>}
    </Box>
  )
}

PageTitleBar.propTypes = {
  icon: PropTypes.node,
  title: PropTypes.node.isRequired,
  actions: PropTypes.node,
  before: PropTypes.node,
}

/** Hàng lọc: nhóm bên trái (nút lọc nhanh), nhóm bên phải (ô chọn, tìm kiếm). */
export function ToolbarRow({ left, right, divider = false }) {
  return (
    <Box className={`${styles.toolbar} ${divider ? styles.toolbarDivider : ""}`}>
      <Box className={styles.toolbarGroup}>{left}</Box>
      {right && <Box className={styles.toolbarGroup}>{right}</Box>}
    </Box>
  )
}

ToolbarRow.propTypes = {
  left: PropTypes.node,
  right: PropTypes.node,
  divider: PropTypes.bool,
}

/** Nút lọc dạng viên kèm số đếm. items: [{ id, label, count? }] */
export function FilterPills({ items, value, onChange, ariaLabel }) {
  return (
    <Box className={styles.pills} role="tablist" aria-label={ariaLabel}>
      {items.map(item => {
        const active = value === item.id
        return (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={active}
            className={`${styles.pill} ${active ? styles.pillActive : ""}`}
            onClick={() => onChange(item.id)}
          >
            {item.icon}
            {item.label}
            {item.count !== undefined && <span className={styles.pillCount}>{item.count}</span>}
          </button>
        )
      })}
    </Box>
  )
}

FilterPills.propTypes = {
  items: PropTypes.arrayOf(
    PropTypes.shape({
      id: PropTypes.string.isRequired,
      label: PropTypes.node.isRequired,
      count: PropTypes.number,
      icon: PropTypes.node,
    }),
  ).isRequired,
  value: PropTypes.string,
  onChange: PropTypes.func.isRequired,
  ariaLabel: PropTypes.string,
}

/** Ô chọn gọn: tên bộ lọc nằm trong ô ("Thời gian: Sắp tới"), không có nhãn nổi. options: [{ value, label }] */
export function InlineSelect({ name, value, options, onChange, minWidth, disabled = false }) {
  return (
    <TextField
      select
      size="small"
      value={value}
      disabled={disabled}
      onChange={e => onChange(e.target.value)}
      className={styles.select}
      sx={minWidth ? { minWidth } : undefined}
      slotProps={{
        htmlInput: { "aria-label": name },
        select: {
          displayEmpty: true,
          renderValue: selected => (
            <span className={styles.selectValue}>
              <span className={styles.selectName}>{name}:</span>
              {options.find(option => option.value === selected)?.label ?? ""}
            </span>
          ),
        },
      }}
    >
      {options.map(option => (
        <MenuItem key={option.value} value={option.value}>
          {option.label}
        </MenuItem>
      ))}
    </TextField>
  )
}

InlineSelect.propTypes = {
  name: PropTypes.string.isRequired,
  value: PropTypes.string.isRequired,
  options: PropTypes.arrayOf(PropTypes.shape({ value: PropTypes.string, label: PropTypes.node })).isRequired,
  onChange: PropTypes.func.isRequired,
  minWidth: PropTypes.number,
  disabled: PropTypes.bool,
}

/** Một phần nội dung: tiêu đề nhỏ phía trên, nội dung bên dưới (không đóng khung). */
export function Section({ title, extra, children }) {
  return (
    <Box className={styles.section}>
      {(title || extra) && (
        <Box className={styles.sectionHead}>
          {title && (
            <Typography variant="subtitle1" component="h2" className={styles.sectionTitle}>
              {title}
            </Typography>
          )}
          {extra}
        </Box>
      )}
      {children}
    </Box>
  )
}

Section.propTypes = {
  title: PropTypes.node,
  extra: PropTypes.node,
  children: PropTypes.node,
}

export { styles as listToolbarStyles }
