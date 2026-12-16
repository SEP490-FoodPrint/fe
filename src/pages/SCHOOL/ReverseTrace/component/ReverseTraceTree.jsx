import React, { useState } from "react"
import PropTypes from "prop-types"
import { Link } from "react-router-dom"
import { ArrowUpRight, Box, ChefHat, ChevronDown, ExternalLink, FlaskConical, Package, Truck, Users } from "lucide-react"
import ROUTER from "src/router/ROUTER"
import { formatDay, mealLabel } from "src/services/BlockchainProofService/traceAdapter"
import styles from "./ReverseTraceTree.module.scss"

function mealTraceHref(date, mealType) {
  if (!date || !mealType) return null
  const qs = new URLSearchParams({ date, mealType })
  return `${ROUTER.SCHOOL_KITCHEN_TRACEABILITY}?${qs.toString()}`
}

/** One expandable node; closed by default below the first level so the page stays readable. */
function Node({
  icon: Icon,
  title,
  meta,
  children,
  defaultOpen = false,
  highlight = false,
  onQuickOpen = null,
  quickLabel = "Mở nhanh",
  href = null,
  hrefLabel = "Truy xuất bữa",
}) {
  const [open, setOpen] = useState(defaultOpen)
  const hasChildren = Boolean(children)
  const clickableRow = hasChildren || Boolean(onQuickOpen)

  const handleRowClick = () => {
    if (hasChildren) setOpen(value => !value)
    else if (onQuickOpen) onQuickOpen()
  }

  return (
    <li className={styles.node}>
      <div className={`${styles.head} ${highlight ? styles.headOn : ""}`}>
        {clickableRow ? (
          <button
            type="button"
            className={styles.headMainBtn}
            onClick={handleRowClick}
            aria-expanded={hasChildren ? open : undefined}
          >
            <Icon size={16} aria-hidden="true" className={styles.icon} />
            <div className={styles.headBody}>
              <span className={styles.title}>{title}</span>
              {meta?.length > 0 && (
                <span className={styles.meta}>
                  {meta.filter(Boolean).map(item => (
                    <span key={item}>{item}</span>
                  ))}
                </span>
              )}
            </div>
          </button>
        ) : (
          <div className={styles.headMain}>
            <Icon size={16} aria-hidden="true" className={styles.icon} />
            <div className={styles.headBody}>
              <span className={styles.title}>{title}</span>
              {meta?.length > 0 && (
                <span className={styles.meta}>
                  {meta.filter(Boolean).map(item => (
                    <span key={item}>{item}</span>
                  ))}
                </span>
              )}
            </div>
          </div>
        )}
        <div className={styles.actions}>
          {onQuickOpen && (
            <button type="button" className={styles.quickBtn} onClick={onQuickOpen} title="Mở nhanh nút này để truy xuất">
              <ArrowUpRight size={14} aria-hidden="true" />
              <span>{quickLabel}</span>
            </button>
          )}
          {href && (
            <Link to={href} className={styles.quickLink} title="Mở trang truy xuất nguồn gốc bữa này">
              <ExternalLink size={13} aria-hidden="true" />
              <span>{hrefLabel}</span>
            </Link>
          )}
          {hasChildren && (
            <button
              type="button"
              className={styles.toggle}
              onClick={() => setOpen(value => !value)}
              aria-expanded={open}
            >
              <ChevronDown size={16} aria-hidden="true" className={open ? styles.chevronOpen : ""} />
              <span>{open ? "Thu gọn" : "Mở"}</span>
            </button>
          )}
        </div>
      </div>
      {hasChildren && open && <ul className={styles.children}>{children}</ul>}
    </li>
  )
}

Node.propTypes = {
  icon: PropTypes.elementType.isRequired,
  title: PropTypes.node.isRequired,
  meta: PropTypes.arrayOf(PropTypes.string),
  children: PropTypes.node,
  defaultOpen: PropTypes.bool,
  highlight: PropTypes.bool,
  onQuickOpen: PropTypes.func,
  quickLabel: PropTypes.string,
  href: PropTypes.string,
  hrefLabel: PropTypes.string,
}

/**
 * The two directions of the trace, side by side: where the material came from on
 * the left, where it ended up on the right. `rootId` marks the record the board
 * started from so it does not get lost in its own branch.
 */
