import React, { useEffect, useMemo, useRef, useState } from "react"
import PropTypes from "prop-types"
import dayjs from "dayjs"
import "dayjs/locale/vi"
import { Button, CircularProgress, Dialog, DialogContent } from "@mui/material"
import { AdapterDayjs } from "@mui/x-date-pickers/AdapterDayjs"
import { DateTimePicker } from "@mui/x-date-pickers/DateTimePicker"
import { LocalizationProvider } from "@mui/x-date-pickers/LocalizationProvider"
import { viVN } from "@mui/x-date-pickers/locales"
import {
  Check,
  Clock,
  Info,
  Send,
  ShieldAlert,
  UtensilsCrossed,
  X,
} from "lucide-react"
import { EvidenceFilePicker } from "src/components/EvidenceFiles"
import FoodSafetyIncidentService, {
  extractApiError,
  formatDateVi,
  getFilesError,
  PRELIMINARY_ASSESSMENT,
  PRELIMINARY_ASSESSMENT_OPTIONS,
  toIsoWithTimezone,
} from "src/services/FoodSafetyIncidentService"
import { mealLabel } from "src/utils/schoolMeals"
import styles from "../FoodSafetyIncidents.module.scss"

const WEEKDAYS = ["CN", "T2", "T3", "T4", "T5", "T6", "T7"]
const PICKER_LOCALE_TEXT = {
  ...viVN.components.MuiLocalizationProvider.defaultProps.localeText,
  fieldDayPlaceholder: () => "dd",
  fieldMonthPlaceholder: () => "mm",
  fieldYearPlaceholder: () => "yyyy",
  fieldHoursPlaceholder: () => "hh",
  fieldMinutesPlaceholder: () => "mm",
}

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

  const [windowBounds, setWindowBounds] = useState(() => {
    const end = dayjs().second(0).millisecond(0)
    return { start: end.subtract(24, "hour"), end }
  })

  const [title, setTitle] = useState("")
  const [description, setDescription] = useState("")
  const [reportedSymptomaticCount, setReportedSymptomaticCount] = useState("1")
  const [symptomDescription, setSymptomDescription] = useState("")
  const [occurredAtValue, setOccurredAtValue] = useState(() =>
    dayjs().second(0).millisecond(0),
  )
  const [pickerError, setPickerError] = useState("")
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

  const errorBannerRef = useRef(null)

  useEffect(() => {
    if (!open) return undefined

    const now = dayjs().second(0).millisecond(0)
    setWindowBounds({ start: now.subtract(24, "hour"), end: now })
    setTitle("")
    setDescription("")
    setReportedSymptomaticCount("1")
    setSymptomDescription("")
    setOccurredAtValue(now)
    setPickerError("")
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

  const isOccurredAtValid = Boolean(occurredAtValue && occurredAtValue.isValid())
  const isOccurredAtOutOfRange = useMemo(() => {
    if (!occurredAtValue) return false
    if (!occurredAtValue.isValid()) return true
    return (
      occurredAtValue.isBefore(windowBounds.start) ||
      occurredAtValue.isAfter(windowBounds.end)
    )
  }, [occurredAtValue, windowBounds])

  const occurredAtIso = useMemo(() => {
    if (!isOccurredAtValid || isOccurredAtOutOfRange) return ""
    return toIsoWithTimezone(occurredAtValue.format("YYYY-MM-DDTHH:mm"))
  }, [occurredAtValue, isOccurredAtValid, isOccurredAtOutOfRange])

  const timeRangeText = useMemo(
    () =>
      `${windowBounds.start.format("HH:mm DD/MM")} – ${windowBounds.end.format("HH:mm DD/MM")}`,
    [windowBounds],
  )

  const occurredAtErrorMessage = useMemo(() => {
    if (fieldErrors.occurredAt) return fieldErrors.occurredAt
    if (isOccurredAtOutOfRange || pickerError) {
      return `Chỉ được chọn thời điểm trong vòng 24 giờ gần nhất (${timeRangeText}).`
    }
    return ""
  }, [fieldErrors.occurredAt, isOccurredAtOutOfRange, pickerError, timeRangeText])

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

  const noMealsInWindow =
    classIds.length > 0 &&
    Boolean(occurredAtIso) &&
    !loadingMeals &&
    !mealsError &&
    mealOptions.length === 0

  const submitDisabled =
    submitting ||
    isOccurredAtOutOfRange ||
    Boolean(pickerError) ||
    !isOccurredAtValid ||
    loadingMeals ||
    noMealsInWindow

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

    if (!isOccurredAtValid) {
      errors.occurredAt = "Vui lòng chọn thời điểm phát sinh hợp lệ."
    } else if (isOccurredAtOutOfRange || pickerError) {
      errors.occurredAt = `Thời điểm phát sinh phải nằm trong vòng 24 giờ gần nhất (${timeRangeText}).`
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
    if (submitDisabled) return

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
      requestAnimationFrame(() => errorBannerRef.current?.focus())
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
      aria-labelledby="report-incident-dialog-title"
      slotProps={{ paper: { className: styles.reportDialogPaper } }}
    >
      <form className={styles.reportDialogForm} onSubmit={handleSubmit} noValidate>
        <header className={styles.reportDialogHeader}>
          <div className={styles.reportDialogLead}>
            <span className={styles.reportDialogIcon} aria-hidden="true">
              <ShieldAlert size={20} />
            </span>
            <div>
              <h2
                id="report-incident-dialog-title"
                className={styles.reportDialogTitle}
              >
                {isDirect
                  ? "Tạo báo cáo ngộ độc gửi trực tiếp ATTP"
                  : "Gửi báo cáo ngộ độc"}
              </h2>
              <p className={styles.reportDialogSub}>
                Chỉ áp dụng cho sự cố phát sinh trong vòng 24 giờ gần nhất để đảm bảo truy xuất chính xác bữa ăn.
              </p>
            </div>
          </div>
          <button
            type="button"
            className={styles.reportCloseBtn}
            aria-label="Đóng hộp thoại"
            onClick={onClose}
            disabled={submitting}
          >
            <X size={18} aria-hidden="true" />
          </button>
        </header>

        <DialogContent dividers sx={{ p: { xs: 2, sm: 3 }, flex: 1, minHeight: 0, overflowY: "auto" }}>
          <div className={styles.formStack}>
            {isDirect ? (
              <div className={`${styles.banner} ${styles.bannerInfo}`}>
                <Info size={16} style={{ marginTop: 2, flexShrink: 0 }} />
                <span>
                  Hồ sơ tạo trực tiếp bởi Ban Giám Hiệu sẽ được chuyển ngay tới
                  đơn vị ATTP cấp xã phụ trách địa bàn trường và tự động dựng
                  cây truy xuất từ các bữa nghi ngờ đã chọn.
                </span>
              </div>
            ) : null}

            {submitError ? (
              <div
                ref={errorBannerRef}
                tabIndex={-1}
                className={`${styles.banner} ${styles.bannerDanger}`}
                role="alert"
              >
                <ShieldAlert size={16} style={{ marginTop: 2, flexShrink: 0 }} />
                <span>{submitError}</span>
              </div>
            ) : null}

            {/* PHẦN 1: THÔNG TIN SỰ CỐ & THỜI ĐIỂM (KHÓA CỨNG 24H) */}
            <section className={styles.reportSectionCard}>
              <div className={styles.reportSectionHead}>
                <h3 className={styles.reportSectionTitle}>
                  <span className={styles.reportSectionStep}>1</span>
                  <span>Thông tin sự cố &amp; thời điểm phát sinh</span>
                </h3>
                <span className={styles.reportSectionBadge}>
                  <Clock size={12} aria-hidden="true" />
                  <span>Khung 24h: {timeRangeText}</span>
                </span>
              </div>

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
                      fieldErrors.reportedSymptomaticCount
                        ? styles.inputError
                        : ""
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
                  <label
                    htmlFor="incident-occurred-at"
                    className={styles.fieldLabel}
                  >
                    Thời điểm phát sinh (trong 24 giờ qua)
                    <span className={styles.requiredMark}>*</span>
                  </label>
                  <div className={styles.timePickerWrap}>
                    <LocalizationProvider
                      dateAdapter={AdapterDayjs}
                      adapterLocale="vi"
                      localeText={PICKER_LOCALE_TEXT}
                    >
                      <DateTimePicker
                        value={occurredAtValue}
                        format="DD/MM/YYYY HH:mm"
                        ampm={false}
                        minDateTime={windowBounds.start}
                        maxDateTime={windowBounds.end}
                        disableFuture
                        dayOfWeekFormatter={day => WEEKDAYS[day.day()]}
                        disabled={submitting}
                        onError={reason => setPickerError(reason || "")}
                        onChange={next => {
                          setOccurredAtValue(next)
                          clearFieldError("occurredAt")
                        }}
                        slotProps={{
                          textField: {
                            id: "incident-occurred-at",
                            size: "small",
                            fullWidth: true,
                            error: Boolean(occurredAtErrorMessage),
                          },
                        }}
                      />
                    </LocalizationProvider>
                  </div>
                  {occurredAtErrorMessage ? (
                    <span className={styles.fieldError} role="alert">
                      {occurredAtErrorMessage}
                    </span>
                  ) : (
                    <span className={styles.fieldHint}>
                      Mọi ngày/giờ ngoài khung 24 giờ gần nhất đã bị khóa để đảm bảo có dữ liệu bữa ăn đối chiếu.
                    </span>
                  )}
                </div>
              </div>
            </section>

            {/* PHẦN 2: CHỌN LỚP & BỮA ĂN NGHI NGỜ */}
            <section className={styles.reportSectionCard}>
              <div className={styles.reportSectionHead}>
                <h3 className={styles.reportSectionTitle}>
                  <span className={styles.reportSectionStep}>2</span>
                  <span>Lớp học &amp; bữa ăn nghi ngờ</span>
                </h3>
                {mealSelections.length > 0 ? (
                  <span className={styles.reportSectionBadge}>
                    Đã chọn {classIds.length} lớp · {mealSelections.length} bữa
                  </span>
                ) : null}
              </div>

              {/* Chọn nhiều lớp */}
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
                  <div
                    className={styles.mutedText}
                    style={{ display: "flex", alignItems: "center", gap: 8 }}
                  >
                    <CircularProgress size={16} />
                    <span>Đang tải danh sách lớp...</span>
                  </div>
                ) : classes.length === 0 ? (
                  <div className={`${styles.banner} ${styles.bannerWarning}`}>
                    <ShieldAlert size={16} />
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
                            <Check size={14} strokeWidth={2.5} aria-hidden="true" />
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

              {/* Bữa ăn nghi ngờ trong 24 giờ trước occurredAt */}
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
                  <Info size={16} style={{ marginTop: 2, flexShrink: 0 }} />
                  <span>
                    <strong>Lưu ý:</strong> Bữa nghi ngờ chỉ chọn một lần lúc tạo và không thể thay đổi sau đó.
                  </span>
                </div>

                {classIds.length === 0 ? (
                  <div className={styles.mealEmptyCard}>
                    <UtensilsCrossed size={16} aria-hidden="true" />
                    <span>
                      Chọn ít nhất 1 lớp học ở trên để hệ thống tải danh sách bữa ăn đã phân bổ trong 24 giờ trước thời điểm phát sinh.
                    </span>
                  </div>
                ) : !occurredAtIso ? (
                  <div className={styles.mealEmptyCard}>
                    <Clock size={16} aria-hidden="true" />
                    <span>
                      Chọn thời điểm phát sinh hợp lệ trong khung 24 giờ gần nhất ({timeRangeText}) để tải bữa ăn.
                    </span>
                  </div>
                ) : loadingMeals ? (
                  <div
                    className={styles.mutedText}
                    style={{ display: "flex", alignItems: "center", gap: 8 }}
                  >
                    <CircularProgress size={16} />
                    <span>Đang tải các bữa ăn đã phân bổ trong 24 giờ qua...</span>
                  </div>
                ) : mealsError ? (
                  <div className={`${styles.banner} ${styles.bannerDanger}`} role="alert">
                    <ShieldAlert size={16} />
                    <span>{mealsError}</span>
                  </div>
                ) : mealOptions.length === 0 ? (
                  <div className={styles.mealEmptyCard} role="status">
                    <UtensilsCrossed size={16} aria-hidden="true" />
                    <span>
                      <strong>Không có bữa ăn đã phân bổ</strong> (DISTRIBUTED/FINALIZED) cho các lớp đã chọn trong 24 giờ trước thời điểm này. Nút gửi đã tạm khóa — hãy chọn lớp khác hoặc điều chỉnh giờ trong khung 24 giờ gần nhất.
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
                        opt.portionCount ??
                        opt.totalPortions ??
                        opt.allocatedPortions ??
                        null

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
            </section>

            {/* PHẦN 3: MÔ TẢ & CHỨNG CỨ */}
            <section className={styles.reportSectionCard}>
              <div className={styles.reportSectionHead}>
                <h3 className={styles.reportSectionTitle}>
                  <span className={styles.reportSectionStep}>3</span>
                  <span>Diễn biến, triệu chứng &amp; chứng cứ</span>
                </h3>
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
                    {description.trim().length.toLocaleString("vi-VN")}/2.000 ký tự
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
                        fieldErrors.preliminaryAssessment
                          ? styles.inputError
                          : ""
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
            </section>
          </div>
        </DialogContent>

        <footer className={styles.reportDialogFooter}>
          <span
            className={`${styles.reportFooterStatus} ${
              noMealsInWindow || isOccurredAtOutOfRange
                ? styles.reportFooterStatusWarn
                : ""
            }`}
          >
            {isOccurredAtOutOfRange || pickerError ? (
              <>
                <Clock size={14} aria-hidden="true" />
                <span>Thời điểm nằm ngoài khung 24 giờ gần nhất</span>
              </>
            ) : noMealsInWindow ? (
              <>
                <UtensilsCrossed size={14} aria-hidden="true" />
                <span>Chưa có bữa ăn trong 24h qua — chưa thể gửi</span>
              </>
            ) : mealSelections.length > 0 ? (
              <>
                <Check size={14} aria-hidden="true" />
                <span>
                  Sẵn sàng gửi ({classIds.length} lớp · {mealSelections.length} bữa nghi ngờ)
                </span>
              </>
            ) : (
              <>
                <Clock size={14} aria-hidden="true" />
                <span>Khung hợp lệ: {timeRangeText}</span>
              </>
            )}
          </span>

          <div className={styles.reportFooterActions}>
            <Button
              type="button"
              variant="outlined"
              color="inherit"
              onClick={onClose}
              disabled={submitting}
              sx={{ borderColor: "#cfdcd5", color: "#334155" }}
            >
              Hủy
            </Button>
            <Button
              type="submit"
              variant="contained"
              disabled={submitDisabled}
              startIcon={
                submitting ? (
                  <CircularProgress size={15} color="inherit" />
                ) : (
                  <Send size={15} />
                )
              }
              sx={{
                bgcolor: "#0a8066",
                "&:hover": { bgcolor: "#086853" },
              }}
            >
              {submitting
                ? "Đang gửi..."
                : isDirect
                  ? "Tạo và chuyển ATTP"
                  : "Gửi báo cáo ngộ độc"}
            </Button>
          </div>
        </footer>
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
