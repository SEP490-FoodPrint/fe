import React, { useEffect, useState } from "react"
import PropTypes from "prop-types"
import { Button, CircularProgress } from "@mui/material"
import { AlertTriangle, CheckCircle2, ClipboardEdit, RefreshCw, Wheat } from "lucide-react"
import FoodSafetyIncidentService, {
  extractApiError,
  formatDateTimeVi,
  formatDateVi,
} from "src/services/FoodSafetyIncidentService"
import {
  FOOD_TRACE_MODE,
  foodTraceMealView,
  formatDishBatch,
  formatSourceFacility,
  normalizeFoodTrace,
} from "./foodTraceModel"
import sharedStyles from "../FoodSafetyIncidents.module.scss"
import styles from "./FoodTraceSection.module.scss"

function FoodTraceTable({ items, caption }) {
  return (
    <div className={styles.tableWrap}>
      <table className={styles.table}>
        <caption className={styles.srOnly}>{caption}</caption>
        <thead>
          <tr>
            <th scope="col">Nguyên liệu · Mã lô</th>
            <th scope="col">Món · Mẻ nấu</th>
            <th scope="col">Phiếu giao</th>
            <th scope="col">Nhà cung cấp</th>
            <th scope="col">Nguồn cung</th>
          </tr>
        </thead>
        <tbody>
          {items.map(item => (
            <tr key={item.key}>
              <td>
                <div className={styles.primaryText}>{item.ingredientName}</div>
                <div className={styles.monoSub}>{item.lotCode || "Chưa có mã lô"}</div>
              </td>
              <td>{formatDishBatch(item) || "—"}</td>
              <td>
                {item.delivery ? (
                  <>
                    <div className={styles.monoText}>{item.delivery.code || "—"}</div>
                    <div className={styles.subText}>
                      {formatDateTimeVi(item.delivery.deliveredAt)}
                    </div>
                  </>
                ) : (
                  <span className={styles.subText}>Không có phiếu giao</span>
                )}
              </td>
              <td>{item.supplier?.name || "—"}</td>
              <td>{formatSourceFacility(item.sourceFacility) || "Chưa ghi nhận"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

FoodTraceTable.propTypes = {
  items: PropTypes.array.isRequired,
  caption: PropTypes.string.isRequired,
}

/**
 * v2.1 (E16–E19): Phần truy xuất thực phẩm ở trang chi tiết, khác cây truy xuất.
 * Trước khi có kết quả: mọi thực phẩm của các món và lô trong phạm vi.
 * Sau khi có kết quả: theo từng bữa, chỉ nguyên liệu có vấn đề (hoặc một dòng kết luận). Giống nhau cho mọi vai trò.
 */
function FoodTraceSection({ incidentId, reloadTick = 0, canEditAssessments = false, onEditAssessments }) {
  const [trace, setTrace] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")
  const [localReload, setLocalReload] = useState(0)

  useEffect(() => {
    if (!incidentId) return undefined
    const controller = new AbortController()
    setLoading(true)
    setError("")
    FoodSafetyIncidentService.getFoodTrace(incidentId, controller.signal)
      .then(data => {
        if (!controller.signal.aborted) setTrace(normalizeFoodTrace(data))
      })
      .catch(err => {
        if (err?.name === "CanceledError" || controller.signal.aborted) return
        setError(extractApiError(err, "Không tải được phần truy xuất thực phẩm.").message)
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })
    return () => controller.abort()
  }, [incidentId, reloadTick, localReload])

  const hasResult = Boolean(trace?.hasResult)
  const meals = trace?.meals || []

  return (
    <section className={sharedStyles.surface} aria-labelledby="food-trace-heading">
      <div className={sharedStyles.sectionHeader}>
        <div className={styles.headingGroup}>
          <Wheat size={18} className={styles.headingIcon} aria-hidden="true" />
          <h2 id="food-trace-heading" className={sharedStyles.sectionTitle}>
            Truy xuất thực phẩm
          </h2>
          {trace ? (
            <span className={styles.modeTag}>
              {hasResult ? "Theo kết quả kiểm tra" : "Chưa có kết quả kiểm tra"}
            </span>
          ) : null}
        </div>
        {canEditAssessments ? (
          <Button
            type="button"
            size="small"
            variant="outlined"
            color="primary"
            startIcon={<ClipboardEdit size={15} aria-hidden="true" />}
            onClick={onEditAssessments}
          >
            Sửa xác nhận mẫu
          </Button>
        ) : null}
      </div>

      <div className={sharedStyles.sectionBody}>
        {trace ? (
          <p className={styles.intro}>
            {hasResult
              ? "Chỉ hiện nguyên liệu được xác định có vấn đề qua xác nhận mẫu lưu. Cây truy xuất vẫn hiện toàn bộ."
              : "Thực phẩm của các món và lô nguyên liệu trong các bữa đã chọn khi tạo phiếu."}
          </p>
        ) : null}

        {loading && !trace ? (
          <div className={sharedStyles.stateBox} role="status">
            <CircularProgress size={24} />
            <p className={sharedStyles.stateDesc}>Đang tải phần truy xuất thực phẩm...</p>
          </div>
        ) : error ? (
          <div className={sharedStyles.stateBox} role="alert">
            <p className={sharedStyles.stateTitle}>Không tải được phần truy xuất thực phẩm</p>
            <p className={sharedStyles.stateDesc}>{error}</p>
            <Button
              type="button"
              size="small"
              variant="outlined"
              startIcon={<RefreshCw size={15} aria-hidden="true" />}
              onClick={() => setLocalReload(prev => prev + 1)}
            >
              Thử lại
            </Button>
          </div>
        ) : meals.length === 0 ? (
          <div className={sharedStyles.stateBox}>
            <p className={sharedStyles.stateTitle}>Chưa có dữ liệu truy xuất thực phẩm</p>
            <p className={sharedStyles.stateDesc}>
              Dữ liệu được dựng từ snapshot của các bữa nghi ngờ đã chọn lúc tạo phiếu.
            </p>
          </div>
        ) : (
          <div className={styles.mealList}>
            {meals.map(meal => {
              const view = foodTraceMealView(meal, hasResult)
              const mealTitle = `${meal.mealName} · ${formatDateVi(meal.mealDate)}`
              return (
                <article key={meal.key} className={styles.mealBlock} aria-label={mealTitle}>
                  <h3 className={styles.mealTitle}>{mealTitle}</h3>

                  {view.mode === FOOD_TRACE_MODE.NO_ISSUE ? (
                    <p className={`${styles.conclusionLine} ${styles.conclusionOk}`}>
                      <CheckCircle2 size={16} aria-hidden="true" />
                      <span>{view.headline}</span>
                    </p>
                  ) : null}

                  {view.headline && view.mode !== FOOD_TRACE_MODE.NO_ISSUE ? (
                    <div className={styles.issueBlock}>
                      <p className={`${styles.conclusionLine} ${styles.conclusionIssue}`}>
                        <AlertTriangle size={16} aria-hidden="true" />
                        <span>{view.headline}</span>
                      </p>
                      {view.kitchenFault?.description ? (
                        <p className={styles.description}>{view.kitchenFault.description}</p>
                      ) : null}
                    </div>
                  ) : null}

                  {view.mode === FOOD_TRACE_MODE.HAS_ISSUE ? (
                    <>
                      <p className={styles.listCaption}>
                        Nguyên liệu có vấn đề ({view.items.length})
                      </p>
                      <FoodTraceTable
                        items={view.items}
                        caption={`Nguyên liệu có vấn đề của ${mealTitle}`}
                      />
                    </>
                  ) : null}

                  {view.mode === FOOD_TRACE_MODE.ALL_ITEMS ? (
                    view.items.length === 0 ? (
                      <p className={sharedStyles.mutedText}>Bữa này chưa ghi nhận lô nguyên liệu.</p>
                    ) : (
                      <FoodTraceTable
                        items={view.items}
                        caption={`Thực phẩm đã dùng trong ${mealTitle}`}
                      />
                    )
                  ) : null}
                </article>
              )
            })}
          </div>
        )}
      </div>
    </section>
  )
}

FoodTraceSection.propTypes = {
  incidentId: PropTypes.string.isRequired,
  reloadTick: PropTypes.number,
  canEditAssessments: PropTypes.bool,
  onEditAssessments: PropTypes.func,
}

export default FoodTraceSection
