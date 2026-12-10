import React, { useState } from "react"
import DispatchDueTime from "src/components/DispatchDueTime"
import DriverFields from "src/components/DriverFields"
import PropTypes from "prop-types"
import { Alert, Button } from "@mui/material"
import { LocalShippingOutlined, RefreshOutlined } from "@mui/icons-material"
import {
  formatQuantityVi,
  getMinArrivalTime,
  validateDeliveryLogisticsStep,
  arrivalTimeError,
} from "src/services/SupplierDeliveryService"
import workflow from "./OrderFulfillmentWorkflow.module.scss"
import styles from "./SampleSteps.module.scss"

export const SAMPLE_MESSAGE = "Nhà trường cần thêm nguyên liệu để bổ sung lưu mẫu"

/**
 * TASK-30: thông báo sau khi NCC khai báo lô, theo tình huống BE trả về (`sampleNotice.kind`).
 * Không nêu tên nhà cung cấp khác (G2).
 */
export const SAMPLE_NOTICES = {
  M1: {
    severity: "warning",
    title: `${SAMPLE_MESSAGE}.`,
    body: "Hệ thống đã cộng phần thêm vào số giao. Vui lòng chuẩn bị đủ rồi khai báo xe.",
  },
  M2: {
    severity: "info",
    title: "Món dùng nguyên liệu của bạn còn chờ nhà cung cấp khác khai báo lô.",
    body: `Khi đủ, hệ thống lập mẻ và nhà trường có thể cần thêm nguyên liệu để bổ sung lưu mẫu. Bước khai báo xe sẽ mở khi đã lập mẻ.`,
  },
  M3: {
    severity: "info",
    title: "Hệ thống đang lập mẻ cho món.",
    body: "Nhà trường có thể cần thêm nguyên liệu để bổ sung lưu mẫu; vui lòng tải lại sau ít phút.",
  },
  M4: {
    severity: "success",
    title: "Đã lập mẻ, nhà trường không cần thêm nguyên liệu để lưu mẫu.",
    body: "Bạn có thể khai báo xe.",
  },
  M5: {
    severity: "error",
    title: "Nhà trường chưa lập được mẻ cho món dùng nguyên liệu của bạn.",
    body: "Vui lòng chờ nhà trường xử lý; bước khai báo xe tạm khoá.",
  },
}

export function SampleNotice({ delivery }) {
  const notice = delivery?.sampleNotice
  const config = notice && SAMPLE_NOTICES[notice.kind]
  if (!config) return null
  const lines = notice.topUpLines || []
  return (
    <Alert severity={config.severity} className={styles.notice} role="status">
      <strong>{config.title}</strong> {config.body}
      {lines.length > 0 && (
        <ul className={styles.noticeLines}>
          {lines.map((line, index) => (
            <li key={`${line.ingredientName}-${index}`}>
              {`${line.ingredientName}: + ${formatQuantityVi(line.quantity)} ${line.unit}`}
            </li>
          ))}
        </ul>
      )}
    </Alert>
  )
}

SampleNotice.propTypes = { delivery: PropTypes.object }

