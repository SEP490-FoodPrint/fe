import React, { useEffect, useMemo, useState } from "react"
import PropTypes from "prop-types"
import { Button, Chip, TextField } from "@mui/material"
import { ChevronDown, ChevronRight } from "lucide-react"
import { matchesVietnameseText, outcomeGroups } from "src/lib/contractTermination"
import styles from "./TerminationOutcome.module.scss"

const AUTO_EXPAND_MAX = 5

const initialExpanded = groups => {
  const map = {}
  for (const group of groups) map[group.key] = group.items.length <= AUTO_EXPAND_MAX
  return map
}

/** Những thay đổi hệ thống đã làm khi hợp đồng kết thúc. */
function TerminationOutcome({ outcome, supplierName }) {
  const groups = useMemo(
    () => outcomeGroups(outcome, supplierName),
    [outcome, supplierName],
  )
  const [expanded, setExpanded] = useState(() => initialExpanded(groups))
  const [groupSearch, setGroupSearch] = useState({})

  useEffect(() => {
    setExpanded(initialExpanded(groups))
    setGroupSearch({})
  }, [groups])

  const toggleGroup = key =>
    setExpanded(previous => ({ ...previous, [key]: !previous[key] }))

  const allExpanded =
    groups.length > 0 && groups.every(group => Boolean(expanded[group.key]))

  const toggleAll = () => {
    const next = !allExpanded
    const map = {}
    for (const group of groups) map[group.key] = next
    setExpanded(map)
  }

  return (
    <section className={styles.card}>
      <div className={styles.head}>
        <div>
          <h2 className={styles.title}>Những thay đổi khi hợp đồng kết thúc</h2>
          {groups.length > 0 && (
            <div className={styles.summaryRow}>
              {groups.map(group => (
                <Chip
                  key={group.key}
                  size="small"
                  variant={expanded[group.key] ? "filled" : "outlined"}
                  label={`${group.title}: ${group.items.length}`}
                  onClick={() => toggleGroup(group.key)}
                  className={styles.summaryChip}
                />
              ))}
            </div>
          )}
        </div>
        {groups.length > 1 && (
          <Button size="small" variant="text" onClick={toggleAll}>
            {allExpanded ? "Thu gọn tất cả" : "Mở tất cả"}
          </Button>
        )}
      </div>

      {groups.length ? (
        <div className={styles.groups}>
          {groups.map(group => {
            const isOpen = Boolean(expanded[group.key])
            const query = groupSearch[group.key] || ""
            const visibleItems =
              isOpen && query.trim()
                ? group.items.filter(line => matchesVietnameseText(line, query))
                : group.items

            return (
              <div key={group.key} className={styles.group}>
                <button
                  type="button"
                  className={styles.groupHeader}
                  aria-expanded={isOpen}
                  onClick={() => toggleGroup(group.key)}
                >
                  <span className={styles.groupHeaderLeft}>
                    {isOpen ? (
                      <ChevronDown size={16} />
                    ) : (
                      <ChevronRight size={16} />
                    )}
                    <span className={styles.groupTitle}>{group.title}</span>
                  </span>
                  <Chip
                    size="small"
                    label={`${group.items.length} mục`}
                    variant="outlined"
                  />
                </button>

                {isOpen && (
                  <div className={styles.groupBody}>
                    {group.hint && <p className={styles.hint}>{group.hint}</p>}
                    {group.items.length > 10 && (
                      <TextField
                        size="small"
                        placeholder={`Tìm nhanh trong ${group.title.toLowerCase()}…`}
                        value={query}
                        onChange={event =>
                          setGroupSearch(previous => ({
                            ...previous,
                            [group.key]: event.target.value,
                          }))
                        }
                        className={styles.searchField}
                      />
                    )}
                    <ul
                      className={`${styles.list} ${visibleItems.length > 8 ? styles.listScroll : ""}`}
                    >
                      {visibleItems.length > 0 ? (
                        visibleItems.map((line, index) => (
                          <li key={`${group.key}-${index}`}>{line}</li>
                        ))
                      ) : (
                        <li className={styles.noMatch}>
                          Không có mục nào khớp từ khóa đang tìm.
                        </li>
                      )}
                    </ul>
                  </div>
                )}
              </div>
            )
          })}
        </div>
      ) : (
        <p className={styles.empty}>
          Không có món ăn, thực đơn, dị ứng, hàng trong kho hay đơn hàng nào bị
          ảnh hưởng.
        </p>
      )}
    </section>
  )
}

TerminationOutcome.propTypes = {
  outcome: PropTypes.object.isRequired,
  supplierName: PropTypes.string.isRequired,
}

export default TerminationOutcome
