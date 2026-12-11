import React, { useEffect, useMemo, useState } from "react"
import PropTypes from "prop-types"
import { Alert, Button, Chip, MenuItem, TextField } from "@mui/material"
import notice from "src/components/Notice"
import {
  dayText,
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
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  const completed = data.status === "COMPLETED"

  useEffect(() => {
    setSelected({})
  }, [data])

  const byId = useMemo(
    () => new Map(data.candidates.map(item => [item.entryId, item])),
    [data.candidates],
  )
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
              ? `Hợp đồng đã kết thúc. Chọn nguyên liệu thay thế bây giờ thì các món dùng nguyên liệu cũ sẽ đổi sang ngay: món đã ngừng sẽ dùng được trở lại, thông tin dị ứng đã tạm ẩn sẽ hiện lại. Món đã bị bỏ khỏi thực đơn thì cần thêm lại vào thực đơn.`
              : `Sau ngày ${dayText(data.effectiveOn)}, các nguyên liệu dưới đây không đặt được từ nhà cung cấp cũ nữa. Chọn nguyên liệu thay thế từ nhà cung cấp khác đang hợp tác với trường; khi hợp đồng kết thúc, các món sẽ tự đổi sang nguyên liệu đã chọn, định lượng giữ nguyên.`}
          </p>
        </div>
        {!completed && (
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

      {!data.candidates.length && (
        <Alert severity="warning">
          Trường chưa có nhà cung cấp nào khác để chọn nguyên liệu thay thế. Ban
          Giám hiệu cần liên kết và kích hoạt hợp đồng với nhà cung cấp khác
          trước.
        </Alert>
      )}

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
            {data.affected.map(row => {
              const options = data.candidates.filter(item =>
                sameHandling(row, item),
              )
              const value = selected[row.entryId] ?? savedChoice(row)
              const auto = byId.get(row.autoToEntryId)
              const suggested =
                !auto && row.suggestedToEntryId
                  ? byId.get(row.suggestedToEntryId)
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
                          <MenuItem value="">
                            {auto ? "Để hệ thống tự đổi" : "Chưa chọn"}
                          </MenuItem>
                          {options.map(item => (
                            <MenuItem key={item.entryId} value={item.entryId}>
                              {candidateLabel(item)}
                            </MenuItem>
                          ))}
                        </TextField>
                        {!value && auto && (
                          <small className={styles.autoNote}>
                            Nếu không chọn, hệ thống sẽ tự đổi sang “
                            {auto.name}” của {auto.supplierName} vì trùng tên.
                          </small>
                        )}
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
                        {!value && !auto && !suggested && (
                          <small className={styles.missingNote}>
                            {options.length
                              ? "Chưa chọn: món dùng nguyên liệu này sẽ ngừng sử dụng khi hợp đồng kết thúc."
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

      {!completed && data.dishesToRemove?.length > 0 && (
        <Alert severity="warning">
          <strong>
            Nếu không chọn nguyên liệu thay thế, các món sau sẽ ngừng sử dụng
            và bị bỏ khỏi thực đơn các ngày sau:
          </strong>
          <ul className={styles.dishes}>
            {data.dishesToRemove.map(dish => (
              <li key={dish.name}>
                {dish.name}
                {dish.ingredients.length
                  ? ` (dùng ${dish.ingredients.join(", ")})`
                  : ""}
              </li>
            ))}
          </ul>
        </Alert>
      )}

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
