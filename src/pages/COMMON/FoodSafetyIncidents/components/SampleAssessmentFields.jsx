import React from "react"
import PropTypes from "prop-types"
import {
  Autocomplete,
  Button,
  Checkbox,
  CircularProgress,
  FormControlLabel,
  Radio,
  RadioGroup,
  TextField,
} from "@mui/material"
import { AlertTriangle, CheckCircle2, CircleDashed } from "lucide-react"
import { formatDateVi } from "src/services/FoodSafetyIncidentService"
import {
  ASSESSMENT_STATUS,
  ASSESSMENT_STATUS_LABELS,
  countAssessmentItems,
  DESCRIPTION_MAX,
  DESCRIPTION_MIN,
  errorKey,
  KITCHEN_FAULT_LABEL,
  MEAL_CONCLUSION,
  previewMealConclusion,
  retainedSampleMeta,
  toDomId,
} from "./sampleAssessmentModel"
import IncidentStatusBadge from "./IncidentStatusBadge"
import sharedStyles from "../FoodSafetyIncidents.module.scss"
import styles from "./SampleAssessmentFields.module.scss"

const CONCLUSION_ICON = {
  [MEAL_CONCLUSION.HAS_ISSUE]: AlertTriangle,
  [MEAL_CONCLUSION.NO_ISSUE]: CheckCircle2,
  [MEAL_CONCLUSION.INCOMPLETE]: CircleDashed,
}

function CharCount({ value }) {
  const length = String(value || "").trim().length
  return (
    <span
      className={`${styles.charCount} ${length > DESCRIPTION_MAX ? styles.charCountOver : ""}`}
      aria-hidden="true"
    >
      {length}/{DESCRIPTION_MAX}
    </span>
  )
}

CharCount.propTypes = { value: PropTypes.string }

