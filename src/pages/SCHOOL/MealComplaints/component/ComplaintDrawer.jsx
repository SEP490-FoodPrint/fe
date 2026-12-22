import React, { useEffect, useRef, useState } from "react"
import { Link } from "react-router-dom"
import {
  Alert,
  Button,
  CircularProgress,
  Dialog,
  MenuItem,
  TextField,
} from "@mui/material"
import {
  ArrowRight,
  CalendarDays,
  Check,
  MessageSquareText,
  MessageSquareWarning,
  Send,
  ShieldAlert,
  ShieldCheck,
  Utensils,
  UtensilsCrossed,
  X,
} from "lucide-react"
import { parseApiError } from "src/components/ComplaintThread"
import { EvidenceFilePicker } from "src/components/EvidenceFiles"
import useSchoolMeals from "src/hooks/useSchoolMeals"
import ROUTER from "src/router/ROUTER"
import ComplaintService from "src/services/ComplaintService"
import {
  createComplaintTypes,
  errorMessage,
  formatMealDate,
  getClassComplaintMeals,
  isComplaintMealEligible,
} from "../labels"
import styles from "./ComplaintDrawer.module.scss"

const TYPE_ICONS = {
  MEAL_QUALITY: UtensilsCrossed,
  FOOD_HYGIENE: ShieldCheck,
  OTHER: MessageSquareText,
}

