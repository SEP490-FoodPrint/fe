import React, { useEffect, useMemo, useState } from "react"
import PropTypes from "prop-types"
import {
  Button,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
} from "@mui/material"
import {
  CheckOutlined,
  InfoOutlined,
  RestaurantOutlined,
  WarningAmberOutlined,
} from "@mui/icons-material"
import { EvidenceFilePicker } from "src/components/EvidenceFiles"
import FoodSafetyIncidentService, {
  extractApiError,
  formatDateVi,
  getDefaultDatetimeLocalValue,
  getFilesError,
  PRELIMINARY_ASSESSMENT,
  PRELIMINARY_ASSESSMENT_OPTIONS,
  toIsoWithTimezone,
} from "src/services/FoodSafetyIncidentService"
import { mealLabel } from "src/utils/schoolMeals"
import styles from "../FoodSafetyIncidents.module.scss"

function getMealOptionId(opt) {
  return opt?.mealAllocationId || opt?.id || ""
}

function formatMealOptionDishes(opt) {
  const dishes = Array.isArray(opt?.dishes) ? opt.dishes : []
  if (dishes.length === 0) return ""
  return dishes
    .map(d => (typeof d === "string" ? d : d?.dishName || d?.name || ""))
    .filter(Boolean)
    .join(", ")
}

