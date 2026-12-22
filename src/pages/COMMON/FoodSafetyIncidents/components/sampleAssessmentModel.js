/**
 * v2.1 (E1–E8, E13): Xác nhận mẫu lưu theo bữa trong form ghi kết quả của cán bộ ATTP.
 * Module thuần (không import alias `src/`) để kiểm thử bằng `node --test`.
 *
 * Draft:
 * {
 *   items: { [itemKey]: { status: "" | "NO_ISSUE" | "HAS_ISSUE", ingredientLotIds: string[], description: string } },
 * }
 * Chuyển sang "Không phải nguyên nhân" vẫn giữ lô/mô tả đã nhập trong draft (bấm lại "Nguyên nhân" không mất),
 * nhưng khi gửi lên thì bỏ hẳn (backend trả 400 nếu NO_ISSUE kèm lô hoặc mô tả).
 */

export const ASSESSMENT_STATUS = {
  NO_ISSUE: "NO_ISSUE",
  HAS_ISSUE: "HAS_ISSUE",
}

export const ASSESSMENT_STATUS_LABELS = {
  [ASSESSMENT_STATUS.NO_ISSUE]: "Không phải nguyên nhân",
  [ASSESSMENT_STATUS.HAS_ISSUE]: "Nguyên nhân",
}

export const RETAINED_SAMPLE_STATUS = {
  STORED: "STORED",
  DISPOSED: "DISPOSED",
}

export const DESCRIPTION_MIN = 10
export const DESCRIPTION_MAX = 2000

export const MEAL_CONCLUSION = {
  HAS_ISSUE: "HAS_ISSUE",
  NO_ISSUE: "NO_ISSUE",
  INCOMPLETE: "INCOMPLETE",
}

export const ASSESSMENT_MESSAGES = {
  statusRequired: "Chọn “Nguyên nhân” hoặc “Không phải nguyên nhân”.",
  lotsRequired: "Chọn ít nhất một lô nguyên liệu liên quan.",
  lotsInvalid: "Có lô nguyên liệu không thuộc món trong mẻ nấu này. Chọn lại.",
  descriptionRequired: "Nhập mô tả vấn đề.",
  descriptionMin: `Mô tả vấn đề cần ít nhất ${DESCRIPTION_MIN} ký tự.`,
  descriptionMax: `Mô tả vấn đề tối đa ${DESCRIPTION_MAX} ký tự.`,
}

const asArray = value => (Array.isArray(value) ? value : [])
const asText = value => (typeof value === "string" ? value : "")

export function buildItemKey(cookingBatchId, dishId) {
  return `${cookingBatchId || ""}::${dishId || ""}`
}

export function buildMealKey(mealDate, schoolMealId) {
  return `${mealDate || ""}::${schoolMealId || ""}`
}

/** Khóa lỗi dùng chung cho validate client và lỗi 400 từ backend. */
export const errorKey = {
  status: key => `item:${key}:status`,
  lots: key => `item:${key}:lots`,
  description: key => `item:${key}:description`,
  item: key => `item:${key}:general`,
}

/** id DOM an toàn (khóa chứa UUID và dấu ":"). */
export function toDomId(prefix, key) {
  return `${prefix}-${String(key || "").replace(/[^a-zA-Z0-9_-]/g, "-")}`
}

/** id DOM của ô ứng với một khóa lỗi, để đưa focus tới ô lỗi đầu tiên sau khi gửi. */
export function assessmentFieldId(errorKeyValue) {
  const [, key, field] = String(errorKeyValue).split(/:(.+):/)
  if (field === "lots") return toDomId("sa-lots", key)
  if (field === "description") return toDomId("sa-desc", key)
  return toDomId("sa-status", key)
}

function normalizeLot(lot) {
  const ingredientLotId = lot?.ingredientLotId || lot?.id || ""
  if (!ingredientLotId) return null
  const ingredientName = asText(lot?.ingredientName).trim()
  const lotCode = asText(lot?.lotCode).trim()
  return {
    ingredientLotId,
    ingredientName,
    lotCode,
    // E4: mỗi lô một mục "Tên nguyên liệu - mã lô", không hiện tên nhà cung cấp.
    label: [ingredientName || "Nguyên liệu", lotCode || "Chưa có mã lô"].join(" - "),
  }
}

function normalizeAssessment(assessment) {
  if (!assessment || typeof assessment !== "object") return null
  const status = Object.values(ASSESSMENT_STATUS).includes(assessment.status)
    ? assessment.status
    : ""
  if (!status) return null
  return {
    status,
    ingredientLotIds: asArray(assessment.ingredientLotIds).filter(Boolean),
    description: asText(assessment.description),
  }
}

function normalizeItem(item) {
  const cookingBatchId = item?.cookingBatchId || ""
  const dishId = item?.dishId || ""
  if (!cookingBatchId || !dishId) return null
  const sample = item?.retainedSample
  return {
    key: buildItemKey(cookingBatchId, dishId),
    cookingBatchId,
    cookingBatchCode: asText(item?.cookingBatchCode).trim() || null,
    dishId,
    dishName: asText(item?.dishName).trim() || "Món ăn",
    retainedSample:
      sample && typeof sample === "object"
        ? { id: sample.id || null, status: sample.status || null }
        : null,
    lots: asArray(item?.lots).map(normalizeLot).filter(Boolean),
    assessment: normalizeAssessment(item?.assessment),
  }
}

