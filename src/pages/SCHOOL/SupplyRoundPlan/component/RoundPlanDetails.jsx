import React from "react"
import {
  Accordion,
  AccordionDetails,
  AccordionSummary,
  Alert,
  Button,
  Chip,
} from "@mui/material"
import ExpandMoreIcon from "@mui/icons-material/ExpandMore"
import styles from "./RoundPlanDetails.module.scss"

const dishStatus = {
  WAITING_SUPPLIERS: ["Chờ nhà cung cấp", "default"],
  PLAN_FAILED: ["Lập mẻ thất bại", "error"],
  PENDING_WAREHOUSE: ["Chờ kho duyệt", "warning"],
  APPROVED: ["Đã duyệt", "success"],
  REPLAN_REQUIRED: ["Cần lập lại", "warning"],
  CANCELLED: ["Đã hủy", "default"]
}

// Món còn chờ: nhãn theo giai đoạn đang chờ (BUG-2 mục 2).
const waitingLabel = {
  DECLARE: "Chờ NCC khai báo lô",
  DELIVER: "Chờ NCC giao hàng",
  RECEIVE: "Chờ kho nhận đủ hàng",
  PLANNING: "Chờ lập mẻ",
}

const preparationStage = {
  LOTS_DECLARED: "Đã khai báo lô",
  PENDING_WAREHOUSE: "Chờ kho duyệt",
  TOP_UP_PENDING: "Chờ xác nhận lấy thêm",
  READY_TO_DISPATCH: "Sẵn sàng giao"
}

const quantityFormat = new Intl.NumberFormat("vi-VN", {
  maximumFractionDigits: 3
})

