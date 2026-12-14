import { useCallback, useEffect, useReducer, useState } from "react"
import FoodSafetyIncidentService, {
  extractApiError,
} from "src/services/FoodSafetyIncidentService"
import {
  assessmentFieldId,
  assessmentReducer,
  clearAssessmentErrors,
  createAssessmentDraft,
  mapAssessmentServerErrors,
  normalizeAssessmentOptions,
  orderedErrorKeys,
  serializeAssessmentDraft,
  validateAssessmentDraft,
} from "./sampleAssessmentModel"

const EMPTY_DRAFT = { items: {}, meals: {} }

function prefersReducedMotion() {
  return Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches)
}

/** Đưa focus và cuộn tới phần tử theo id (sau khi React vẽ xong thông báo lỗi). */
export function focusElementById(id) {
  if (!id) return
  requestAnimationFrame(() => {
    const element = document.getElementById(id)
    if (!element) return
    element.focus({ preventScroll: true })
    element.scrollIntoView({
      block: "center",
      behavior: prefersReducedMotion() ? "auto" : "smooth",
    })
  })
}

/**
 * Trạng thái dùng chung của phần xác nhận mẫu lưu: tải options, draft (useReducer),
 * lỗi theo ô, kiểm tra phía client, chuyển sang payload và gắn lỗi 400 từ backend.
 */
export default function useSampleAssessmentForm({ incidentId, open }) {
  const [options, setOptions] = useState(null)
  const [loading, setLoading] = useState(false)
  const [loadError, setLoadError] = useState("")
  const [reloadTick, setReloadTick] = useState(0)
  const [draft, dispatch] = useReducer(assessmentReducer, EMPTY_DRAFT)
  const [errors, setErrors] = useState({})
  const [generalErrors, setGeneralErrors] = useState([])

  useEffect(() => {
    if (!open || !incidentId) return undefined
    const controller = new AbortController()
    setLoading(true)
    setLoadError("")
    setOptions(null)
    setErrors({})
    setGeneralErrors([])
    dispatch({ type: "RESET", draft: EMPTY_DRAFT })

    FoodSafetyIncidentService.getSampleAssessmentOptions(incidentId, controller.signal)
      .then(data => {
        if (controller.signal.aborted) return
        const normalized = normalizeAssessmentOptions(data)
        setOptions(normalized)
        dispatch({ type: "RESET", draft: createAssessmentDraft(normalized) })
      })
      .catch(error => {
        if (error?.name === "CanceledError" || controller.signal.aborted) return
        setLoadError(
          extractApiError(error, "Không tải được danh sách món cần xác nhận mẫu lưu.").message,
        )
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })

    return () => controller.abort()
  }, [open, incidentId, reloadTick])

  const clearErrors = useCallback(keys => {
    setErrors(prev => clearAssessmentErrors(prev, keys))
    setGeneralErrors([])
  }, [])

  const validate = useCallback(
    () => (options ? validateAssessmentDraft(options, draft) : {}),
    [options, draft],
  )

  const serialize = useCallback(() => serializeAssessmentDraft(options, draft), [options, draft])

  /** Gắn lỗi 400; trả về số lỗi thuộc phần xác nhận mẫu. */
  const applyServerErrors = useCallback((fields, indexMaps) => {
    const mapped = mapAssessmentServerErrors(fields, indexMaps)
    setErrors(mapped.errors)
    setGeneralErrors(mapped.general)
    return { count: Object.keys(mapped.errors).length + mapped.general.length, errors: mapped.errors }
  }, [])

  /** Focus ô lỗi đầu tiên theo bố cục form; trả false nếu không có. */
  const focusFirstError = useCallback(
    nextErrors => {
      const [first] = orderedErrorKeys(options, nextErrors)
      if (!first) return false
      focusElementById(assessmentFieldId(first))
      return true
    },
    [options],
  )

  return {
    options,
    loading,
    loadError,
    retry: () => setReloadTick(prev => prev + 1),
    draft,
    dispatch,
    errors,
    setErrors,
    generalErrors,
    setGeneralErrors,
    clearErrors,
    validate,
    serialize,
    applyServerErrors,
    focusFirstError,
  }
}