function ItemAssessment({ item, value, errors, disabled, dispatch, onClearErrors }) {
  const sampleMeta = retainedSampleMeta(item.retainedSample)
  const statusError = errors[errorKey.status(item.key)] || errors[errorKey.item(item.key)]
  const lotsError = errors[errorKey.lots(item.key)]
  const descriptionError = errors[errorKey.description(item.key)]
  const isIssue = value.status === ASSESSMENT_STATUS.HAS_ISSUE

  const statusId = toDomId("sa-status", item.key)
  const lotsId = toDomId("sa-lots", item.key)
  const descId = toDomId("sa-desc", item.key)
  const titleId = toDomId("sa-title", item.key)

  const selectedLots = item.lots.filter(lot => value.ingredientLotIds.includes(lot.ingredientLotId))

  return (
    <li className={`${styles.itemCard} ${statusError ? styles.itemCardError : ""}`}>
      <div className={styles.itemHead}>
        <div className={styles.itemTitleGroup}>
          <span id={titleId} className={styles.itemTitle}>
            {item.dishName}
          </span>
          <span className={styles.itemMeta}>
            Mẻ nấu: {item.cookingBatchCode || "Chưa có mã mẻ"}
          </span>
        </div>
        <IncidentStatusBadge label={sampleMeta.label} tone={sampleMeta.tone} />
      </div>

      <RadioGroup
        row
        className={styles.choiceRow}
        aria-labelledby={titleId}
        aria-describedby={statusError ? `${statusId}-error` : undefined}
        aria-invalid={statusError ? true : undefined}
        aria-required="true"
        value={value.status}
        onChange={event => {
          dispatch({ type: "SET_STATUS", key: item.key, status: event.target.value })
          onClearErrors([errorKey.status(item.key), errorKey.item(item.key)])
        }}
      >
        <FormControlLabel
          value={ASSESSMENT_STATUS.NO_ISSUE}
          disabled={disabled}
          className={`${styles.choice} ${
            value.status === ASSESSMENT_STATUS.NO_ISSUE ? styles.choiceSelectedOk : ""
          }`}
          control={<Radio size="small" color="success" slotProps={{ input: { id: statusId } }} />}
          label={ASSESSMENT_STATUS_LABELS.NO_ISSUE}
        />
        <FormControlLabel
          value={ASSESSMENT_STATUS.HAS_ISSUE}
          disabled={disabled}
          className={`${styles.choice} ${isIssue ? styles.choiceSelectedIssue : ""}`}
          control={<Radio size="small" color="error" />}
          label={ASSESSMENT_STATUS_LABELS.HAS_ISSUE}
        />
      </RadioGroup>
      {statusError ? (
        <span id={`${statusId}-error`} className={sharedStyles.fieldError}>
          {statusError}
        </span>
      ) : null}

      {isIssue ? (
        <div className={styles.issuePanel}>
          <div className={sharedStyles.fieldGroup}>
            <label htmlFor={lotsId} className={sharedStyles.fieldLabel}>
              Nguyên liệu có vấn đề
              <span className={sharedStyles.requiredMark}>*</span>
            </label>
            {item.lots.length === 0 ? (
              <span className={sharedStyles.mutedText}>
                Món trong mẻ nấu này chưa ghi nhận lô nguyên liệu nào.
              </span>
            ) : (
              <Autocomplete
                id={lotsId}
                multiple
                disableCloseOnSelect
                size="small"
                options={item.lots}
                value={selectedLots}
                disabled={disabled}
                getOptionLabel={lot => lot.label}
                getOptionKey={lot => lot.ingredientLotId}
                isOptionEqualToValue={(option, current) =>
                  option.ingredientLotId === current.ingredientLotId
                }
                onChange={(_, next) => {
                  dispatch({
                    type: "SET_LOTS",
                    key: item.key,
                    ingredientLotIds: next.map(lot => lot.ingredientLotId),
                  })
                  onClearErrors([errorKey.lots(item.key)])
                }}
                noOptionsText="Không có nguyên liệu phù hợp"
                clearText="Bỏ các lựa chọn"
                openText="Mở danh sách"
                closeText="Đóng danh sách"
                renderOption={(props, lot, state) => {
                  const { key, ...optionProps } = props
                  return (
                    <li key={key} {...optionProps} className={`${optionProps.className} ${styles.lotOption}`}>
                      <Checkbox size="small" checked={state.selected} tabIndex={-1} disableRipple />
                      <span>{lot.label}</span>
                    </li>
                  )
                }}
                renderInput={params => (
                  <TextField
                    {...params}
                    error={Boolean(lotsError)}
                    placeholder={selectedLots.length === 0 ? "Chọn nguyên liệu - mã lô" : ""}
                    slotProps={{
                      ...params.slotProps,
                      htmlInput: {
                        ...params.slotProps.htmlInput,
                        "aria-describedby": lotsError ? `${lotsId}-error` : `${lotsId}-hint`,
                        "aria-invalid": lotsError ? true : undefined,
                      },
                    }}
                  />
                )}
              />
            )}
            {lotsError ? (
              <span id={`${lotsId}-error`} className={sharedStyles.fieldError}>
                {lotsError}
              </span>
            ) : (
              <span id={`${lotsId}-hint`} className={sharedStyles.fieldHint}>
                Chọn một hoặc nhiều lô của món trong mẻ nấu này.
              </span>
            )}
          </div>

          <div className={sharedStyles.fieldGroup}>
            <div className={styles.labelRow}>
              <label htmlFor={descId} className={sharedStyles.fieldLabel}>
                Mô tả vấn đề
                <span className={sharedStyles.requiredMark}>*</span>
              </label>
              <CharCount value={value.description} />
            </div>
            <textarea
              id={descId}
              maxLength={DESCRIPTION_MAX + 200}
              className={`${sharedStyles.textareaInput} ${
                descriptionError ? sharedStyles.inputError : ""
              }`}
              placeholder="VD: Mẫu thịt kho có vi khuẩn E.coli vượt ngưỡng cho phép."
              value={value.description}
              aria-invalid={descriptionError ? true : undefined}
              aria-describedby={descriptionError ? `${descId}-error` : `${descId}-hint`}
              onChange={event => {
                dispatch({ type: "SET_DESCRIPTION", key: item.key, value: event.target.value })
                onClearErrors([errorKey.description(item.key)])
              }}
              disabled={disabled}
            />
            {descriptionError ? (
              <span id={`${descId}-error`} className={sharedStyles.fieldError}>
                {descriptionError}
              </span>
            ) : (
              <span id={`${descId}-hint`} className={sharedStyles.fieldHint}>
                Từ {DESCRIPTION_MIN} đến {DESCRIPTION_MAX} ký tự.
              </span>
            )}
          </div>
        </div>
      ) : null}
    </li>
  )
}

ItemAssessment.propTypes = {
  item: PropTypes.object.isRequired,
  value: PropTypes.object.isRequired,
  errors: PropTypes.object.isRequired,
  disabled: PropTypes.bool,
  dispatch: PropTypes.func.isRequired,
  onClearErrors: PropTypes.func.isRequired,
}