export default function ReverseTraceTree({ result, onPick = null }) {
  const { suppliers, batches, seasoningMeals, root } = result
  const single = suppliers.length === 1 && suppliers[0].deliveries.length === 1
  const quickAction = (nodeType, id) => {
    if (!onPick || !id) return null
    if (root.nodeType === nodeType && root.id === id) return null
    return () => onPick({ nodeType, id })
  }

  return (
    <div className={styles.columns}>
      <section className={styles.column} aria-labelledby="trace-up-title">
        <h2 id="trace-up-title" className={styles.columnTitle}>
          <Truck size={18} aria-hidden="true" /> Nguồn gốc
        </h2>
        {suppliers.length === 0 ? (
          <p className={styles.empty}>Không tìm thấy nguồn gốc nguyên liệu của bản ghi này.</p>
        ) : (
          <ul className={styles.list}>
            {suppliers.map(supplier => (
              <Node key={supplier.id} icon={Truck} title={supplier.name} meta={[`${supplier.deliveries.length} phiếu giao`]} defaultOpen>
                {supplier.deliveries.map(delivery => (
                  <Node
                    key={delivery.id}
                    icon={Package}
                    title={`Phiếu giao ${delivery.deliveryNo}`}
                    meta={[delivery.receivedAt ? `Nhận ${delivery.receivedAtText}` : null, `${delivery.lots.length} lô`]}
                    defaultOpen={single}
                    highlight={root.nodeType === "delivery" && root.id === delivery.id}
                    onQuickOpen={quickAction("delivery", delivery.id)}
                  >
                    {delivery.lots.map(lot => (
                      <Node
                        key={lot.id}
                        icon={Box}
                        title={`Lô ${lot.lotCode}`}
                        meta={[lot.ingredientName]}
                        highlight={root.nodeType === "lot" && root.id === lot.id}
                        onQuickOpen={quickAction("lot", lot.id)}
                      />
                    ))}
                  </Node>
                ))}
              </Node>
            ))}
          </ul>
        )}
      </section>

      <section className={styles.column} aria-labelledby="trace-down-title">
        <h2 id="trace-down-title" className={styles.columnTitle}>
          <Users size={18} aria-hidden="true" /> Nơi đã dùng
        </h2>
        {batches.length === 0 && seasoningMeals.length === 0 ? (
          <p className={styles.empty}>Nguyên liệu này chưa được đưa vào mẻ nấu nào.</p>
        ) : (
          <ul className={styles.list}>
            {batches.map(batch => (
              <Node
                key={batch.id}
                icon={ChefHat}
                title={`Mẻ nấu ${batch.batchCode}`}
                meta={[formatDay(batch.serviceDate), mealLabel(batch), batch.dishes.join(", ") || null]}
                defaultOpen
                highlight={root.nodeType === "cooking-batch" && root.id === batch.id}
                onQuickOpen={quickAction("cooking-batch", batch.id)}
                href={mealTraceHref(batch.serviceDate, batch.mealType)}
              >
                {batch.samples.map(sample => (
                  <Node
                    key={sample.id}
                    icon={FlaskConical}
                    title={`Mẫu lưu · ${sample.dishName}`}
                    meta={[sample.sampledAt ? `Lưu ${sample.sampledAtText}` : null, sample.disposedAtText ? `Đã tiêu huỷ ${sample.disposedAtText}` : null]}
                    highlight={root.nodeType === "sample" && root.id === sample.id}
                    onQuickOpen={quickAction("sample", sample.id)}
                  />
                ))}
                {batch.classes.map(row => (
                  <Node
                    key={`${row.classId}:${row.dishName}`}
                    icon={Users}
                    title={`Lớp ${row.className}`}
                    meta={[row.dishName, `${row.portions} suất`, row.distributedAt ? `Phát ${row.distributedAtText}` : "Chưa phát"]}
                    highlight={Boolean(row.mealAllocationId) && root.nodeType === "allocation" && root.id === row.mealAllocationId}
                    onQuickOpen={quickAction("allocation", row.mealAllocationId)}
                  />
                ))}
                {batch.samples.length === 0 && batch.classes.length === 0 && (
                  <li className={styles.leafEmpty}>Mẻ này chưa có mẫu lưu và chưa phát cho lớp nào.</li>
                )}
              </Node>
            ))}
            {seasoningMeals.length > 0 && (
              <Node
                icon={Box}
                title="Dùng làm gia vị chung"
                meta={[`${seasoningMeals.length} bữa toàn trường`]}
                defaultOpen
              >
                {seasoningMeals.map(meal => (
                  <Node
                    key={`${meal.date}:${meal.mealType}`}
                    icon={Users}
                    title={`${formatDay(meal.date)} · ${mealLabel(meal)}`}
                    meta={["Áp dụng cho toàn trường"]}
                    href={mealTraceHref(meal.date, meal.mealType)}
                  />
                ))}
              </Node>
            )}
          </ul>
        )}
      </section>
    </div>
  )
}

ReverseTraceTree.propTypes = {
  result: PropTypes.shape({
    root: PropTypes.shape({ nodeType: PropTypes.string, id: PropTypes.string }).isRequired,
    suppliers: PropTypes.array.isRequired,
    batches: PropTypes.array.isRequired,
    seasoningMeals: PropTypes.array.isRequired,
  }).isRequired,
  onPick: PropTypes.func,
}