/** Bảng nguyên liệu của chuyến ở màn khai báo xe: số đặt, phần thêm cho lưu mẫu và tổng giao. */
export function DispatchItemsTable({ items }) {
  if (!Array.isArray(items) || !items.length) return null
  return (
    <table className={styles.itemsTable}>
      <thead>
        <tr>
          <th>Nguyên liệu</th>
          <th>Nguồn cung</th>
          <th className={styles.num}>Số đặt</th>
          <th className={styles.num}>Thêm lưu mẫu</th>
          <th className={styles.num}>Tổng giao</th>
        </tr>
      </thead>
      <tbody>
        {items.map(item => (
          <tr key={item.deliveryItemId}>
            <td>{item.ingredientName}</td>
            <td>{item.sourceFacilityName || "—"}</td>
            <td className={styles.num}>{`${formatQuantityVi(item.orderedQuantity)} ${item.unit}`}</td>
            <td className={styles.num}>
              {Number(item.sampleTopUpQuantity) > 0 ? (
                <span className={styles.extra}>{`+ ${formatQuantityVi(item.sampleTopUpQuantity)} ${item.unit}`}</span>
              ) : (
                "—"
              )}
            </td>
            <td className={styles.num}>{`${formatQuantityVi(item.totalQuantity)} ${item.unit}`}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

DispatchItemsTable.propTypes = { items: PropTypes.arrayOf(PropTypes.object) }

/** Bước 2 sau khi khai báo lô, khi chưa có mẻ: thông báo M2/M3/M5 và khoá bước khai báo xe. */
export function SampleWaitingStep({ delivery, busy, error, onReload }) {
  const waiting = (delivery?.topUpReadiness || []).flatMap(entry => entry.waitingFor || [])
  return (
    <section className={workflow.workflowCard} aria-labelledby="sample-waiting-heading">
      <div className={workflow.cardHeader}>
        <h2 id="sample-waiting-heading" className={workflow.sectionTitle}>
          2. Đã khai báo lô · chờ lập mẻ
        </h2>
        <Button
          type="button"
          variant="outlined"
          size="small"
          startIcon={<RefreshOutlined fontSize="small" />}
          disabled={busy}
          onClick={onReload}
        >
          Tải lại trạng thái
        </Button>
      </div>
      <div className={workflow.cardBody}>
        <SampleNotice delivery={delivery} />
        {waiting.length > 0 && (
          <p className={styles.waiting}>{`Đang chờ: ${[...new Set(waiting)].join("; ")}`}</p>
        )}
        {error && (
          <p className={workflow.submitErrorBanner} role="alert">
            {error}
          </p>
        )}
      </div>
    </section>
  )
}

SampleWaitingStep.propTypes = {
  delivery: PropTypes.object,
  busy: PropTypes.bool,
  error: PropTypes.string,
  onReload: PropTypes.func,
}

export function SampleDispatchStep({ delivery, busy, error, onDispatch }) {
  // Giờ giao xong do BGH cấu hình: NCC chỉ xem, không sửa. Chưa cấu hình thì NCC tự nhập như trước.
  const dueAt = delivery?.dispatchDueAt || null
  const [expectedArrivalLocal, setExpectedArrivalLocal] = useState("")
  const [vehiclePlate, setVehiclePlate] = useState("")
  const [driver, setDriver] = useState({ driverName: "", driverPhone: "" })
  const [fieldErrors, setFieldErrors] = useState({})

  const submit = () => {
    const check = validateDeliveryLogisticsStep({ expectedArrivalLocal, vehiclePlate, ...driver })
    // Giờ giao xong cố định theo BGH: bỏ qua kiểm tra giờ NCC nhập.
    const { expectedArrivalAt: _ignored, ...otherErrors } = check.errors || {}
    const errors = dueAt ? otherErrors : check.errors || {}
    setFieldErrors(errors)
    if (Object.keys(errors).length) return
    onDispatch?.({ expectedArrivalLocal, vehiclePlate: vehiclePlate.trim(), ...driver })
  }

  return (
    <section className={workflow.workflowCard} aria-labelledby="dispatch-step-heading">
      <div className={workflow.cardHeader}>
        <h2 id="dispatch-step-heading" className={workflow.sectionTitle}>
          {dueAt ? "3. Giờ giao xong, biển số xe & tài xế" : "3. Nhập thời gian dự kiến, biển số xe & tài xế"}
        </h2>
      </div>
      <div className={workflow.cardBody}>
        <SampleNotice delivery={delivery} />
        <DispatchItemsTable items={delivery?.dispatchItems} />
        <div className={workflow.logisticsGrid}>
          <div className={workflow.fieldGroup}>
            <label className={workflow.fieldLabel} htmlFor="sample-expected-arrival">
              <span>{dueAt ? "Giờ giao xong (BGH cấu hình) " : "Giờ dự kiến đến trường (hôm nay) "}</span>
              {!dueAt && <span className={workflow.requiredMark}>*</span>}
            </label>
            {dueAt ? (
              <DispatchDueTime id="sample-expected-arrival" dueAt={dueAt} inputClassName={workflow.textInput} hintClassName={workflow.hint} />
            ) : (
              <input
                id="sample-expected-arrival"
                type="time"
                className={workflow.textInput}
                min={getMinArrivalTime()}
                value={expectedArrivalLocal}
                disabled={busy}
                onChange={(event) => {
                  setExpectedArrivalLocal(event.target.value)
                  setFieldErrors((prev) => ({ ...prev, expectedArrivalAt: arrivalTimeError(event.target.value) }))
                }}
              />
            )}
            {fieldErrors.expectedArrivalAt && (
              <p className={workflow.fieldError} role="alert">
                {fieldErrors.expectedArrivalAt}
              </p>
            )}
          </div>
          <div className={workflow.fieldGroup}>
            <label className={workflow.fieldLabel} htmlFor="sample-vehicle-plate">
              <span>{"Biển số xe giao hàng "}</span>
              <span className={workflow.requiredMark}>*</span>
            </label>
            <input
              id="sample-vehicle-plate"
              type="text"
              maxLength={40}
              className={workflow.textInput}
              placeholder="VD: 51D-123.45"
              value={vehiclePlate}
              disabled={busy}
              onChange={(event) => {
                setVehiclePlate(event.target.value)
                setFieldErrors((prev) => ({ ...prev, vehiclePlate: undefined }))
              }}
            />
            {fieldErrors.vehiclePlate && (
              <p className={workflow.fieldError} role="alert">
                {fieldErrors.vehiclePlate}
              </p>
            )}
          </div>
          <DriverFields
            idPrefix="sample"
            values={driver}
            errors={fieldErrors}
            disabled={busy}
            classes={{ group: workflow.fieldGroup, label: workflow.fieldLabel, input: workflow.textInput, error: workflow.fieldError }}
            onChange={(key, value) => {
              setDriver((prev) => ({ ...prev, [key]: value }))
              setFieldErrors((prev) => ({ ...prev, [key]: undefined }))
            }}
          />
        </div>
        {error && (
          <p className={workflow.submitErrorBanner} role="alert">
            {error}
          </p>
        )}
      </div>
      <div className={workflow.cardFooter}>
        <Button
          type="button"
          variant="contained"
          color="primary"
          className={workflow.footerPrimaryBtn}
          disabled={busy}
          startIcon={<LocalShippingOutlined fontSize="small" />}
          onClick={submit}
        >
          {busy ? "Đang giao hàng..." : "Hoàn tất & Giao hàng"}
        </Button>
      </div>
    </section>
  )
}

SampleDispatchStep.propTypes = {
  delivery: PropTypes.object,
  busy: PropTypes.bool,
  error: PropTypes.string,
  onDispatch: PropTypes.func,
}