function SampleGroups({ title, groups }) {
  return (
    <section className={styles.section}>
      <h2>{title}</h2>
      {groups.length === 0 && (
        <p className={styles.note}>Chưa có phần nguyên liệu lưu mẫu.</p>
      )}
      {groups.map((group) => {
        const sources = new Map()
        for (const line of group.lines) {
          const source = line.source || line.lotCode
          const lines = sources.get(source) || []
          lines.push(line)
          sources.set(source, lines)
        }
        return (
          <Accordion
            key={JSON.stringify([
              group.ingredientName,
              group.supplierName,
              group.unit
            ])}
            disableGutters
          >
            <AccordionSummary expandIcon={<ExpandMoreIcon />}>
              <span className={styles.summary}>
                <span>
                  {group.ingredientName}
                  {group.supplierName && ` · ${group.supplierName}`}
                </span>
                <strong>
                  {quantityFormat.format(group.totalQuantity)} {group.unit}
                </strong>
              </span>
            </AccordionSummary>
            <AccordionDetails>
              <ul className={styles.list}>
                {[...sources].map(([source, lines]) => (
                  <li key={source}>
                    <details>
                      <summary>
                        {source} ·{" "}
                        {quantityFormat.format(
                          lines.reduce(
                            (sum, line) => sum + Number(line.quantity),
                            0
                          )
                        )}{" "}
                        {group.unit}
                      </summary>
                      <ul className={styles.list}>
                        {lines.map((line, index) => (
                          <li
                            key={`${line.lotId}:${line.batchCode ?? line.mealType}:${index}`}
                            className={styles.row}
                          >
                            <div>
                              <strong>
                                {line.dishName
                                  ? `${line.dishName} · ${line.batchCode}`
                                  : "Gia vị dùng chung"}
                              </strong>
                              <p className={styles.note}>
                                {line.lotCode}
                                {line.sampleQuantity &&
                                  ` · Mẫu ${line.sampleQuantity} ${line.sampleUnit}`}
                              </p>
                            </div>
                            <span>
                              {line.quantity} {line.unit}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </details>
                  </li>
                ))}
              </ul>
            </AccordionDetails>
          </Accordion>
        )
      })}
    </section>
  )
}

function CompensationPanel({ round }) {
  const fresh = (round.compensations || []).filter((row) => row.kind === "FRESH")
  const stock = (round.compensations || []).filter((row) => row.kind === "STOCK")
  const leftovers = round.leftovers || []
  if (!fresh.length && !stock.length && !leftovers.length) return null
  const combine = round.cookingMode === "COMBINE_LOTS"
  return (
    <section className={styles.panel}>
      <h2>{combine ? "Phần lưu mẫu đặt ở Đợt 2" : "Phần lưu mẫu cần bù ở Đợt 2"}</h2>
      {fresh.length > 0 && (
        <ul className={styles.list}>
          {fresh.map((row) => (
            <li key={row.ingredientEntryId} className={styles.row}>
              <span>{row.ingredientName}</span>
              <strong>
                + {quantityFormat.format(Number(row.quantity))} {row.unit}
              </strong>
            </li>
          ))}
        </ul>
      )}
      {stock.length > 0 && (
        <>
          <p className={styles.note}>Bù từ kho (đồ khô, gia vị) khi Đợt 2 về:</p>
          <ul className={styles.list}>
            {stock.map((row) => (
              <li key={row.ingredientEntryId} className={styles.row}>
                <span>{row.ingredientName}</span>
                <strong>
                  + {quantityFormat.format(Number(row.quantity))} {row.unit}
                </strong>
              </li>
            ))}
          </ul>
        </>
      )}
      {leftovers.length > 0 && (
        <>
          <p className={styles.note}>
            {leftovers.some((row) => row.surplus)
              ? "Thừa từ Đợt 1 (Đợt 2 không cần, bếp có thể linh động cho thêm vào món):"
              : "Phần dư Đợt 1 do lệch tỉ lệ, sẽ ghép vào mẻ Đợt 2:"}
          </p>
          <ul className={styles.list}>
            {leftovers.map((row, index) => (
              <li key={`${row.lotCode}:${row.dishName}:${index}`} className={styles.row}>
                <span>
                  {row.ingredientName} · {row.source || row.lotCode} · {row.dishName}
                </span>
                <strong>
                  {quantityFormat.format(Number(row.quantity))} {row.unit}
                </strong>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  )
}

export default function RoundPlanDetails({ round, working, actionable = true, onAction }) {
  if (!round.id && round.batchNo === 2)
    return (
      <>
        <Alert severity={round.batch2NotNeeded ? "success" : "info"}>
          {round.batch2NotNeeded
            ? "Đợt 2 không cần đặt: Đợt 1 đã đủ."
            : round.round1Ready
              ? "Chưa có kế hoạch mẻ Đợt 2 cho ngày này."
              : "Đợt 1 chưa nhận đủ hàng nên chưa lập mẻ; chưa tạo được đơn Đợt 2."}
        </Alert>
        <CompensationPanel round={round} />
      </>
    )
  if (!round.id && round.batchNo === 1)
    return (
      <Alert severity="info">
        Mẻ Đợt 1 được hệ thống tự lập sau khi mọi nguyên liệu Đợt 1 đã giao và kiểm nhận đạt.
      </Alert>
    )
  if (!round.dishes.length)
    return (
      <Alert severity="info">
        Chưa có món trong thực đơn đã duyệt ngày này.
      </Alert>
    )
  // TASK-24: BE chỉ trả trạng thái bổ sung lưu mẫu cho Đợt 1 khi trường nấu riêng và đợt có món bữa trước Đợt 2.
  const separateBatch1 = round.batchNo === 1 && round.sampleTopUp != null

  return (
    <>
      <section className={styles.panel}>
        <h2>Kế hoạch theo món</h2>
        {round.batchNo === 1 && (
          <p className={styles.note}>
            {separateBatch1
              ? "Món bữa trước Đợt 2 cần kho duyệt, nhà cung cấp lấy thêm phần lưu mẫu trên lô; các món khác được hệ thống tự lập mẻ và duyệt."
              : "Đợt 1 được hệ thống tự lập mẻ và duyệt, kho không cần duyệt."}
          </p>
        )}
        <ul className={styles.list}>
          {round.dishes.map((dish) => {
            const [statusLabel, color] =
              dishStatus[dish.status] || dishStatus.WAITING_SUPPLIERS
            const label =
              dish.status === "WAITING_SUPPLIERS" && waitingLabel[dish.waitingStage]
                ? waitingLabel[dish.waitingStage]
                : statusLabel
            const retry =
              actionable &&
              ["PLAN_FAILED", "REPLAN_REQUIRED"].includes(dish.status)
            return (
              <li key={dish.id} className={styles.row}>
                <div>
                  <strong>{dish.name}</strong>
                  {dish.waitingSuppliers.length > 0 && (
                    <p className={styles.note}>
                      Đang chờ {dish.waitingSuppliers.join(", ")}
                    </p>
                  )}
                  {dish.failureMessage && (
                    <p className={styles.error}>{dish.failureMessage}</p>
                  )}
                </div>
                <div className={styles.actions}>
                  <Chip size="small" color={color} label={label} />
                  {dish.status === "APPROVED" && dish.topUpRequired === false && (
                    <Button variant="outlined" disabled>
                      Không cần bổ sung lưu mẫu
                    </Button>
                  )}
                  {actionable && dish.status === "PENDING_WAREHOUSE" && dish.planVersion && (
                    <Button
                      variant="contained"
                      disabled={Boolean(working)}
                      onClick={() => onAction(dish, "approve")}
                    >
                      Duyệt món
                    </Button>
                  )}
                  {retry && (
                    <Button
                      variant="outlined"
                      disabled={Boolean(working)}
                      onClick={() => onAction(dish, "retry")}
                    >
                      Thử lập lại
                    </Button>
                  )}
                </div>
              </li>
            )
          })}
        </ul>
      </section>
      {round.deliveries.length > 0 && (
        <section className={styles.panel}>
          <h2>Chuyến giao của nhà cung cấp</h2>
          <ul className={styles.list}>
            {round.deliveries.map((delivery) => (
              <li key={delivery.id} className={styles.row}>
                <strong>{delivery.supplierName}</strong>
                <span>
                  {preparationStage[delivery.preparationStage] ||
                    "Chưa có giai đoạn chuẩn bị"}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
      <CompensationPanel round={round} />
      <SampleGroups
        title={
          round.batchNo === 1
            ? round.cookingMode === "COMBINE_LOTS"
              ? "Phần lưu mẫu (nấu chung: đặt ở Đợt 2)"
              : separateBatch1
                ? "Lưu mẫu Đợt 1 (món bữa trước Đợt 2: nhà cung cấp lấy thêm; món khác: cắt trong mẻ, bù ở Đợt 2)"
                : "Đã cắt lưu mẫu trong mẻ (bù ở Đợt 2)"
            : "Lấy thêm từ nhà cung cấp"
        }
        groups={round.topUps}
      />
      <SampleGroups title="Lấy từ kho" groups={round.fromStock} />
    </>
  )
}
