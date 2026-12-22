import React, { useEffect, useMemo, useState } from "react"
import PropTypes from "prop-types"
import { Alert, Chip, TextField } from "@mui/material"
import { Utensils } from "lucide-react"
import notice from "src/components/Notice"
import {
  CorrectionDialog,
  correctionDialogStyles as styles,
} from "src/components/RecordCorrectionDialog"
import RecordCorrectionService from "src/services/RecordCorrectionService"

function batchLabel(batch) {
  if (batch.batchNumber != null) return `Lô ${batch.batchNumber}`
  return batch.batchCode || "Lô nấu"
}

function buildInitialState(data, meal) {
  const grades = Array.isArray(data?.grades) ? data.grades : []
  const demands = (data?.distribution?.demands || []).filter(
    d => d.mealType === meal && d.mealAllocationId,
  )

  return demands.map(demand => {
    const grade = grades.find(g =>
      (g.demands || []).some(gd => gd.id === demand.id),
    )
    const dishes = (grade?.dishes || [])
      .filter(dish => dish.mealType === meal)
      .map(dish => {
        const reqRow = (dish.classRequirements || []).find(
          r => r.demandId === demand.id,
        )
        const required = reqRow?.requiredPortions ?? demand.requiredPortions
        const batches = (dish.batches || []).map(b => {
          const entry = (b.entries || []).find(
            e => (e.dailyMealPortionId || e.id) === demand.id,
          )
          const qty = Number(entry?.allocatedPortions || 0)
          return {
            cookingBatchId: b.cookingBatchId,
            label: batchLabel(b),
            plannedPortions: Number(b.plannedPortions || 0),
            portions: qty > 0 ? String(qty) : "0",
            origPortions: qty,
          }
        })
        return {
          dishId: dish.dishId,
          dishName: dish.dishName,
          requiredPortions: Number(required || 0),
          batches,
        }
      })

    return {
      demandId: demand.id,
      mealAllocationId: demand.mealAllocationId,
      className: demand.className,
      status: demand.allocationStatus,
      totalPortions: Number(demand.requiredPortions || 0),
      dishes,
    }
  })
}

