import React, { Children, isValidElement, useMemo } from "react"
import PropTypes from "prop-types"
import { ListSubheader, MenuItem, Select } from "@mui/material"
import { ChevronDown } from "lucide-react"
import styles from "./CleanSelect.module.scss"

function flattenNodeList(children, nodes = [], labels = new Map(), keyPrefix = "cs") {
  Children.toArray(children).forEach((child, index) => {
    if (!isValidElement(child)) return
    if (child.type === React.Fragment) {
      flattenNodeList(child.props.children, nodes, labels, `${keyPrefix}-${index}`)
      return
    }
    if (child.type === "optgroup") {
      nodes.push(
        <ListSubheader key={`${keyPrefix}-grp-${index}`} className={styles.groupHeader} disableSticky>
          {child.props.label}
        </ListSubheader>,
      )
      flattenNodeList(child.props.children, nodes, labels, `${keyPrefix}-grp-${index}`)
      return
    }
    if (child.type === "option") {
      const optVal = child.props.value == null ? "" : String(child.props.value)
      labels.set(optVal, child.props.children)
      nodes.push(
        <MenuItem
          key={`${keyPrefix}-opt-${index}-${optVal}`}
          value={optVal}
          disabled={Boolean(child.props.disabled)}
          title={child.props.title}
          className={styles.menuItem}
        >
          {child.props.children}
        </MenuItem>,
      )
    }
  })
  return { nodes, labels }
}

const DEFAULT_ICON_COMPONENT = React.forwardRef(function CleanSelectIcon({ className }, ref) {
  return <ChevronDown ref={ref} aria-hidden="true" className={className} />
})

/**
 * Dropdown chuẩn FoodPrint thay cho `<select>` + chevron ngoài: dùng MUI Select
 * để tránh mũi tên tam giác kép của trình duyệt và luôn chỉ hiển thị một chevron ngoài cùng.
 */
export default function CleanSelect({
  id,
  name,
  value,
  onChange,
  disabled = false,
  required = false,
  title,
  size = "sm",
  tone = "default",
  borderless = false,
  hasLeftIcon = false,
  wideLeftIcon = false,
  isPlaceholder = false,
  error = false,
  className = "",
  style,
  "aria-label": ariaLabel,
  "aria-invalid": ariaInvalid,
  children,
}) {
  const { nodes, labels } = useMemo(() => flattenNodeList(children), [children])
  const normalizedValue = value == null ? "" : String(value)

  const handleChange = event => {
    if (!onChange) return
    const nextValue = event?.target?.value ?? ""
    onChange({
      ...event,
      target: {
        ...(event?.target || {}),
        name,
        id,
        value: nextValue,
      },
      currentTarget: {
        ...(event?.currentTarget || {}),
        name,
        id,
        value: nextValue,
      },
    })
  }

  const rootClassName = [
    styles.select,
    size === "compact" && styles.compact,
    size === "md" && styles.md,
    size === "lg" && styles.lg,
    tone === "soft" && styles.soft,
    borderless && styles.borderless,
    hasLeftIcon && styles.withLeftIcon,
    wideLeftIcon && styles.withWideLeftIcon,
    isPlaceholder && styles.isPlaceholder,
    error && styles.hasError,
    className,
  ]
    .filter(Boolean)
    .join(" ")

  return (
    <Select
      id={id}
      name={name}
      value={normalizedValue}
      onChange={handleChange}
      disabled={disabled}
      required={required}
      displayEmpty
      title={title}
      className={rootClassName}
      style={style}
      IconComponent={DEFAULT_ICON_COMPONENT}
      renderValue={selected => {
        const key = selected == null ? "" : String(selected)
        return labels.has(key) ? labels.get(key) : key
      }}
      inputProps={{
        ...(ariaLabel ? { "aria-label": ariaLabel } : {}),
        ...(ariaInvalid !== undefined ? { "aria-invalid": ariaInvalid } : {}),
      }}
      SelectDisplayProps={{
        ...(title ? { title } : {}),
        ...(ariaLabel ? { "aria-label": ariaLabel } : {}),
      }}
      MenuProps={{
        disableScrollLock: true,
        sx: { zIndex: 1600 },
        slotProps: { paper: { className: styles.menuPaper } },
      }}
    >
      {nodes}
    </Select>
  )
}

CleanSelect.propTypes = {
  id: PropTypes.string,
  name: PropTypes.string,
  value: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
  onChange: PropTypes.func,
  disabled: PropTypes.bool,
  required: PropTypes.bool,
  title: PropTypes.string,
  size: PropTypes.oneOf(["compact", "sm", "md", "lg"]),
  tone: PropTypes.oneOf(["default", "soft"]),
  borderless: PropTypes.bool,
  hasLeftIcon: PropTypes.bool,
  wideLeftIcon: PropTypes.bool,
  isPlaceholder: PropTypes.bool,
  error: PropTypes.bool,
  className: PropTypes.string,
  style: PropTypes.object,
  "aria-label": PropTypes.string,
  "aria-invalid": PropTypes.oneOfType([PropTypes.bool, PropTypes.string]),
  children: PropTypes.node,
}