function ReportIncidentDialog({
  open,
  mode,
  isHomeroomTeacher,
  currentUserId,
  onClose,
  onSuccess,
}) {
  const isDirect = mode === "direct"

  const [title, setTitle] = useState("")
  const [description, setDescription] = useState("")
  const [reportedSymptomaticCount, setReportedSymptomaticCount] = useState("1")
  const [symptomDescription, setSymptomDescription] = useState("")
  const [occurredAt, setOccurredAt] = useState("")
  const [classIds, setClassIds] = useState([])
  const [mealSelections, setMealSelections] = useState([])
  const [preliminaryAssessment, setPreliminaryAssessment] = useState(
    PRELIMINARY_ASSESSMENT.SCHOOL_MEAL_SUSPECTED,
  )
  const [preliminaryNote, setPreliminaryNote] = useState("")

  const [classes, setClasses] = useState([])
  const [loadingClasses, setLoadingClasses] = useState(false)

  const [mealOptions, setMealOptions] = useState([])
  const [loadingMeals, setLoadingMeals] = useState(false)
  const [mealsError, setMealsError] = useState("")

  const [fieldErrors, setFieldErrors] = useState({})
  const [files, setFiles] = useState([])
  const [submitError, setSubmitError] = useState("")
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    if (!open) return undefined

    setTitle("")
    setDescription("")
    setReportedSymptomaticCount("1")
    setSymptomDescription("")
    setOccurredAt(getDefaultDatetimeLocalValue())
    setClassIds([])
    setMealSelections([])
    setMealOptions([])
    setMealsError("")
    setPreliminaryAssessment(PRELIMINARY_ASSESSMENT.SCHOOL_MEAL_SUSPECTED)
    setPreliminaryNote("")
    setFiles([])
    setFieldErrors({})
    setSubmitError("")

    const controller = new AbortController()
    setLoadingClasses(true)

    FoodSafetyIncidentService.listSchoolClasses(controller.signal, {
      preferMealOptions: !isDirect,
      homeroomOnly: isHomeroomTeacher,
    })
      .then(list => {
        if (controller.signal.aborted) return
        setClasses(list)
        if (isHomeroomTeacher) {
          const ownClasses = list.filter(
            c => c.homeroomTeacherId === currentUserId,
          )
          if (ownClasses.length > 0) {
            setClassIds(ownClasses.map(c => c.id))
          } else if (list.length === 1) {
            setClassIds([list[0].id])
          }
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setClasses([])
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoadingClasses(false)
        }
      })

    return () => controller.abort()
  }, [open, isDirect, isHomeroomTeacher, currentUserId])

  const occurredAtIso = useMemo(
    () => (occurredAt ? toIsoWithTimezone(occurredAt) : ""),
    [occurredAt],
  )

  // GĐ1 (FR-102): Tự động tải danh sách bữa đã phân bổ trong 24h trước occurredAt
  useEffect(() => {
    if (!open) return undefined
    if (classIds.length === 0 || !occurredAtIso) {
      setMealOptions([])
      setMealSelections([])
      setMealsError("")
      setLoadingMeals(false)
      return undefined
    }

    const controller = new AbortController()
    setLoadingMeals(true)
    setMealsError("")

    FoodSafetyIncidentService.getMealOptions(
      { classIds, occurredAt: occurredAtIso },
      controller.signal,
    )
      .then(result => {
        if (controller.signal.aborted) return
        const items = Array.isArray(result.items) ? result.items : []
        setMealOptions(items)
        const validIds = new Set(items.map(getMealOptionId).filter(Boolean))
        setMealSelections(prev => prev.filter(id => validIds.has(id)))
      })
      .catch(error => {
        if (error?.name === "CanceledError" || controller.signal.aborted) return
        setMealOptions([])
        setMealSelections([])
        setMealsError(
          extractApiError(
            error,
            "Không thể tải danh sách bữa ăn trong 24 giờ trước thời điểm phát sinh.",
          ).message,
        )
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoadingMeals(false)
      })

    return () => controller.abort()
  }, [open, classIds, occurredAtIso])

  const clearFieldError = key => {
    setFieldErrors(prev => {
      if (!prev[key]) return prev
      const next = { ...prev }
      delete next[key]
      return next
    })
    if (submitError) setSubmitError("")
  }

  const toggleClass = id => {
    setClassIds(prev =>
      prev.includes(id) ? prev.filter(item => item !== id) : [...prev, id],
    )
    clearFieldError("classIds")
    clearFieldError("mealSelections")
  }

  const toggleMealSelection = allocationId => {
    setMealSelections(prev =>
      prev.includes(allocationId)
        ? prev.filter(item => item !== allocationId)
        : [...prev, allocationId],
    )
    clearFieldError("mealSelections")
  }

  const selectAllMeals = () => {
    const allIds = mealOptions.map(getMealOptionId).filter(Boolean)
    setMealSelections(allIds)
    clearFieldError("mealSelections")
  }

  const validate = () => {
    const errors = {}
    const trimmedTitle = title.trim()
    const trimmedDesc = description.trim()
    const countNum = Number(reportedSymptomaticCount)

    if (!trimmedTitle) {
      errors.title = "Vui lòng nhập tiêu đề báo cáo ngộ độc."
    } else if (trimmedTitle.length > 255) {
      errors.title = "Tiêu đề không được vượt quá 255 ký tự."
    }

    if (trimmedDesc.length < 10) {
      errors.description = "Mô tả chi tiết cần tối thiểu 10 ký tự."
    } else if (trimmedDesc.length > 2000) {
      errors.description = "Mô tả chi tiết không được vượt quá 2000 ký tự."
    }

    if (
      !Number.isInteger(countNum) ||
      countNum < 1 ||
      countNum > 100000
    ) {
      errors.reportedSymptomaticCount =
        "Số học sinh có triệu chứng phải là số nguyên từ 1 đến 100.000."
    }

    if (!occurredAt || !occurredAtIso) {
      errors.occurredAt = "Vui lòng chọn thời điểm phát sinh sự cố."
    }

    if (classIds.length === 0) {
      errors.classIds = "Vui lòng chọn ít nhất 1 lớp học liên quan."
    }

    if (mealSelections.length === 0) {
      errors.mealSelections =
        "Vui lòng chọn ít nhất 1 bữa ăn nghi ngờ trong vòng 24 giờ trước thời điểm phát sinh."
    }

    if (symptomDescription.trim().length > 2000) {
      errors.symptomDescription =
        "Mô tả triệu chứng không được vượt quá 2000 ký tự."
    }

    if (isDirect) {
      if (!preliminaryAssessment) {
        errors.preliminaryAssessment =
          "Vui lòng chọn nhận định sơ bộ của nhà trường."
      }
      if (preliminaryNote.trim().length > 2000) {
        errors.preliminaryNote =
          "Ghi chú sơ bộ không được vượt quá 2000 ký tự."
      }
    }

    return errors
  }

  const handleSubmit = async event => {
    event.preventDefault()
    if (submitting) return

    const localErrors = validate()
    if (Object.keys(localErrors).length > 0) {
      setFieldErrors(localErrors)
      return
    }

    const payload = {
      title: title.trim(),
      description: description.trim(),
      reportedSymptomaticCount: Number(reportedSymptomaticCount),
      occurredAt: occurredAtIso,
      classIds,
      mealSelections,
    }

    if (symptomDescription.trim()) {
      payload.symptomDescription = symptomDescription.trim()
    }

    if (files.length > 0) payload.files = files

    if (isDirect) {
      payload.preliminaryAssessment = preliminaryAssessment
      if (preliminaryNote.trim()) {
        payload.preliminaryNote = preliminaryNote.trim()
      }
    }

    setSubmitting(true)
    setSubmitError("")
    setFieldErrors({})

    try {
      const created = isDirect
        ? await FoodSafetyIncidentService.reportDirectIncident(payload)
        : await FoodSafetyIncidentService.reportIncident(payload)
      onSuccess(created)
    } catch (error) {
      const parsed = extractApiError(
        error,
        isDirect
          ? "Không thể tạo và gửi báo cáo ngộ độc trực tiếp lúc này."
          : "Không thể gửi báo cáo ngộ độc lúc này.",
      )
      if (parsed.status === 400 && Object.keys(parsed.fields).length > 0) {
        const grouped = {}
        Object.entries(parsed.fields).forEach(([key, msg]) => {
          const root = key.split(".")[0]
          grouped[root] = grouped[root] ? `${grouped[root]} ${msg}` : msg
        })
        setFieldErrors(grouped)
      }
      const filesError = getFilesError(parsed)
      if (filesError) setFieldErrors(prev => ({ ...prev, files: filesError }))
      setSubmitError(parsed.message)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Dialog
      open={open}
      onClose={submitting ? undefined : onClose}
      maxWidth="md"
      fullWidth
    >
      <form onSubmit={handleSubmit} noValidate>
        <DialogTitle sx={{ fontWeight: 700, fontSize: 18 }}>
          {isDirect
            ? "Tạo báo cáo ngộ độc gửi trực tiếp ATTP"
            : "Gửi báo cáo ngộ độc"}
        </DialogTitle>
        <DialogContent dividers>
          <div className={styles.formStack}>
            {isDirect ? (
              <div className={`${styles.banner} ${styles.bannerInfo}`}>
                <InfoOutlined fontSize="small" sx={{ mt: "1px", flexShrink: 0 }} />
                <span>
                  Hồ sơ tạo trực tiếp bởi Ban Giám Hiệu sẽ được chuyển ngay tới
                  đơn vị ATTP cấp xã phụ trách địa bàn trường và tự động dựng
                  cây truy xuất từ các bữa nghi ngờ đã chọn.
                </span>
              </div>
            ) : null}

            {submitError ? (
              <div className={`${styles.banner} ${styles.bannerDanger}`} role="alert">
                <WarningAmberOutlined
                  fontSize="small"
                  sx={{ mt: "1px", flexShrink: 0 }}
                />
                <span>{submitError}</span>
              </div>
            ) : null}

            <div className={styles.fieldGroup}>
              <label htmlFor="incident-title" className={styles.fieldLabel}>
                Tiêu đề báo cáo ngộ độc
                <span className={styles.requiredMark}>*</span>
              </label>
              <input
                id="incident-title"
                type="text"
                maxLength={255}
                className={`${styles.textInput} ${
                  fieldErrors.title ? styles.inputError : ""
                }`}
                placeholder="Ví dụ: Học sinh lớp 3A, 3B có biểu hiện đau bụng sau bữa trưa"
                value={title}
                onChange={e => {
                  setTitle(e.target.value)
                  clearFieldError("title")
                }}
                disabled={submitting}
              />
              {fieldErrors.title ? (
                <span className={styles.fieldError}>{fieldErrors.title}</span>
              ) : null}
            </div>

            <div className={styles.formGridTwo}>
              <div className={styles.fieldGroup}>
                <label
                  htmlFor="incident-symptomatic-count"
                  className={styles.fieldLabel}
                >
                  Số học sinh có triệu chứng
                  <span className={styles.requiredMark}>*</span>
                </label>
                <input
                  id="incident-symptomatic-count"
                  type="number"
                  min={1}
                  max={100000}
                  step={1}
                  className={`${styles.textInput} ${
                    fieldErrors.reportedSymptomaticCount ? styles.inputError : ""
                  }`}
                  value={reportedSymptomaticCount}
                  onChange={e => {
                    setReportedSymptomaticCount(e.target.value)
                    clearFieldError("reportedSymptomaticCount")
                  }}
                  disabled={submitting}
                />
                {fieldErrors.reportedSymptomaticCount ? (
                  <span className={styles.fieldError}>
                    {fieldErrors.reportedSymptomaticCount}
                  </span>
                ) : null}
              </div>

              <div className={styles.fieldGroup}>
                <label htmlFor="incident-occurred-at" className={styles.fieldLabel}>
                  Thời điểm phát sinh
                  <span className={styles.requiredMark}>*</span>
                </label>
                <input
                  id="incident-occurred-at"
                  type="datetime-local"
                  className={`${styles.textInput} ${
                    fieldErrors.occurredAt ? styles.inputError : ""
                  }`}
                  value={occurredAt}
                  onChange={e => {
                    setOccurredAt(e.target.value)
                    clearFieldError("occurredAt")
                  }}
                  disabled={submitting}
                />
                {fieldErrors.occurredAt ? (
                  <span className={styles.fieldError}>
                    {fieldErrors.occurredAt}
                  </span>
                ) : (
                  <span className={styles.fieldHint}>
                    Hệ thống tự liệt kê các bữa đã phát trong 24 giờ trước thời điểm này.
                  </span>
                )}
              </div>
            </div>

            {/* Chọn nhiều lớp (D2) */}
            <div className={styles.fieldGroup}>
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 8,
                }}
              >
                <span className={styles.fieldLabel}>
                  Các lớp học liên quan ({classIds.length} đã chọn)
                  <span className={styles.requiredMark}>*</span>
                </span>
                {!isHomeroomTeacher && classes.length > 1 ? (
                  <div style={{ display: "flex", gap: 6 }}>
                    <Button
                      type="button"
                      size="small"
                      variant="text"
                      disabled={submitting || loadingClasses}
                      onClick={() => {
                        setClassIds(classes.map(c => c.id))
                        clearFieldError("classIds")
                      }}
                    >
                      Chọn tất cả
                    </Button>
                    {classIds.length > 0 ? (
                      <Button
                        type="button"
                        size="small"
                        variant="text"
                        color="inherit"
                        disabled={submitting}
                        onClick={() => setClassIds([])}
                      >
                        Bỏ chọn
                      </Button>
                    ) : null}
                  </div>
                ) : null}
              </div>

              {loadingClasses ? (
                <div className={styles.mutedText} style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <CircularProgress size={16} />
                  <span>Đang tải danh sách lớp...</span>
                </div>
              ) : classes.length === 0 ? (
                <div className={`${styles.banner} ${styles.bannerWarning}`}>
                  <WarningAmberOutlined fontSize="small" />
                  <span>
                    {isHomeroomTeacher
                      ? "Không tìm thấy lớp bạn đang chủ nhiệm."
                      : "Trường chưa có lớp học đang hoạt động."}
                  </span>
                </div>
              ) : (
                <div
                  className={`${styles.classPickerGrid} ${
                    fieldErrors.classIds ? styles.inputError : ""
                  }`}
                  role="group"
                  aria-label="Chọn các lớp học liên quan"
                >
                  {classes.map(cls => {
                    const selected = classIds.includes(cls.id)
                    return (
                      <button
                        key={cls.id}
                        type="button"
                        className={`${styles.classChipBtn} ${
                          selected ? styles.classChipSelected : ""
                        }`}
                        aria-pressed={selected}
                        disabled={submitting}
                        onClick={() => toggleClass(cls.id)}
                      >
                        {selected ? (
                          <CheckOutlined sx={{ fontSize: 15 }} aria-hidden="true" />
                        ) : null}
                        <span>
                          {cls.name}
                          {cls.academicYear ? ` (${cls.academicYear})` : ""}
                        </span>
                      </button>
                    )
                  })}
                </div>
              )}

              {fieldErrors.classIds ? (
                <span className={styles.fieldError}>{fieldErrors.classIds}</span>
              ) : isHomeroomTeacher ? (
                <span className={styles.fieldHint}>
                  Giáo viên chủ nhiệm chỉ chọn được các lớp mình đang chủ nhiệm.
                </span>
              ) : null}
            </div>

            {/* Bữa ăn nghi ngờ trong 24 giờ trước occurredAt (D3, D4) */}
            <div className={styles.fieldGroup}>
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 8,
                }}
              >
                <span className={styles.fieldLabel}>
                  Bữa ăn nghi ngờ trong 24 giờ qua ({mealSelections.length} đã chọn)
                  <span className={styles.requiredMark}>*</span>
                </span>
                {mealOptions.length > 1 ? (
                  <Button
                    type="button"
                    size="small"
                    variant="text"
                    disabled={submitting || loadingMeals}
                    onClick={selectAllMeals}
                  >
                    Chọn tất cả bữa ({mealOptions.length})
                  </Button>
                ) : null}
              </div>

              <div className={`${styles.banner} ${styles.bannerWarning}`}>
                <InfoOutlined fontSize="small" sx={{ mt: "1px", flexShrink: 0 }} />
                <span>
                  <strong>Lưu ý:</strong> Bữa nghi ngờ chỉ chọn một lần lúc tạo và không thể thay đổi sau đó.
                </span>
              </div>

              {classIds.length === 0 || !occurredAtIso ? (
                <div className={styles.mutedText}>
                  Chọn ít nhất 1 lớp và thời điểm phát sinh để hệ thống tải các bữa ăn đã phân bổ trong 24 giờ trước đó.
                </div>
              ) : loadingMeals ? (
                <div className={styles.mutedText} style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <CircularProgress size={16} />
                  <span>Đang tải các bữa ăn đã phân bổ trong 24 giờ qua...</span>
                </div>
              ) : mealsError ? (
                <div className={`${styles.banner} ${styles.bannerDanger}`} role="alert">
                  <WarningAmberOutlined fontSize="small" />
                  <span>{mealsError}</span>
                </div>
              ) : mealOptions.length === 0 ? (
                <div className={`${styles.banner} ${styles.bannerInfo}`}>
                  <RestaurantOutlined fontSize="small" />
                  <span>
                    Không có bữa ăn đã phân bổ (DISTRIBUTED/FINALIZED) nào cho các lớp đã chọn trong vòng 24 giờ trước thời điểm phát sinh. Hãy kiểm tra lại thời điểm phát sinh hoặc lớp liên quan.
                  </span>
                </div>
              ) : (
                <div
                  className={`${styles.mealOptionList} ${
                    fieldErrors.mealSelections ? styles.inputError : ""
                  }`}
                >
                  {mealOptions.map(opt => {
                    const optionId = getMealOptionId(opt)
                    const checked = mealSelections.includes(optionId)
                    const dishSummary = formatMealOptionDishes(opt)
                    const portions =
                      opt.portionCount ?? opt.totalPortions ?? opt.allocatedPortions ?? null

                    return (
                      <label
                        key={optionId}
                        className={`${styles.mealOptionCard} ${
                          checked ? styles.mealOptionSelected : ""
                        }`}
                      >
                        <input
                          type="checkbox"
                          className={styles.alertCheckbox}
                          checked={checked}
                          onChange={() => toggleMealSelection(optionId)}
                          disabled={submitting}
                          style={{ marginTop: 2 }}
                        />
                        <div className={styles.mealOptionInfo}>
                          <div className={styles.mealOptionHeader}>
                            <span>
                              {opt.className || "Lớp học"} ·{" "}
                              {opt.mealType
                                ? mealLabel(opt.mealType, [], opt.mealName)
                                : opt.mealName || "Bữa ăn"}
                              {opt.mealDate ? ` (${formatDateVi(opt.mealDate)})` : ""}
                            </span>
                            {portions != null ? (
                              <span className={styles.portionPill}>
                                {Number(portions).toLocaleString("vi-VN")} suất
                              </span>
                            ) : null}
                          </div>
                          {dishSummary ? (
                            <div className={styles.mealOptionDishes}>
                              Món ăn: {dishSummary}
                            </div>
                          ) : null}
                        </div>
                      </label>
                    )
                  })}
                </div>
              )}

              {fieldErrors.mealSelections ? (
                <span className={styles.fieldError}>
                  {fieldErrors.mealSelections}
                </span>
              ) : null}
            </div>

            <div className={styles.fieldGroup}>
              <label
                htmlFor="incident-description"
                className={styles.fieldLabel}
              >
                Mô tả chi tiết sự việc
                <span className={styles.requiredMark}>*</span>
              </label>
              <textarea
                id="incident-description"
                maxLength={2000}
                className={`${styles.textareaInput} ${
                  fieldErrors.description ? styles.inputError : ""
                }`}
                placeholder="Ghi rõ diễn biến, thời gian phát hiện, các biểu hiện bất thường và biện pháp sơ cứu đã thực hiện (tối thiểu 10 ký tự)."
                value={description}
                onChange={e => {
                  setDescription(e.target.value)
                  clearFieldError("description")
                }}
                disabled={submitting}
              />
              {fieldErrors.description ? (
                <span className={styles.fieldError}>
                  {fieldErrors.description}
                </span>
              ) : (
                <span className={styles.fieldHint}>
                  {description.trim().length}/2000 ký tự
                </span>
              )}
            </div>

            <div className={styles.fieldGroup}>
              <label htmlFor="incident-symptoms" className={styles.fieldLabel}>
                Mô tả triệu chứng (không bắt buộc)
              </label>
              <textarea
                id="incident-symptoms"
                maxLength={2000}
                style={{ minHeight: 74 }}
                className={`${styles.textareaInput} ${
                  fieldErrors.symptomDescription ? styles.inputError : ""
                }`}
                placeholder="Ví dụ: Đau bụng, buồn nôn, sốt nhẹ, tiêu chảy..."
                value={symptomDescription}
                onChange={e => {
                  setSymptomDescription(e.target.value)
                  clearFieldError("symptomDescription")
                }}
                disabled={submitting}
              />
              {fieldErrors.symptomDescription ? (
                <span className={styles.fieldError}>
                  {fieldErrors.symptomDescription}
                </span>
              ) : null}
            </div>

            {isDirect ? (
              <>
                <div className={styles.fieldGroup}>
                  <label
                    htmlFor="incident-prelim-assessment"
                    className={styles.fieldLabel}
                  >
                    Nhận định sơ bộ của nhà trường
                    <span className={styles.requiredMark}>*</span>
                  </label>
                  <select
                    id="incident-prelim-assessment"
                    className={`${styles.selectInput} ${
                      fieldErrors.preliminaryAssessment ? styles.inputError : ""
                    }`}
                    style={{ width: "100%" }}
                    value={preliminaryAssessment}
                    onChange={e => {
                      setPreliminaryAssessment(e.target.value)
                      clearFieldError("preliminaryAssessment")
                    }}
                    disabled={submitting}
                  >
                    {PRELIMINARY_ASSESSMENT_OPTIONS.map(opt => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                  {fieldErrors.preliminaryAssessment ? (
                    <span className={styles.fieldError}>
                      {fieldErrors.preliminaryAssessment}
                    </span>
                  ) : null}
                </div>

                <div className={styles.fieldGroup}>
                  <label
                    htmlFor="incident-prelim-note"
                    className={styles.fieldLabel}
                  >
                    Ghi chú nhận định sơ bộ (không bắt buộc)
                  </label>
                  <textarea
                    id="incident-prelim-note"
                    maxLength={2000}
                    style={{ minHeight: 74 }}
                    className={`${styles.textareaInput} ${
                      fieldErrors.preliminaryNote ? styles.inputError : ""
                    }`}
                    placeholder="Ghi chú thêm của Ban Giám Hiệu gửi đơn vị ATTP..."
                    value={preliminaryNote}
                    onChange={e => {
                      setPreliminaryNote(e.target.value)
                      clearFieldError("preliminaryNote")
                    }}
                    disabled={submitting}
                  />
                  {fieldErrors.preliminaryNote ? (
                    <span className={styles.fieldError}>
                      {fieldErrors.preliminaryNote}
                    </span>
                  ) : null}
                </div>
              </>
            ) : null}

            <EvidenceFilePicker
              value={files}
              onChange={next => {
                setFiles(next)
                clearFieldError("files")
              }}
              disabled={submitting}
              label="Ảnh/tài liệu chứng cứ gốc của phiếu (không bắt buộc)"
              error={fieldErrors.files || ""}
            />
          </div>
        </DialogContent>
        <DialogActions sx={{ px: 3, py: 2 }}>
          <Button
            type="button"
            variant="outlined"
            color="inherit"
            onClick={onClose}
            disabled={submitting}
          >
            Hủy
          </Button>
          <Button
            type="submit"
            variant="contained"
            color="primary"
            disabled={submitting}
          >
            {submitting
              ? "Đang gửi..."
              : isDirect
                ? "Tạo và chuyển ATTP"
                : "Gửi báo cáo ngộ độc"}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  )
}

ReportIncidentDialog.propTypes = {
  open: PropTypes.bool.isRequired,
  mode: PropTypes.oneOf(["report", "direct"]).isRequired,
  isHomeroomTeacher: PropTypes.bool,
  currentUserId: PropTypes.string,
  onClose: PropTypes.func.isRequired,
  onSuccess: PropTypes.func.isRequired,
}

export default ReportIncidentDialog