function normalizeMeal(meal) {
  const mealDate = meal?.mealDate || ""
  const schoolMealId = meal?.schoolMealId || ""
  return {
    key: buildMealKey(mealDate, schoolMealId),
    mealDate,
    schoolMealId,
    mealName: asText(meal?.mealName).trim() || "Bữa ăn",
    items: asArray(meal?.items).map(normalizeItem).filter(Boolean),
  }
}

/** Chuẩn hóa `GET /:id/sample-assessment-options` (và response của `PUT /:id/sample-assessments`). */
export function normalizeAssessmentOptions(payload) {
  const data = payload && typeof payload === "object" ? payload : {}
  return {
    editable: Boolean(data.editable),
    hasResult: Boolean(data.hasResult),
    meals: asArray(data.meals).map(normalizeMeal),
  }
}

export function countAssessmentItems(options) {
  return asArray(options?.meals).reduce(
    (sum, meal) => sum + asArray(meal.items).length,
    0,
  )
}

/** Draft ban đầu: điền sẵn xác nhận đã ghi (khi sửa) hoặc để trống (ghi lần đầu). */
export function createAssessmentDraft(options) {
  const items = {}
  asArray(options?.meals).forEach(meal => {
    asArray(meal.items).forEach(item => {
      const existing = item.assessment
      const validLotIds = new Set(item.lots.map(lot => lot.ingredientLotId))
      items[item.key] = {
        status: existing?.status || "",
        ingredientLotIds: existing
          ? existing.ingredientLotIds.filter(id => validLotIds.has(id))
          : [],
        description: existing?.description || "",
      }
    })
  })
  return { items }
}

const EMPTY_ITEM = { status: "", ingredientLotIds: [], description: "" }

function patchItem(draft, key, patch) {
  const current = draft.items[key] || EMPTY_ITEM
  return { ...draft, items: { ...draft.items, [key]: { ...current, ...patch } } }
}

/** Reducer cho `useReducer` của form (state nhiều giá trị liên quan). */
export function assessmentReducer(draft, action) {
  switch (action?.type) {
    case "RESET":
      return action.draft
    case "SET_STATUS":
      return Object.values(ASSESSMENT_STATUS).includes(action.status)
        ? patchItem(draft, action.key, { status: action.status })
        : draft
    case "SET_LOTS":
      return patchItem(draft, action.key, {
        ingredientLotIds: Array.from(new Set(asArray(action.ingredientLotIds))),
      })
    case "SET_DESCRIPTION":
      return patchItem(draft, action.key, { description: asText(action.value) })
    default:
      return draft
  }
}

function textLengthError(text, messages) {
  const length = asText(text).trim().length
  if (length === 0) return messages.required
  if (length < DESCRIPTION_MIN) return messages.min
  if (length > DESCRIPTION_MAX) return messages.max
  return ""
}

/**
 * Kiểm tra giống backend: mọi món trong mẻ nấu phải có một trong hai trạng thái;
 * "Nguyên nhân" cần ≥1 lô của chính món trong mẻ nấu đó và mô tả 10–2000 ký tự.
 * Trả về map khóa lỗi → câu báo.
 */
export function validateAssessmentDraft(options, draft) {
  const errors = {}
  asArray(options?.meals).forEach(meal => {
    asArray(meal.items).forEach(item => {
      const value = draft?.items?.[item.key] || EMPTY_ITEM
      if (!value.status) {
        errors[errorKey.status(item.key)] = ASSESSMENT_MESSAGES.statusRequired
        return
      }
      if (value.status !== ASSESSMENT_STATUS.HAS_ISSUE) return
      const validLotIds = new Set(item.lots.map(lot => lot.ingredientLotId))
      const lotIds = asArray(value.ingredientLotIds)
      if (lotIds.length === 0) {
        errors[errorKey.lots(item.key)] = ASSESSMENT_MESSAGES.lotsRequired
      } else if (lotIds.some(id => !validLotIds.has(id))) {
        errors[errorKey.lots(item.key)] = ASSESSMENT_MESSAGES.lotsInvalid
      }
      const descriptionError = textLengthError(value.description, {
        required: ASSESSMENT_MESSAGES.descriptionRequired,
        min: ASSESSMENT_MESSAGES.descriptionMin,
        max: ASSESSMENT_MESSAGES.descriptionMax,
      })
      if (descriptionError) errors[errorKey.description(item.key)] = descriptionError
    })
  })
  return errors
}

/**
 * Chuyển draft thành mảng gửi backend theo đúng thứ tự bữa → món của options.
 * `sampleKeys` giữ vị trí từng phần tử để gắn lỗi 400 (`sampleAssessments.3.description`) về đúng ô.
 */