export default function ComplaintDrawer({ isTeacher, onClose, onCreated }) {
  const { meals: schoolMeals } = useSchoolMeals()
  const [options, setOptions] = useState(null)
  const [optionsError, setOptionsError] = useState("")
  const [submitError, setSubmitError] = useState("")
  const [fieldErrors, setFieldErrors] = useState({})
  const [touched, setTouched] = useState({ title: false, description: false })
  const [loadVersion, setLoadVersion] = useState(0)

  // Progressive disclosure: mặc định không bắt buộc gắn bữa ăn
  const [attachMeal, setAttachMeal] = useState(false)
  const [classId, setClassId] = useState("")
  const [mealId, setMealId] = useState("")

  const [complaintType, setComplaintType] = useState("")
  const [title, setTitle] = useState("")
  const [files, setFiles] = useState([])
  const [description, setDescription] = useState("")
  const [saving, setSaving] = useState(false)

  const errorAlertRef = useRef(null)
  const optionalCardRef = useRef(null)

  useEffect(() => {
    if (!attachMeal) return
    requestAnimationFrame(() => {
      optionalCardRef.current?.scrollIntoView?.({
        block: "nearest",
        behavior: "smooth",
      })
    })
  }, [attachMeal, Boolean(options), optionsError])

  useEffect(() => {
    const controller = new AbortController()
    ComplaintService.mealOptions(controller.signal)
      .then(({ data }) => {
        if (!controller.signal.aborted) setOptions(data)
      })
      .catch(error => {
        if (!controller.signal.aborted) {
          setOptionsError(
            errorMessage(error, "Không tải được danh sách bữa ăn hôm nay."),
          )
        }
      })
    return () => controller.abort()
  }, [loadVersion])

  // GVCN chủ nhiệm một lớp thì chọn sẵn khi mở mục gắn bữa; chủ nhiệm nhiều lớp thì hiện ô chọn như phụ huynh
  const classCount = options?.classes?.length || 0
  const autoPickClass = isTeacher && classCount === 1
  const selectedClass = autoPickClass
    ? options.classes[0]
    : options?.classes?.find(item => item.classId === classId)

  const classMeals = getClassComplaintMeals(selectedClass, schoolMeals)
  const activeMealId = attachMeal ? mealId : ""
  const selectedMealObj = activeMealId
    ? classMeals.find(m => m.dailyMealPortionId === activeMealId)
    : null
  const mealValid =
    !activeMealId ||
    isComplaintMealEligible(selectedClass, activeMealId, schoolMeals)

  const trimmedTitleLength = Array.from(title.trim()).length
  const trimmedDescLength = Array.from(description.trim()).length

  const inlineTitleError =
    fieldErrors.title ||
    (touched.title && trimmedTitleLength < 5
      ? "Tiêu đề cần tối thiểu 5 ký tự."
      : "")
  const inlineDescError =
    fieldErrors.description ||
    (touched.description && trimmedDescLength < 10
      ? "Nội dung cần tối thiểu 10 ký tự."
      : "")

  const canSubmit =
    mealValid &&
    Boolean(complaintType) &&
    trimmedTitleLength >= 5 &&
    trimmedTitleLength <= 255 &&
    trimmedDescLength >= 10 &&
    trimmedDescLength <= 2000 &&
    !saving

  function reloadOptions() {
    setOptions(null)
    setOptionsError("")
    setMealId("")
    setLoadVersion(version => version + 1)
  }

  function handleToggleAttachMeal() {
    if (saving) return
    setAttachMeal(prev => {
      const next = !prev
      if (!next) {
        setMealId("")
      }
      return next
    })
  }

  async function submit(event) {
    event.preventDefault()
    setTouched({ title: true, description: true })
    if (!canSubmit) return
    setSaving(true)
    setSubmitError("")
    setFieldErrors({})
    try {
      await ComplaintService.create({
        ...(activeMealId ? { dailyMealPortionId: activeMealId } : {}),
        complaintType,
        title: title.trim(),
        description: description.trim(),
        files,
      })
      onCreated()
    } catch (error) {
      const parsed = parseApiError(error, "Không thể gửi khiếu nại.")
      setSubmitError(parsed.message)
      setFieldErrors(parsed.fields || {})
      if ([404, 409].includes(parsed.status)) reloadOptions()
      requestAnimationFrame(() => errorAlertRef.current?.focus())
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog
      open
      onClose={saving ? undefined : onClose}
      fullWidth
      aria-labelledby="create-complaint-title"
      slotProps={{ paper: { className: styles.dialog } }}
    >
      <form className={styles.form} onSubmit={submit} noValidate>
        <header className={styles.header}>
          <div className={styles.headerLead}>
            <span className={styles.headerIcon} aria-hidden="true">
              <MessageSquareWarning size={20} />
            </span>
            <div className={styles.headerText}>
              <h2 id="create-complaint-title">Gửi khiếu nại tới Ban Giám hiệu</h2>
              <p>Phản ánh trực tiếp đến nhà trường · Gắn bữa ăn chỉ khi cần đối chiếu</p>
            </div>
          </div>
          <button
            type="button"
            className={styles.closeBtn}
            aria-label="Đóng hộp thoại"
            onClick={onClose}
            disabled={saving}
          >
            <X size={18} aria-hidden="true" />
          </button>
        </header>

        <div className={styles.content}>
          <div className={styles.emergencyCallout} role="note">
            <span className={styles.emergencyLead}>
              <ShieldAlert size={16} aria-hidden="true" />
              <span>Học sinh có dấu hiệu ngộ độc thực phẩm?</span>
            </span>
            <Link
              to={ROUTER.SCHOOL_INCIDENTS}
              className={styles.emergencyLink}
              onClick={onClose}
            >
              <span>Báo cáo ngộ độc ngay</span>
              <ArrowRight size={14} aria-hidden="true" />
            </Link>
          </div>

          {submitError ? (
            <Alert
              ref={errorAlertRef}
              tabIndex={-1}
              severity="error"
              role="alert"
              className={styles.errorAlert}
            >
              {submitError}
            </Alert>
          ) : null}

          {/* 1. Loại khiếu nại — thẻ chọn trực quan 1 chạm */}
          <div className={styles.field}>
            <div className={styles.labelRow}>
              <span id="cc-type-label" className={styles.fieldLegend}>
                Loại khiếu nại <span className={styles.required}>*</span>
              </span>
            </div>
            <div
              className={styles.typeGrid}
              role="radiogroup"
              aria-labelledby="cc-type-label"
            >
              {Object.entries(createComplaintTypes).map(([key, label]) => {
                const Icon = TYPE_ICONS[key] || MessageSquareText
                const active = complaintType === key
                return (
                  <button
                    key={key}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    disabled={saving}
                    className={`${styles.typeCard} ${
                      active ? styles.typeCardActive : ""
                    }`}
                    onClick={() => {
                      setComplaintType(key)
                      setFieldErrors(prev => ({ ...prev, complaintType: "" }))
                    }}
                  >
                    <div className={styles.typeCardTop}>
                      <span className={styles.typeCardIcon} aria-hidden="true">
                        <Icon size={16} />
                      </span>
                      {active ? (
                        <span className={styles.typeCardCheck} aria-hidden="true">
                          <Check size={12} strokeWidth={3} />
                        </span>
                      ) : null}
                    </div>
                    <span className={styles.typeCardTitle}>{label}</span>
                  </button>
                )
              })}
            </div>
            {fieldErrors.complaintType ? (
              <p className={styles.fieldErrorText} role="alert">
                {fieldErrors.complaintType}
              </p>
            ) : null}
          </div>

          {/* 2. Tiêu đề */}
          <div className={styles.field}>
            <div className={styles.labelRow}>
              <label htmlFor="cc-title">
                Tiêu đề <span className={styles.required}>*</span>
              </label>
              <span
                className={`${styles.charCount} ${
                  inlineTitleError ? styles.charCountInvalid : ""
                }`}
              >
                {trimmedTitleLength.toLocaleString("vi-VN")}/255
              </span>
            </div>
            <TextField
              id="cc-title"
              required
              size="small"
              placeholder="VD: Khẩu phần món mặn hôm nay hơi ít so với thực đơn"
              value={title}
              disabled={saving}
              error={Boolean(inlineTitleError)}
              onBlur={() => setTouched(prev => ({ ...prev, title: true }))}
              onChange={event => {
                setTitle(event.target.value)
                setFieldErrors(prev => ({ ...prev, title: "" }))
              }}
              slotProps={{ htmlInput: { maxLength: 255 } }}
              helperText={inlineTitleError || "Tối thiểu 5 ký tự, nêu ngắn gọn vấn đề cần xử lý."}
            />
          </div>

          {/* 3. Nội dung chi tiết */}
          <div className={styles.field}>
            <div className={styles.labelRow}>
              <label htmlFor="cc-description">
                Nội dung khiếu nại <span className={styles.required}>*</span>
              </label>
              <span
                className={`${styles.charCount} ${
                  inlineDescError ? styles.charCountInvalid : ""
                }`}
              >
                {trimmedDescLength.toLocaleString("vi-VN")}/2.000
              </span>
            </div>
            <TextField
              id="cc-description"
              required
              multiline
              minRows={4}
              placeholder="Mô tả rõ sự việc, thời điểm ghi nhận và đề xuất mong muốn từ Ban Giám hiệu..."
              value={description}
              disabled={saving}
              error={Boolean(inlineDescError)}
              onBlur={() => setTouched(prev => ({ ...prev, description: true }))}
              onChange={event => {
                setDescription(event.target.value)
                setFieldErrors(prev => ({ ...prev, description: "" }))
              }}
              slotProps={{ htmlInput: { maxLength: 2000 } }}
              helperText={inlineDescError || "Tối thiểu 10 ký tự."}
            />
          </div>

          {/* 4. Gắn bữa ăn cụ thể — Progressive Disclosure (Optional) */}
          <div
            ref={optionalCardRef}
            className={`${styles.optionalCard} ${
              attachMeal ? styles.optionalCardActive : ""
            }`}
          >
            <button
              type="button"
              className={styles.optionalHeader}
              onClick={handleToggleAttachMeal}
              aria-expanded={attachMeal}
              disabled={saving}
            >
              <div className={styles.optionalLead}>
                <span className={styles.optionalIcon} aria-hidden="true">
                  <Utensils size={16} />
                </span>
                <div>
                  <div className={styles.optionalTitleRow}>
                    <span className={styles.optionalTitle}>
                      Gắn bữa ăn cụ thể hôm nay
                    </span>
                    <span className={styles.optionalPill}>Không bắt buộc</span>
                  </div>
                  <p className={styles.optionalSub}>
                    {attachMeal && selectedMealObj
                      ? `Đã chọn: ${selectedClass?.className ? `Lớp ${selectedClass.className} · ` : ""}${selectedMealObj.label}`
                      : "Bật lên nếu muốn đính kèm lớp và bữa ăn để Ban Giám hiệu đối chiếu nhanh."}
                  </p>
                </div>
              </div>
              <span className={styles.optionalSwitch} aria-hidden="true">
                <span
                  className={`${styles.toggleTrack} ${
                    attachMeal ? styles.toggleTrackOn : ""
                  }`}
                >
                  <span className={styles.toggleThumb} />
                </span>
              </span>
            </button>

            {attachMeal ? (
              <div className={styles.optionalBody}>
                {!options && !optionsError ? (
                  <div className={styles.mealLoadingRow} role="status">
                    <CircularProgress size={18} />
                    <span>Đang tải danh sách lớp và bữa ăn hôm nay...</span>
                  </div>
                ) : null}

                {optionsError ? (
                  <Alert
                    severity="warning"
                    action={
                      <Button color="inherit" size="small" onClick={reloadOptions}>
                        Thử lại
                      </Button>
                    }
                  >
                    {optionsError} Bạn vẫn có thể gửi khiếu nại mà không cần gắn bữa ăn.
                  </Alert>
                ) : null}

                {options ? (
                  <>
                    <div className={styles.dateChipRow}>
                      <span className={styles.dateChip}>
                        <CalendarDays size={14} aria-hidden="true" />
                        <span>Ngày ăn: {formatMealDate(options.mealDate)}</span>
                      </span>
                      {autoPickClass && selectedClass ? (
                        <span className={styles.dateChip}>
                          <span>Lớp {selectedClass.className}</span>
                        </span>
                      ) : null}
                    </div>

                    {!autoPickClass ? (
                      <div className={styles.field}>
                        <div className={styles.labelRow}>
                          <label id="cc-class-label" htmlFor="cc-class">
                            Chọn lớp
                          </label>
                        </div>
                        <TextField
                          id="cc-class"
                          select
                          size="small"
                          slotProps={{
                            select: {
                              labelId: "cc-class-label",
                              displayEmpty: true,
                            },
                          }}
                          value={selectedClass?.classId ?? ""}
                          disabled={saving || !options.classes?.length}
                          helperText={
                            options.classes?.length
                              ? undefined
                              : "Chưa có lớp để chọn hôm nay."
                          }
                          onChange={event => {
                            setClassId(event.target.value)
                            setMealId("")
                          }}
                        >
                          <MenuItem value="">— Chọn lớp —</MenuItem>
                          {(options.classes || []).map(item => (
                            <MenuItem key={item.classId} value={item.classId}>
                              Lớp {item.className}
                            </MenuItem>
                          ))}
                        </TextField>
                      </div>
                    ) : null}

                    {selectedClass ? (
                      <div className={styles.field}>
                        <div className={styles.labelRow}>
                          <span id="cc-meal-legend" className={styles.fieldLegend}>
                            Chọn bữa ăn
                          </span>
                          {mealId ? (
                            <Button
                              type="button"
                              size="small"
                              variant="text"
                              onClick={() => setMealId("")}
                              disabled={saving}
                              sx={{ minHeight: 0, py: 0, textTransform: "none", fontSize: 12 }}
                            >
                              Bỏ chọn bữa
                            </Button>
                          ) : null}
                        </div>

                        {classMeals.length > 0 ? (
                          <div
                            className={styles.mealGrid}
                            role="radiogroup"
                            aria-labelledby="cc-meal-legend"
                          >
                            {classMeals.map(meal => {
                              const isSelected =
                                Boolean(meal.dailyMealPortionId) &&
                                mealId === meal.dailyMealPortionId
                              return (
                                <button
                                  key={meal.mealType}
                                  type="button"
                                  role="radio"
                                  aria-checked={isSelected}
                                  disabled={saving || !meal.canComplain}
                                  className={`${styles.mealCard} ${
                                    isSelected ? styles.mealCardActive : ""
                                  }`}
                                  onClick={() =>
                                    setMealId(prev =>
                                      prev === meal.dailyMealPortionId
                                        ? ""
                                        : meal.dailyMealPortionId,
                                    )
                                  }
                                >
                                  <span className={styles.mealCardMain}>
                                    <span className={styles.mealCardLabel}>
                                      {meal.label}
                                    </span>
                                    {!meal.canComplain ? (
                                      <span className={styles.mealCardHint}>
                                        {meal.dailyMealPortionId
                                          ? "Chưa xác nhận giao"
                                          : "Chưa có bữa"}
                                      </span>
                                    ) : null}
                                  </span>
                                  {isSelected ? (
                                    <span
                                      className={styles.typeCardCheck}
                                      aria-hidden="true"
                                    >
                                      <Check size={12} strokeWidth={3} />
                                    </span>
                                  ) : null}
                                </button>
                              )
                            })}
                          </div>
                        ) : (
                          <p className={styles.mealEmptyNote}>
                            Lớp này chưa có bữa ăn nào trong ngày hôm nay. Bạn vẫn có thể gửi khiếu nại bình thường.
                          </p>
                        )}
                      </div>
                    ) : null}
                  </>
                ) : null}
              </div>
            ) : null}
          </div>

          {/* 5. Tệp minh chứng */}
          <EvidenceFilePicker
            value={files}
            onChange={next => {
              setFiles(next)
              setFieldErrors(prev => ({ ...prev, files: "" }))
            }}
            disabled={saving}
            error={fieldErrors.files}
          />
        </div>

        <footer className={styles.footer}>
          <span className={styles.footerContext}>
            <Utensils size={14} aria-hidden="true" />
            <span>
              {selectedMealObj
                ? `Gắn bữa: ${selectedClass?.className ? `Lớp ${selectedClass.className} · ` : ""}${selectedMealObj.label}`
                : "Gửi không gắn bữa ăn cụ thể"}
            </span>
          </span>
          <div className={styles.footerActions}>
            <Button
              type="button"
              variant="outlined"
              color="inherit"
              onClick={onClose}
              disabled={saving}
              sx={{ borderColor: "#cfdcd5", color: "#334155" }}
            >
              Hủy
            </Button>
            <Button
              variant="contained"
              type="submit"
              disabled={!canSubmit}
              startIcon={
                saving ? (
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
              {saving ? "Đang gửi…" : "Gửi khiếu nại"}
            </Button>
          </div>
        </footer>
      </form>
    </Dialog>
  )
}
