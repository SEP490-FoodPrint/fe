import React, { useEffect, useMemo, useState } from "react"
import PropTypes from "prop-types"
import {
  Alert,
  Box,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  TextField,
  Typography,
} from "@mui/material"
import notice from "src/components/Notice"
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
    const grade = grades.find(g => (g.demands || []).some(gd => gd.id === demand.id))
    const dishes = (grade?.dishes || [])
      .filter(dish => dish.mealType === meal)
      .map(dish => {
        const reqRow = (dish.classRequirements || []).find(r => r.demandId === demand.id)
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
          const current = map.get(key) || { used: 0, cap: b.plannedPortions, label: b.label, dishName: dish.dishName }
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
          if (!Number.isFinite(val) || val < 0 || Math.round(val * 100) !== val * 100) {
            setError(`Số suất lớp ${cls.className} – ${dish.dishName} phải ≥ 0 và tối đa 2 chữ số thập phân.`)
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
        if (dish.batches.length > 0 && Math.abs(sum - cls.totalPortions) > 0.01) {
          setError(`Lớp ${cls.className} (${dish.dishName}) cần tổng ${cls.totalPortions} suất (hiện đang là ${Math.round(sum * 100) / 100}).`)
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
        setError(`${info.label} (${info.dishName}) vượt công suất tối đa (${Math.round(info.used * 100) / 100}/${info.cap} suất).`)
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

  return (
    <Dialog open={open} onClose={submitting ? undefined : onClose} fullWidth maxWidth="md">
      <form onSubmit={handleSubmit} noValidate>
        <DialogTitle>
          Yêu cầu điều chỉnh phân bổ · {mealTitle || meal} ({data.date?.split("-").reverse().join("/")})
        </DialogTitle>
        <DialogContent dividers>
          <Alert severity="info" sx={{ mb: 2 }}>
            Chỉnh lại số suất phân bổ giữa các lô/lớp trong cùng bữa ăn và ngày. Các lớp đã xác nhận nhận suất hoặc đã có khiếu nại không thể sửa. Sau khi gửi, Ban Giám hiệu duyệt sẽ áp dụng và tạo bằng chứng phiên bản mới (v2).
          </Alert>

          {error && (
            <Alert severity="error" sx={{ mb: 2 }}>
              {error}
            </Alert>
          )}

          {classes.length === 0 ? (
            <Alert severity="warning">Không có lớp nào có dữ liệu phân bổ để điều chỉnh.</Alert>
          ) : (
            classes.map((cls, classIdx) => {
              const locked = cls.status !== "DISTRIBUTED"
              return (
                <Box
                  key={cls.mealAllocationId}
                  sx={{
                    p: 1.5,
                    mb: 1.5,
                    borderRadius: 2,
                    border: "1px solid #e2e8f0",
                    bgcolor: locked ? "#f1f5f9" : "#f8fafc",
                    opacity: locked ? 0.8 : 1,
                  }}
                >
                  <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", mb: 1 }}>
                    <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
                      Lớp {cls.className} · Nhu cầu {cls.totalPortions} suất
                    </Typography>
                    <Chip
                      size="small"
                      color={locked ? "default" : "success"}
                      label={cls.status === "FINALIZED" ? "GV đã xác nhận (khóa)" : locked ? cls.status : "Có thể điều chỉnh"}
                    />
                  </Box>

                  {cls.dishes.map((dish, dishIdx) => {
                    const sum = dish.batches.reduce((acc, b) => {
                      const v = Number(String(b.portions || "0").replace(",", "."))
                      return Number.isFinite(v) && v > 0 ? acc + v : acc
                    }, 0)
                    return (
                      <Box key={dish.dishId} sx={{ mt: dishIdx > 0 ? 1.25 : 0 }}>
                        <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", mb: 0.75 }}>
                          <Typography variant="body2" sx={{ fontWeight: 600 }}>
                            {dish.dishName}
                          </Typography>
                          <Typography
                            variant="caption"
                            color={Math.abs(sum - cls.totalPortions) > 0.01 ? "error" : "text.secondary"}
                          >
                            Tổng: {Math.round(sum * 100) / 100}/{cls.totalPortions} suất
                          </Typography>
                        </Box>

                        <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", sm: "repeat(auto-fill, minmax(170px, 1fr))" }, gap: 1 }}>
                          {dish.batches.map((b, batchIdx) => (
                            <TextField
                              key={b.cookingBatchId}
                              size="small"
                              disabled={locked || submitting}
                              label={`${b.label} (tối đa ${b.plannedPortions})`}
                              value={b.portions}
                              onChange={e => updatePortion(classIdx, dishIdx, batchIdx, e.target.value)}
                              sx={{ bgcolor: "#fff" }}
                            />
                          ))}
                        </Box>
                      </Box>
                    )
                  })}
                </Box>
              )
            })
          )}

          <Divider sx={{ my: 2 }} />

          <TextField
            fullWidth
            required
            multiline
            minRows={2}
            label="Lý do điều chỉnh phân bổ"
            placeholder="Nêu rõ lý do cần đổi phân bổ suất ăn giữa các lớp/lô..."
            value={reason}
            onChange={e => setReason(e.target.value)}
            helperText={`${reason.trim().length}/255 ký tự`}
            slotProps={{ htmlInput: { maxLength: 255 } }}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={onClose} disabled={submitting}>
            Hủy
          </Button>
          <Button type="submit" variant="contained" disabled={submitting || !classes.some(c => c.status === "DISTRIBUTED")}>
            {submitting ? "Đang gửi..." : "Gửi BGH duyệt"}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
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