export function serializeAssessmentDraft(options, draft) {
  const sampleAssessments = []
  const sampleKeys = []

  asArray(options?.meals).forEach(meal => {
    asArray(meal.items).forEach(item => {
      const value = draft?.items?.[item.key] || EMPTY_ITEM
      const entry = {
        cookingBatchId: item.cookingBatchId,
        dishId: item.dishId,
        status: value.status,
      }
      if (value.status === ASSESSMENT_STATUS.HAS_ISSUE) {
        const validLotIds = new Set(item.lots.map(lot => lot.ingredientLotId))
        entry.ingredientLotIds = Array.from(
          new Set(asArray(value.ingredientLotIds).filter(id => validLotIds.has(id))),
        )
        entry.description = asText(value.description).trim()
      }
      sampleAssessments.push(entry)
      sampleKeys.push(item.key)
    })
  })

  return { sampleAssessments, sampleKeys }
}

const SAMPLE_FIELD_TO_ERROR = {
  status: errorKey.status,
  ingredientLotIds: errorKey.lots,
  description: errorKey.description,
}

/**
 * Gắn lỗi 400 của backend (`{ [field]: message }` từ `extractApiError`) về từng ô của form.
 * Trả `{ errors, general }`: `general` là câu báo không gắn được vào ô nào
 * (vd. thiếu/thừa mục so với phạm vi → `sampleAssessments`).
 */
export function mapAssessmentServerErrors(fields, { sampleKeys = [] } = {}) {
  const errors = {}
  const general = []
  Object.entries(fields || {}).forEach(([rawPath, message]) => {
    if (!message) return
    const path = String(rawPath).replace(/\[(\d+)\]/g, ".$1")
    const [root, indexText, field] = path.split(".")
    if (root !== "sampleAssessments") return
    const index = Number(indexText)
    const hasIndex = indexText !== undefined && Number.isInteger(index)

    const key = hasIndex ? sampleKeys[index] : undefined
    if (!key) {
      general.push(message)
      return
    }
    const toKey = SAMPLE_FIELD_TO_ERROR[field] || errorKey.item
    const target = toKey(key)
    if (!errors[target]) errors[target] = message
  })
  return { errors, general }
}

/** Thứ tự khóa lỗi theo bố cục form để đưa focus tới ô lỗi đầu tiên. */
export function orderedErrorKeys(options, errors) {
  const order = []
  asArray(options?.meals).forEach(meal => {
    asArray(meal.items).forEach(item => {
      order.push(
        errorKey.status(item.key),
        errorKey.item(item.key),
        errorKey.lots(item.key),
        errorKey.description(item.key),
      )
    })
  })
  return order.filter(key => Boolean(errors?.[key]))
}

/** Lỗi của một ô thay đổi → bỏ lỗi đó (và lỗi chung của mục). */
export function clearAssessmentErrors(errors, keys) {
  const drop = new Set(keys)
  return Object.fromEntries(
    Object.entries(errors || {}).filter(([key]) => !drop.has(key)),
  )
}

/**
 * E7: kết luận xem trước theo từng bữa. "Bữa ăn nguyên nhân" khi có ít nhất một mẫu là nguyên nhân;
 * khi mọi món đều không phải nguyên nhân thì "Không phải bữa ăn nguyên nhân";
 * còn món chưa chọn thì báo chưa đủ để không kết luận sớm.
 */
export function previewMealConclusion(meal, draft) {
  const items = asArray(meal?.items)
  const values = items.map(item => draft?.items?.[item.key] || EMPTY_ITEM)
  const assessedCount = values.filter(value => Boolean(value.status)).length
  const issueCount = values.filter(
    value => value.status === ASSESSMENT_STATUS.HAS_ISSUE,
  ).length
  const base = { assessedCount, total: items.length, issueCount }

  if (issueCount > 0) {
    return { ...base, state: MEAL_CONCLUSION.HAS_ISSUE, label: "Bữa ăn nguyên nhân", tone: "danger" }
  }
  if (assessedCount < items.length) {
    return {
      ...base,
      state: MEAL_CONCLUSION.INCOMPLETE,
      label: `Chưa xác nhận đủ (${assessedCount}/${items.length} món)`,
      tone: "muted",
    }
  }
  return {
    ...base,
    state: MEAL_CONCLUSION.NO_ISSUE,
    label: "Không phải bữa ăn nguyên nhân",
    tone: "success",
  }
}

/** Nhãn mẫu lưu trong form: "Đã lưu mẫu" / "Mẫu đã hủy" / "Không có mẫu lưu". */
export function retainedSampleMeta(retainedSample) {
  if (!retainedSample) return { label: "Không có mẫu lưu", tone: "muted" }
  if (retainedSample.status === RETAINED_SAMPLE_STATUS.DISPOSED) {
    return { label: "Mẫu đã hủy", tone: "warning" }
  }
  if (retainedSample.status === RETAINED_SAMPLE_STATUS.STORED) {
    return { label: "Đã lưu mẫu", tone: "success" }
  }
  return { label: "Không rõ trạng thái mẫu", tone: "muted" }
}