const EMPTY_ITEM = { status: "", ingredientLotIds: [], description: "" }
const EMPTY_MEAL = { kitchenFault: false, description: "" }

/**
 * v2.1 (E1–E7): Phần xác nhận mẫu lưu theo bữa, dùng chung cho form ghi kết quả và form sửa xác nhận.
 * Mỗi món trong mẻ nấu chọn đúng một trong hai trạng thái; "Có vấn đề" mở chọn nguyên liệu và mô tả.
 * Dưới mỗi bữa có mục lỗi chế biến/bảo quản tại bếp, ngang hàng với phần xác nhận mẫu.
 */
function SampleAssessmentFields({ options, draft, errors, disabled, dispatch, onClearErrors }) {
  const meals = Array.isArray(options?.meals) ? options.meals : []

  if (meals.length === 0) {
    return (
      <div className={`${sharedStyles.banner} ${sharedStyles.bannerInfo}`}>
        <CircleDashed size={16} aria-hidden="true" style={{ flexShrink: 0, marginTop: 2 }} />
        <span>Hồ sơ không có món nào trong phạm vi xác nhận mẫu lưu.</span>
      </div>
    )
  }

  return (
    <div className={styles.mealList}>
      {meals.map(meal => {
        const conclusion = previewMealConclusion(meal, draft)
        const ConclusionIcon = CONCLUSION_ICON[conclusion.state]
        const mealValue = draft?.meals?.[meal.key] || EMPTY_MEAL
        const kitchenId = toDomId("sa-kitchen", meal.key)
        const kitchenToggleId = toDomId("sa-kitchen-toggle", meal.key)
        const kitchenError =
          errors[errorKey.kitchen(meal.key)] || errors[errorKey.meal(meal.key)]
        const mealTitleId = toDomId("sa-meal", meal.key)

        return (
          <section key={meal.key} className={styles.mealBlock} aria-labelledby={mealTitleId}>
            <header className={styles.mealHeader}>
              <div className={styles.mealTitleGroup}>
                <h3 id={mealTitleId} className={styles.mealTitle}>
                  {meal.mealName}
                </h3>
                <span className={styles.mealMeta}>
                  {formatDateVi(meal.mealDate)} · Đã xác nhận {conclusion.assessedCount}/
                  {conclusion.total} món
                </span>
              </div>
              <span
                className={`${styles.conclusion} ${styles[`conclusion_${conclusion.tone}`] || ""}`}
                aria-live="polite"
              >
                <ConclusionIcon size={16} aria-hidden="true" />
                <span>{conclusion.label}</span>
              </span>
            </header>

            {meal.items.length === 0 ? (
              <p className={sharedStyles.mutedText}>Bữa này không có món nào cần xác nhận mẫu.</p>
            ) : (
              <ol className={styles.itemList}>
                {meal.items.map(item => (
                  <ItemAssessment
                    key={item.key}
                    item={item}
                    value={draft?.items?.[item.key] || EMPTY_ITEM}
                    errors={errors}
                    disabled={disabled}
                    dispatch={dispatch}
                    onClearErrors={onClearErrors}
                  />
                ))}
              </ol>
            )}

            <div className={`${styles.kitchenBlock} ${mealValue.kitchenFault ? styles.kitchenBlockActive : ""}`}>
              <FormControlLabel
                className={styles.kitchenToggle}
                control={
                  <Checkbox
                    size="small"
                    color="error"
                    checked={mealValue.kitchenFault}
                    disabled={disabled}
                    slotProps={{ input: { id: kitchenToggleId } }}
                    onChange={event => {
                      dispatch({
                        type: "SET_KITCHEN_FAULT",
                        key: meal.key,
                        checked: event.target.checked,
                      })
                      onClearErrors([errorKey.kitchen(meal.key), errorKey.meal(meal.key)])
                    }}
                  />
                }
                label={KITCHEN_FAULT_LABEL}
              />
              {mealValue.kitchenFault ? (
                <div className={sharedStyles.fieldGroup}>
                  <div className={styles.labelRow}>
                    <label htmlFor={kitchenId} className={sharedStyles.fieldLabel}>
                      Mô tả lỗi tại bếp
                      <span className={sharedStyles.requiredMark}>*</span>
                    </label>
                    <CharCount value={mealValue.description} />
                  </div>
                  <textarea
                    id={kitchenId}
                    maxLength={DESCRIPTION_MAX + 200}
                    className={`${sharedStyles.textareaInput} ${
                      kitchenError ? sharedStyles.inputError : ""
                    }`}
                    placeholder="VD: Thức ăn để ở nhiệt độ phòng quá 4 giờ trước khi chia suất."
                    value={mealValue.description}
                    aria-invalid={kitchenError ? true : undefined}
                    aria-describedby={kitchenError ? `${kitchenId}-error` : `${kitchenId}-hint`}
                    onChange={event => {
                      dispatch({
                        type: "SET_KITCHEN_DESCRIPTION",
                        key: meal.key,
                        value: event.target.value,
                      })
                      onClearErrors([errorKey.kitchen(meal.key), errorKey.meal(meal.key)])
                    }}
                    disabled={disabled}
                  />
                  {kitchenError ? (
                    <span id={`${kitchenId}-error`} className={sharedStyles.fieldError}>
                      {kitchenError}
                    </span>
                  ) : (
                    <span id={`${kitchenId}-hint`} className={sharedStyles.fieldHint}>
                      Vẫn cần xác nhận đủ mọi mẫu của bữa. Lỗi tại bếp không dẫn tới chế tài nhà cung cấp.
                    </span>
                  )}
                </div>
              ) : null}
            </div>
          </section>
        )
      })}
    </div>
  )
}

