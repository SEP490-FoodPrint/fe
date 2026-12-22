import React, { useEffect, useMemo, useState } from "react"
import PropTypes from "prop-types"
import { Alert, Button, Chip } from "@mui/material"
import { listToolbarStyles as lt } from "src/components/ListToolbar"
import notice from "src/components/Notice"
import {
  dayText,
  replacementChanges,
  sameHandling,
  savedChoice,
} from "src/lib/contractTermination"
import { handlingText } from "src/lib/ingredientHandling"
import ContractTerminationService from "src/services/ContractTerminationService"
import ReplacementPicker from "./ReplacementPicker"
import styles from "./ReplacementTable.module.scss"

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
              ? canEdit
                ? "Hợp đồng đã kết thúc. Ban Giám hiệu chọn nguyên liệu thay thế từ nhà cung cấp mới đang hợp tác với trường: món đã ngừng dùng sẽ hoạt động trở lại, thông tin dị ứng đã tạm ẩn sẽ hiện lại (món đã bị bỏ khỏi thực đơn cần thêm lại vào thực đơn)."
                : "Hợp đồng đã kết thúc. Chỉ Ban Giám hiệu có quyền chọn nguyên liệu thay thế khi liên kết nhà cung cấp mới (hoặc tại đây)."
              : data.candidates?.length
                ? `Sau ngày ${dayText(data.effectiveOn)}, các nguyên liệu dưới đây không đặt được từ nhà cung cấp cũ nữa. Trường đã có hợp đồng với nhà cung cấp khác; Ban Giám hiệu chỉ chọn nguyên liệu thay thế sau khi hợp đồng này chuyển sang trạng thái Đã kết thúc (nguyên liệu trùng tên sẽ được hệ thống tự đổi khi kết thúc hợp đồng).`
                : `Sau ngày ${dayText(data.effectiveOn)}, các nguyên liệu dưới đây không đặt được từ nhà cung cấp cũ nữa. Ban Giám hiệu chỉ chọn nguyên liệu thay thế sau khi hợp đồng này chuyển sang trạng thái Đã kết thúc (và trường có hợp đồng với nhà cung cấp khác).`}
          </p>
        </div>
        {completed && (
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

      {completed && waiting > 0 && !data.candidates.length && (
        <Alert severity="warning">
          Trường chưa có nhà cung cấp mới có nguyên liệu phù hợp. Ban Giám hiệu
          cần liên kết và kích hoạt hợp đồng với nhà cung cấp mới để chọn nguyên
          liệu thay thế.
        </Alert>
      )}

      <div
        className={`${styles.tableWrap} ${data.affected.length > 10 ? styles.tableWrapScroll : ""}`}
      >
        <table className={`${styles.table} ${lt.cardTable}`}>
          <thead>
            <tr>
              <th>Nguyên liệu cũ</th>
              <th>Đang dùng ở</th>
              <th>Nguyên liệu thay thế</th>
            </tr>
          </thead>
          <tbody>
            {data.affected.map(row => {
              const value = selected[row.entryId] ?? savedChoice(row)
              const compatibleIds = Array.isArray(row.compatibleCandidateIds)
                ? new Set(row.compatibleCandidateIds)
                : null
              const options = data.candidates.filter(
                item =>
                  sameHandling(row, item) &&
                  (!compatibleIds ||
                    compatibleIds.has(item.entryId) ||
                    item.entryId === value),
              )
              const selectedOption = value ? byId.get(value) || null : null
              const auto = byId.get(row.autoToEntryId)
              return (
                <tr key={row.entryId}>
                  <td>
                    <strong className={styles.name}>{row.name}</strong>
                    <span className={styles.meta}>
                      {handlingText(row)}
                      {row.category ? ` · ${row.category}` : ""}
                    </span>
                  </td>
                  <td className={styles.usage} data-label="Đang dùng ở">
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
                  <td className={styles.choice} data-label="Nguyên liệu thay thế">
                    {row.replacement?.appliedAt ? (
                      <span className={styles.done}>
                        Đã đổi sang “{row.replacement.name}” của{" "}
                        {row.replacement.supplierName}
                      </span>
                    ) : !completed ? (
                      <span className={styles.meta}>
                        {auto
                          ? `Hợp đồng chưa kết thúc (dùng đến hết ${dayText(data.effectiveOn)}). Đã có “${auto.name}” (${auto.supplierName}) trùng tên — hệ thống sẽ tự đổi khi kết thúc.`
                          : options.length > 0
                            ? `Hợp đồng chưa kết thúc (dùng đến hết ${dayText(data.effectiveOn)}). Đã có ${options.length} nguyên liệu phù hợp từ NCC khác; sẽ chọn được sau khi hợp đồng kết thúc.`
                            : `Hợp đồng chưa kết thúc (dùng đến hết ${dayText(data.effectiveOn)}). Chỉ chọn nguyên liệu thay thế sau khi hợp đồng kết thúc và trường có NCC phù hợp.`}
                      </span>
                    ) : !canEdit ? (
                      <span className={styles.meta}>
                        {options.length > 0
                          ? "Chờ Ban Giám hiệu chọn nguyên liệu thay thế (đã có nguyên liệu từ NCC khác)."
                          : "Chờ Ban Giám hiệu liên kết NCC mới phù hợp và chọn nguyên liệu thay thế."}
                      </span>
                    ) : (
                      <ReplacementPicker
                        options={options}
                        value={value}
                        selectedOption={selectedOption}
                        disabled={!canEdit || busy}
                        ariaLabel={`Nguyên liệu thay thế cho ${row.name}`}
                        onChange={nextId =>
                          setSelected(previous => ({
                            ...previous,
                            [row.entryId]: nextId,
                          }))
                        }
                      />
                    )}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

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