export default function DistributionCorrectionModal({
  open,
  data,
  meal,
  mealTitle,
  onClose,
  onSubmitted,
}) {
  const [classes, setClasses] = useState([])
  const [reason, setReason] = useState("")
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState("")

  useEffect(() => {
    if (!open || !data || !meal) return
    setClasses(buildInitialState(data, meal))
    setReason("")
    setError("")
  }, [open, data, meal])

  const batchUsage = useMemo(() => {
    const map = new Map()
    for (const cls of classes) {
      for (const dish of cls.dishes) {
        for (const b of dish.batches) {
          const key = `${b.cookingBatchId}:${dish.dishId}`
          const current = map.get(key) || {
            used: 0,
            cap: b.plannedPortions,
            label: b.label,
            dishName: dish.dishName,
          }
          const n = Number(String(b.portions || "0").replace(",", "."))
          if (Number.isFinite(n) && n > 0) current.used += n
          map.set(key, current)
        }
      }
    }
    return map
  }, [classes])

  if (!data || !meal) return null

  const updatePortion = (classIdx, dishIdx, batchIdx, value) => {
    setClasses(prev =>
      prev.map((cls, c) =>
        c === classIdx
          ? {
              ...cls,
              dishes: cls.dishes.map((dish, d) =>
                d === dishIdx
                  ? {
                      ...dish,
                      batches: dish.batches.map((b, k) =>
                        k === batchIdx ? { ...b, portions: value } : b,
                      ),
                    }
                  : dish,
              ),
            }
          : cls,
      ),
    )
  }

  const handleSubmit = async event => {
    event.preventDefault()
    if (submitting) return
    setError("")

    const reasonTrimmed = reason.trim()
    if (!reasonTrimmed) {
      setError("Vui lòng nhập lý do điều chỉnh phân bổ.")
      return
    }
    if (reasonTrimmed.length > 255) {
      setError("Lý do tối đa 255 ký tự.")
      return
    }

    const changedAllocations = []
    for (const cls of classes) {
      if (cls.status !== "DISTRIBUTED") continue
      let classChanged = false
      const batchRows = []

      for (const dish of cls.dishes) {
        let sum = 0
        for (const b of dish.batches) {
          const raw = String(b.portions ?? "").trim().replace(",", ".")
          const val = raw === "" ? 0 : Number(raw)
          if (
            !Number.isFinite(val) ||
            val < 0 ||
            Math.round(val * 100) !== val * 100
          ) {
            setError(
              `Số suất lớp ${cls.className} – ${dish.dishName} phải ≥ 0 và tối đa 2 chữ số thập phân.`,
            )
            return
          }
          if (Math.abs(val - b.origPortions) > 0.001) classChanged = true
          sum += val
          if (val > 0) {
            batchRows.push({
              cookingBatchId: b.cookingBatchId,
              dishId: dish.dishId,
              allocatedPortions: val,
            })
          }
        }
        if (
          dish.batches.length > 0 &&
          Math.abs(sum - cls.totalPortions) > 0.01
        ) {
          setError(
            `Lớp ${cls.className} (${dish.dishName}) cần tổng ${cls.totalPortions} suất (hiện đang là ${Math.round(sum * 100) / 100}).`,
          )
          return
        }
      }

      if (classChanged) {
        if (!batchRows.length) {
          setError(`Lớp ${cls.className} phải có ít nhất một dòng phân bổ.`)
          return
        }
        changedAllocations.push({
          mealAllocationId: cls.mealAllocationId,
          batches: batchRows,
        })
      }
    }

    if (!changedAllocations.length) {
      setError("Chưa có lớp nào thay đổi phân bổ.")
      return
    }

    for (const info of batchUsage.values()) {
      if (info.cap > 0 && info.used > info.cap + 0.01) {
        setError(
          `${info.label} (${info.dishName}) vượt công suất tối đa (${Math.round(info.used * 100) / 100}/${info.cap} suất).`,
        )
        return
      }
    }

    setSubmitting(true)
    try {
      const result = await RecordCorrectionService.create({
        kind: "MEAL_DISTRIBUTION",
        subjectDate: data.date,
        mealType: meal,
        reason: reasonTrimmed,
        allocations: changedAllocations,
      })
      notice({
        msg: "Đã gửi yêu cầu điều chỉnh phân bổ suất ăn lên Ban Giám hiệu.",
        isSuccess: true,
      })
      onSubmitted?.(result)
      onClose()
    } catch (err) {
      setError(err.message || "Không gửi được yêu cầu điều chỉnh phân bổ.")
    } finally {
      setSubmitting(false)
    }
  }

  const formattedDate = data.date?.split("-").reverse().join("/")
  const reasonLength = reason.trim().length

  return (
    <CorrectionDialog
      open={open}
      wide
      onClose={onClose}
      onSubmit={handleSubmit}
      icon={Utensils}
      title={`Yêu cầu điều chỉnh phân bổ · ${mealTitle || meal} (${formattedDate})`}
      subtitle="Điều chỉnh lại số suất phân bổ giữa các lô/lớp trong cùng bữa ăn và ngày"
      infoText="Các lớp đã xác nhận nhận suất hoặc đã có khiếu nại không thể sửa. Sau khi gửi, Ban Giám hiệu duyệt sẽ áp dụng và tạo bằng chứng phiên bản mới (v2)."
      error={error}
      submitting={submitting}
      submitDisabled={!classes.some(c => c.status === "DISTRIBUTED")}
      submitLabel="Gửi BGH duyệt"
    >
      {classes.length === 0 ? (
        <Alert severity="warning">
          Không có lớp nào có dữ liệu phân bổ để điều chỉnh.
        </Alert>
      ) : (
        classes.map((cls, classIdx) => {
          const locked = cls.status !== "DISTRIBUTED"
          return (
            <div
              key={cls.mealAllocationId}
              className={`${styles.recordCard} ${
                locked ? styles.recordCardLocked : ""
              }`}
            >
              <div className={styles.recordCardHead}>
                <h3 className={styles.recordCardTitle}>
                  Lớp {cls.className} · Nhu cầu {cls.totalPortions} suất
                </h3>
                <Chip
                  size="small"
                  color={locked ? "default" : "success"}
                  label={
                    cls.status === "FINALIZED"
                      ? "GV đã xác nhận (khóa)"
                      : locked
                        ? cls.status
                        : "Có thể điều chỉnh"
                  }
                />
              </div>

              {cls.dishes.map((dish, dishIdx) => {
                const sum = dish.batches.reduce((acc, b) => {
                  const v = Number(String(b.portions || "0").replace(",", "."))
                  return Number.isFinite(v) && v > 0 ? acc + v : acc
                }, 0)
                const mismatch = Math.abs(sum - cls.totalPortions) > 0.01
                return (
                  <div
                    key={dish.dishId}
                    className={dishIdx > 0 ? styles.dishRow : undefined}
                  >
                    <div className={styles.dishHeader}>
                      <span className={styles.dishName}>{dish.dishName}</span>
                      <span
                        className={`${styles.dishTotal} ${
                          mismatch ? styles.dishTotalError : ""
                        }`}
                      >
                        Tổng: {Math.round(sum * 100) / 100}/{cls.totalPortions}{" "}
                        suất
                      </span>
                    </div>

                    <div className={`${styles.batchGrid} ${styles.field}`}>
                      {dish.batches.map((b, batchIdx) => (
                        <TextField
                          key={b.cookingBatchId}
                          size="small"
                          disabled={locked || submitting}
                          label={`${b.label} (tối đa ${b.plannedPortions})`}
                          value={b.portions}
                          onChange={e =>
                            updatePortion(
                              classIdx,
                              dishIdx,
                              batchIdx,
                              e.target.value,
                            )
                          }
                        />
                      ))}
                    </div>
                  </div>
                )
              })}
            </div>
          )
        })
      )}

      <div className={styles.field}>
        <div className={styles.labelRow}>
          <label htmlFor="dc-reason">
            Lý do điều chỉnh phân bổ <span className={styles.required}>*</span>
          </label>
          <span
            className={`${styles.charCount} ${
              reasonLength > 255 ? styles.charCountOver : ""
            }`}
          >
            {reasonLength}/255
          </span>
        </div>
        <TextField
          id="dc-reason"
          fullWidth
          required
          multiline
          minRows={2}
          placeholder="Nêu rõ lý do cần đổi phân bổ suất ăn giữa các lớp/lô..."
          value={reason}
          disabled={submitting}
          onChange={e => setReason(e.target.value)}
          slotProps={{ htmlInput: { maxLength: 255 } }}
        />
      </div>
    </CorrectionDialog>
  )
}

DistributionCorrectionModal.propTypes = {
  open: PropTypes.bool.isRequired,
  data: PropTypes.object,
  meal: PropTypes.string,
  mealTitle: PropTypes.string,
  onClose: PropTypes.func.isRequired,
  onSubmitted: PropTypes.func,
}