SampleAssessmentFields.propTypes = {
  options: PropTypes.shape({ meals: PropTypes.array }).isRequired,
  draft: PropTypes.shape({ items: PropTypes.object, meals: PropTypes.object }).isRequired,
  errors: PropTypes.object.isRequired,
  disabled: PropTypes.bool,
  dispatch: PropTypes.func.isRequired,
  onClearErrors: PropTypes.func.isRequired,
}

/**
 * Khối "Xác nhận mẫu lưu theo bữa" kèm trạng thái tải/lỗi, nhận kết quả của `useSampleAssessmentForm`.
 * Dùng chung cho form ghi kết quả (A) và form sửa xác nhận (B).
 */
export function SampleAssessmentFormSection({ form, disabled }) {
  const total = countAssessmentItems(form.options)
  return (
    <div className={sharedStyles.fieldGroup}>
      <div className={styles.sectionHead}>
        <span className={sharedStyles.fieldLabel}>
          Xác nhận mẫu lưu theo bữa
          <span className={sharedStyles.requiredMark}>*</span>
        </span>
        <span className={sharedStyles.fieldHint}>
          Chọn “Không có vấn đề” hoặc “Có vấn đề” cho từng món trong mẻ nấu
          {total > 0 ? ` (${total} món)` : ""}. Nhà cung cấp và nguồn cung vi phạm được suy ra từ các lô
          nguyên liệu bị chọn.
        </span>
      </div>

      {form.loading ? (
        <div className={styles.stateRow} role="status">
          <CircularProgress size={18} />
          <span>Đang tải danh sách món cần xác nhận...</span>
        </div>
      ) : form.loadError ? (
        <div className={`${sharedStyles.banner} ${sharedStyles.bannerDanger}`} role="alert">
          <AlertTriangle size={16} aria-hidden="true" style={{ flexShrink: 0, marginTop: 2 }} />
          <div className={styles.stateBody}>
            <span>{form.loadError}</span>
            <Button type="button" size="small" variant="outlined" color="inherit" onClick={form.retry}>
              Thử lại
            </Button>
          </div>
        </div>
      ) : form.options ? (
        <>
          {form.generalErrors.length > 0 ? (
            <div className={`${sharedStyles.banner} ${sharedStyles.bannerDanger}`} role="alert">
              <AlertTriangle size={16} aria-hidden="true" style={{ flexShrink: 0, marginTop: 2 }} />
              <span>{form.generalErrors.join(" ")}</span>
            </div>
          ) : null}
          <SampleAssessmentFields
            options={form.options}
            draft={form.draft}
            errors={form.errors}
            disabled={disabled}
            dispatch={form.dispatch}
            onClearErrors={form.clearErrors}
          />
        </>
      ) : null}
    </div>
  )
}

SampleAssessmentFormSection.propTypes = {
  form: PropTypes.shape({
    options: PropTypes.object,
    loading: PropTypes.bool,
    loadError: PropTypes.string,
    retry: PropTypes.func,
    draft: PropTypes.object,
    dispatch: PropTypes.func,
    errors: PropTypes.object,
    generalErrors: PropTypes.array,
    clearErrors: PropTypes.func,
  }).isRequired,
  disabled: PropTypes.bool,
}

export default SampleAssessmentFields
