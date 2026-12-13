import InlineError from "src/components/InlineError"
import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
} from "@mui/material"
import { isPastMenuDay } from "src/utils/menuDays"
import {
  applicableMeals,
  daysUsingMeal,
  missingMealCodes,
  removeMealFromDays,
} from "src/utils/menuMeals"
import { isDraftMenuDeletable, MENU_PENDING_LOCK_MESSAGE } from "../menuEditable"
import React, { useEffect, useState, useMemo, useCallback, useRef } from "react"
import { useNavigate, useLocation } from "react-router-dom"
import {
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  CalendarDays,
  CheckCircle2,
  AlertTriangle,
  Info,
  Copy,
  Loader2,
  RotateCcw,
} from "lucide-react"
import styles from "./CreateMenu.module.scss"
import ROUTER from "src/router/ROUTER"
import http from "src/services/01_axios"
import MenuService from "src/services/MenuService"
import useSchoolMeals from "src/hooks/useSchoolMeals"
import { orderMealCodes } from "src/utils/schoolMeals"
import { loadGradeAuthoringWeek } from "src/services/MenuService/gradeAuthoring"
import {
  formatMenuDateVN,
  parseMenuAuthoringTarget,
  resolveInitialAuthoringGrades,
} from "src/services/MenuService/authoringTarget"
import useMenuRevisionReview from "src/services/MenuService/useMenuRevisionReview"
import {
  parseDateVNToISO,
  formatDateVN,
  getSchoolWeekScheduleFromDate,
  menuWeekMeals,
  menuDayWrite,
} from "src/services/MenuService/adapter"

import CreateMenuHeader from "../component/CreateMenuHeader"
import CreateMenuBottomBar from "../component/CreateMenuBottomBar"
import { isWholeWeekApproved, weekApprovalNotice } from "../menuWeekNotice"
import ConfirmSubmitModal from "../component/ConfirmSubmitModal"
import ConfirmDeleteDraftModal from "../component/ConfirmDeleteDraftModal"

import CreateMenuWeeklyGrid from "./CreateMenuWeeklyGrid"
import CreateMenuDayModal from "./CreateMenuDayModal"
import MenuAllergyReport from "../component/MenuAllergyReport"
import MenuRevisionNotice from "../component/MenuRevisionNotice"
import OptionalMealPicker, { MENU_MIN_MEAL_MESSAGE } from "../component/OptionalMealPicker"

export default function CreateMenu() {
  const [allergyReport, setAllergyReport] = useState(null)
  const navigate = useNavigate()
  const location = useLocation()
  const authoringTarget = useMemo(
    () => parseMenuAuthoringTarget(location),
    [location.search, location.state],
  )
  const {
    initialDate,
    initialMealType,
    initialMode,
    initialMenuId,
    initialGradeIds,
    returnTo,
  } = authoringTarget

  // Hàm lấy ngày mặc định theo định dạng DD/MM/YYYY (bỏ qua T7, CN)
  const getInitialDateFormatted = useCallback((targetDateISO) => {
    if (targetDateISO) {
      const formatted = formatMenuDateVN(targetDateISO)
      if (formatted) return formatted
    }
    const now = new Date()
    now.setHours(0, 0, 0, 0)
    const currentDay = now.getDay()
    const daysSinceMonday = (currentDay + 6) % 7
    const weekendOffset = currentDay === 0 || currentDay === 6 ? 7 : 0
    now.setDate(now.getDate() - daysSinceMonday + weekendOffset)
    const d = String(now.getDate()).padStart(2, "0")
    const m = String(now.getMonth() + 1).padStart(2, "0")
    const y = now.getFullYear()
    return `${d}/${m}/${y}`
  }, [])

  // 1. Quản lý ngày xem xét & thông tin tuần
  const [currentDateVN, setCurrentDateVN] = useState(() =>
    getInitialDateFormatted(initialDate),
  )
  const weekInfo = useMemo(() => {
    return getSchoolWeekScheduleFromDate(currentDateVN)
  }, [currentDateVN])
  const [academicWeek, setAcademicWeek] = useState(null)
  const schoolDays = useMemo(() => (weekInfo?.schoolDays || []).map(day => {
    const stored = academicWeek?.days?.find(d => d.date === day.dateISO)
    return {...day, isHoliday: stored?.isHoliday || false, holidayReason: stored?.holidayReason || null}
  }), [weekInfo, academicWeek])

  // 2. Thông tin thực đơn tuần
  // BE (week-schedule): quá hạn chót Chủ nhật và BGH chưa yêu cầu sửa thì khóa cả tuần.
  const deadlineLocked = academicWeek?.editLocked === true
  // Tuần đang chờ BGH duyệt: chỉ xem, sửa sau khi BGH trả về.
  const weekPending = academicWeek?.weeklyMenuStatus === "PENDING_APPROVAL"
  const weekReadOnly = deadlineLocked || weekPending || academicWeek?.weeklyMenuStatus === "APPROVED"
  // Tuần đã được BGH duyệt: không báo "quá hạn" mà báo thực đơn đã tạo thành công
  // Đã chọn khối: theo thực đơn của khối đó. Chưa chọn khối: tuần có thực đơn và mọi thực đơn của tuần đều đã duyệt.
  const [GRADE_OPTIONS, setGradeOptions] = useState([])
  const weekMenus = Array.isArray(academicWeek?.availableMenus) ? academicWeek.availableMenus : []
  // Xem cả tuần: chỉ coi là đã duyệt khi mọi khối của trường đều có thực đơn được duyệt (khối chưa có thực đơn thì không).
  const weekApproved = academicWeek?.weeklyMenuId
    ? academicWeek.weeklyMenuStatus === "APPROVED"
    : isWholeWeekApproved(GRADE_OPTIONS, weekMenus)
  const deadlineLockReason = deadlineLocked && !weekApproved
    ? academicWeek?.editLockReason || "Đã quá hạn lập và gửi duyệt thực đơn tuần này."
    : ""
  const menuTitle = academicWeek?.weeklyMenuTitle || (academicWeek?.weekNumber != null ? `Thực đơn dinh dưỡng tuần ${academicWeek.weekNumber}` : "")

  // Các khối do Ban Giám hiệu cấu hình cho trường.
  const [gradeError, setGradeError] = useState("")
  const [selectedGrades, setSelectedGrades] = useState([])
  const userClearedGradesRef = useRef(false)
  const userManualGradesRef = useRef(false)
  const autoAppliedTargetRef = useRef("")
  const lastLocationKeyRef = useRef(location.key)
  const { meals: schoolMeals } = useSchoolMeals()
  const activeSchoolMealIds = useMemo(
    () => schoolMeals.filter((m) => m && m.isActive !== false && m.id).map((m) => m.id),
    [schoolMeals],
  )

  useEffect(() => {
    if (lastLocationKeyRef.current === location.key) return
    lastLocationKeyRef.current = location.key
    userClearedGradesRef.current = false
    userManualGradesRef.current = false
    autoAppliedTargetRef.current = ""
    setSelectedGrades([])
    setOptionalMealIds(activeSchoolMealIds)
    setCurrentDateVN(getInitialDateFormatted(initialDate))
  }, [location.key, initialDate, getInitialDateFormatted, activeSchoolMealIds])

  useEffect(() => {
    let active = true
    MenuService.getContext({ forceRefresh: true }).then((context) => {
      if (!active) return
      if (!Array.isArray(context.grades)) throw new Error("Không tải được danh sách khối của trường.")
      setGradeOptions(context.grades.map((grade) => ({ id: grade.id, label: grade.name })))
    }).catch((error) => { if (active) setGradeError(error.message) })
    return () => { active = false }
  }, [])
  const [isGradeDropdownOpen, setIsGradeDropdownOpen] = useState(false)
  const gradeDropdownRef = useRef(null)
  const [optionalMealIds, setOptionalMealIds] = useState([])
  const [pendingRemoveMeal, setPendingRemoveMeal] = useState(null)
  const menuMeals = useMemo(
    () => applicableMeals(schoolMeals, optionalMealIds),
    [schoolMeals, optionalMealIds],
  )
  const menuMealCodes = useMemo(
    () => menuMeals.map((m) => m.code),
    [menuMeals],
  )

  useEffect(() => {
    if (!activeSchoolMealIds.length) return
    const validSet = new Set(activeSchoolMealIds)
    setOptionalMealIds((prev) => {
      const next = prev.filter((id) => validSet.has(id))
      if (next.length > 0) return next.length === prev.length ? prev : next
      return activeSchoolMealIds
    })
  }, [activeSchoolMealIds])

  // Tính toán nhãn hiển thị cho Đối tượng áp dụng
  const targetScopeText = useMemo(() => {
    if (selectedGrades.length === 0) return ""
    return GRADE_OPTIONS.filter((g) => selectedGrades.includes(g.id))
      .map((g) => g.label)
      .join(", ")
  }, [selectedGrades, GRADE_OPTIONS])

  const [targetScope, setTargetScope] = useState(targetScopeText)

  // Luôn đồng bộ targetScope theo các khối đã chọn
  useEffect(() => {
    setTargetScope(targetScopeText)
  }, [targetScopeText])

  // Click outside để tự động đóng dropdown khối lớp
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (
        gradeDropdownRef.current &&
        !gradeDropdownRef.current.contains(event.target)
      ) {
        setIsGradeDropdownOpen(false)
      }
    }
    document.addEventListener("mousedown", handleClickOutside)
    return () => {
      document.removeEventListener("mousedown", handleClickOutside)
    }
  }, [])

  const handleToggleGrade = (gradeId) => {
    if (saving || loadingSchedule) return
    if (hasUnsavedChanges && !window.confirm("Đổi khối sẽ tải thực đơn tương ứng và bỏ các thay đổi chưa lưu. Tiếp tục?")) return
    userManualGradesRef.current = true
    setSelectedGrades((prev) => {
      const next = prev.includes(gradeId)
        ? prev.filter((id) => id !== gradeId)
        : [...prev, gradeId]
      userClearedGradesRef.current = next.length === 0
      return next
    })
  }

  const handleToggleAllGrades = () => {
    if (saving || loadingSchedule) return
    if (hasUnsavedChanges && !window.confirm("Đổi khối sẽ tải thực đơn tương ứng và bỏ các thay đổi chưa lưu. Tiếp tục?")) return
    userManualGradesRef.current = true
    if (selectedGrades.length === GRADE_OPTIONS.length) {
      userClearedGradesRef.current = true
      setSelectedGrades([])
    } else {
      userClearedGradesRef.current = false
      setSelectedGrades(GRADE_OPTIONS.map((g) => g.id))
    }
  }

  // 3. Dữ liệu thực đơn của cả tuần (5 ngày x 2 ca + gia vị của ngày)
  const [weeklyMeals, setWeeklyMeals] = useState({})
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false)
  const preCopyDirty = useRef(false)
  const [loadingSchedule, setLoadingSchedule] = useState(false)
  const [scheduleError, setScheduleError] = useState("")
  const [saving, setSaving] = useState(false)
  // Đã gửi BGH duyệt thành công, đang chờ chuyển trang: nút giữ trạng thái "Đã gửi".
  const [submittedToBgh, setSubmittedToBgh] = useState(false)
  // Đang gửi BGH duyệt (khác với lưu nháp): nút gửi hiện "Đang gửi…".
  const [sendingToBgh, setSendingToBgh] = useState(false)
  const saveLock = useRef(false)

  // 4. Modal Chi tiết Ngày (50/50: Nửa trái Preview ngày, Nửa phải Chọn món & Nhập gia vị)
  const [dayModalState, setDayModalState] = useState({
    isOpen: false,
    dayData: null,
    mealType: initialMealType || "",
    tab: "DISHES",
  })

  // 5. Modal Xác nhận gửi duyệt, Modal Xóa nháp, Modal Sao chép tuần trước & Toast
  const [isConfirmModalOpen, setIsConfirmModalOpen] = useState(false)
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false)
  const [deletingDraft, setDeletingDraft] = useState(false)
  const [deleteError, setDeleteError] = useState("")
  const [isCopying, setIsCopying] = useState(false)
  const [showCopyConfirmModal, setShowCopyConfirmModal] = useState(false)
  const [preCopyMealsSnapshot, setPreCopyMealsSnapshot] = useState(null)
  const [preCopyOptionalMealIds, setPreCopyOptionalMealIds] = useState(null)
  const [hasCopiedPreviousWeek, setHasCopiedPreviousWeek] = useState(false)
  const [toast, setToast] = useState(null)

  const showToast = (message, type = "success") => {
    setToast({ message, type })
    setTimeout(() => {
      setToast(null)
    }, 3500)
  }

  // Nạp lịch tuần từ backend API
  useEffect(() => {
    let active = true
    const weekStart = schoolDays[0]?.dateISO
    if (!weekStart) { setWeeklyMeals({}); setAcademicWeek(null); setLoadingSchedule(false); setScheduleError(""); return }

    setLoadingSchedule(true)
    setScheduleError("")
    setWeeklyMeals({})
    setOptionalMealIds([])
    setHasUnsavedChanges(false)
    setDayModalState(prev => ({ ...prev, isOpen: false }))
    setAcademicWeek(null)
    setHasCopiedPreviousWeek(false)
    setPreCopyMealsSnapshot(null)
    setPreCopyOptionalMealIds(null)
    const scheduleRequest = selectedGrades.length
      ? loadGradeAuthoringWeek(weekStart, selectedGrades)
      : MenuService.getWeekSchedule(weekStart)
    scheduleRequest
      .then((res) => {
        if (!active) return
        setAcademicWeek(selectedGrades.length ? res.data : { ...res.data, weeklyMenuId: null, weeklyMenuStatus: null, weeklyMenuTitle: null })
        const incomingOptionalIds = Array.isArray(res?.data?.optionalMealIds)
          ? res.data.optionalMealIds
          : []
        const validSet = new Set(activeSchoolMealIds)
        const filteredIncoming = activeSchoolMealIds.length
          ? incomingOptionalIds.filter((id) => validSet.has(id))
          : incomingOptionalIds
        const resolvedOptionalIds = filteredIncoming.length
          ? filteredIncoming
          : activeSchoolMealIds
        setOptionalMealIds(resolvedOptionalIds)
        if (!selectedGrades.length) return
        const resolvedMenuCodes = applicableMeals(schoolMeals, resolvedOptionalIds).map((m) => m.code)
        const days = res?.data?.days || []
        const mapped = {}
        days.forEach((day) => {
          if (day.date) {
            const dayCodes = orderMealCodes(
              [...resolvedMenuCodes, ...(day.mealOrder || []), ...Object.keys(day.meals || {})],
              schoolMeals,
            )
            const mealDishMap = Object.fromEntries(
              dayCodes.map((code) => [code, day.meals?.[code]?.dishes || []]),
            )
            mapped[day.date] = {
              ...day,
              ...mealDishMap,
              seasonings: Array.isArray(day.seasonings) ? day.seasonings : [],
              seasoningsByMeal:
                day.seasoningsByMeal ||
                Object.fromEntries(dayCodes.map((code) => [code, []])),
              portionGroupsByMeal: day.portionGroupsByMeal || {},
              substituteDish: day.substituteDish || null,
              substitutesByMeal:
                day.substitutesByMeal ||
                Object.fromEntries(dayCodes.map((code) => [code, {}])),
            }
          }
        })

        schoolDays.forEach((sd) => {
          if (!mapped[sd.dateISO]) {
            mapped[sd.dateISO] = {
              ...Object.fromEntries(resolvedMenuCodes.map((code) => [code, []])),
              seasonings: [],
            }
          }
        })

        setWeeklyMeals(mapped)
      })
      .catch((err) => {
        if (active) setScheduleError(err.message)
        console.warn("Lỗi tải lịch thực đơn tuần:", err)
      })
      .finally(() => {
        if (active) setLoadingSchedule(false)
      })

    return () => {
      active = false
    }
  }, [schoolDays[0]?.dateISO, [...selectedGrades].sort().join(",")])

  // Tự động chọn khối áp dụng & nạp thực đơn theo tuần/trạng thái khi mở từ cảnh báo hoặc link
  useEffect(() => {
    const weekStart = schoolDays[0]?.dateISO
    if (!weekStart || !GRADE_OPTIONS.length || userClearedGradesRef.current || selectedGrades.length > 0) return
    const targetKey = `${weekStart}|${location.key}|${initialMode}|${initialMenuId}|${initialGradeIds.join(",")}`
    if (autoAppliedTargetRef.current === targetKey) return

    if (initialGradeIds.length > 0) {
      const resolved = resolveInitialAuthoringGrades({
        availableMenus: academicWeek?.availableMenus || [],
        gradeOptions: GRADE_OPTIONS,
        requestedMenuId: initialMenuId,
        requestedGradeIds: initialGradeIds,
        requestedMode: initialMode,
      })
      autoAppliedTargetRef.current = targetKey
      if (resolved.gradeIds.length > 0) setSelectedGrades(resolved.gradeIds)
      return
    }

    if (academicWeek?.weekStartDate !== weekStart || !Array.isArray(academicWeek?.availableMenus)) return
    const resolved = resolveInitialAuthoringGrades({
      availableMenus: academicWeek.availableMenus,
      gradeOptions: GRADE_OPTIONS,
      requestedMenuId: initialMenuId,
      requestedGradeIds: [],
      requestedMode: initialMode,
    })
    autoAppliedTargetRef.current = targetKey
    if (resolved.gradeIds.length > 0) setSelectedGrades(resolved.gradeIds)
  }, [
    schoolDays,
    GRADE_OPTIONS,
    selectedGrades.length,
    academicWeek?.weekStartDate,
    academicWeek?.availableMenus,
    location.key,
    initialMode,
    initialMenuId,
    initialGradeIds,
  ])

  const revisionRequested =
    academicWeek?.weeklyMenuStatus === "REVISION_REQUIRED" ||
    academicWeek?.weeklyMenuStatus === "REVISION_REQUESTED"
  const {
    review: revisionReview,
    loading: revisionLoading,
    error: revisionError,
    retry: retryRevisionReview,
  } = useMenuRevisionReview(academicWeek?.weeklyMenuId, revisionRequested)

  // Điều hướng tuần (Tuần trước / Tuần sau)
  const handleShiftWeek = useCallback((offset) => {
    if (!currentDateVN || saving || loadingSchedule) return
    if (hasUnsavedChanges && !window.confirm("Th\u1ef1c \u0111\u01a1n c\u00f3 thay \u0111\u1ed5i ch\u01b0a l\u01b0u. Chuy\u1ec3n tu\u1ea7n s\u1ebd b\u1ecf c\u00e1c thay \u0111\u1ed5i n\u00e0y. Ti\u1ebfp t\u1ee5c?")) return
    const currentISO = parseDateVNToISO(currentDateVN)
    if (!currentISO) return
    const curDate = new Date(currentISO)
    curDate.setDate(curDate.getDate() + offset * 7)
    const newDateVN = formatDateVN(curDate.toISOString().slice(0, 10))
    if (!userManualGradesRef.current) {
      userClearedGradesRef.current = false
      autoAppliedTargetRef.current = ""
      setSelectedGrades([])
    }
    setCurrentDateVN(newDateVN)
    setAcademicWeek(null)
    setOptionalMealIds([])
    setHasCopiedPreviousWeek(false)
    setPreCopyMealsSnapshot(null)
    setPreCopyOptionalMealIds(null)
  }, [currentDateVN, saving, loadingSchedule, hasUnsavedChanges])

  const isEditableDay = useCallback(
    (dateISO, day) => {
      const sd = schoolDays.find((d) => d.dateISO === dateISO)
      if (sd?.isHoliday) return false
      if (isPastMenuDay(dateISO)) return false
      if (
        day?.canEdit === false ||
        day?.approvalStatus === "APPROVED" ||
        day?.weeklyStatus === "APPROVED"
      ) {
        return false
      }
      return true
    },
    [schoolDays],
  )

  const handleToggleOptionalMeal = useCallback(
    (meal) => {
      if (loadingSchedule || saving || Boolean(scheduleError) || weekReadOnly) return
      if (!meal?.id) return
      const isSelected = optionalMealIds.includes(meal.id)
      if (!isSelected) {
        setOptionalMealIds((prev) => (prev.includes(meal.id) ? prev : [...prev, meal.id]))
        setHasUnsavedChanges(true)
        return
      }
      if (menuMeals.length <= 1) {
        showToast(`${MENU_MIN_MEAL_MESSAGE}.`, "warning")
        return
      }

      const usingDates = daysUsingMeal(weeklyMeals, meal.code)
      if (usingDates.length === 0) {
        const { weeklyMeals: cleaned } = removeMealFromDays(
          weeklyMeals,
          meal.code,
          isEditableDay,
        )
        setWeeklyMeals(cleaned)
        setOptionalMealIds((prev) => prev.filter((id) => id !== meal.id))
        setHasUnsavedChanges(true)
        return
      }

      const hasBlockedDay = usingDates.some(
        (dateISO) => !isEditableDay(dateISO, weeklyMeals[dateISO]),
      )
      if (hasBlockedDay) {
        showToast(
          `Không bỏ được bữa ${meal.name || meal.code}: ngày đã qua còn món ở bữa này.`,
          "warning",
        )
        return
      }

      setPendingRemoveMeal({ meal, count: usingDates.length })
    },
    [
      loadingSchedule,
      saving,
      scheduleError,
      weekReadOnly,
      optionalMealIds,
      menuMeals.length,
      weeklyMeals,
      isEditableDay,
    ],
  )

  const handleConfirmRemoveOptionalMeal = useCallback(() => {
    if (!pendingRemoveMeal?.meal) return
    const { meal } = pendingRemoveMeal
    const { weeklyMeals: nextMeals, blockedDates } = removeMealFromDays(
      weeklyMeals,
      meal.code,
      isEditableDay,
    )
    if (blockedDates.length > 0) {
      showToast(
        `Không bỏ được bữa ${meal.name || meal.code}: ngày đã qua còn món ở bữa này.`,
        "warning",
      )
      setPendingRemoveMeal(null)
      return
    }
    setWeeklyMeals(nextMeals)
    setOptionalMealIds((prev) => prev.filter((id) => id !== meal.id))
    setHasUnsavedChanges(true)
    setPendingRemoveMeal(null)
  }, [pendingRemoveMeal, weeklyMeals, isEditableDay])

  // Mở Popup Modal Chi tiết ngày (50/50)
  const handleOpenDayModal = useCallback((dayData, mealType = menuMealCodes[0] || "", tab = "DISHES") => {
    if (!selectedGrades.length) { showToast("Chọn khối áp dụng trước khi chọn món.", "warning"); return }
    const stored = weeklyMeals[dayData.dateISO]
    if (loadingSchedule || scheduleError || saving || dayData.isHoliday || isPastMenuDay(dayData.dateISO) || weekReadOnly || stored?.canEdit === false || stored?.approvalStatus === "APPROVED") return
    setDayModalState({
      isOpen: true,
      dayData,
      mealType,
      tab,
    })
  }, [weeklyMeals, loadingSchedule, scheduleError, academicWeek, saving, selectedGrades, menuMealCodes])

  const handleCloseDayModal = useCallback(() => {
    setDayModalState((prev) => ({ ...prev, isOpen: false }))
  }, [])

  // Cập nhật dữ liệu từ DayModal vào weeklyMeals
  const handleSaveDayFromModal = useCallback(
    async (updatedDay) => {
      const { dateISO } = updatedDay
      const stored = weeklyMeals[dateISO]
      if (weekPending) throw new Error(MENU_PENDING_LOCK_MESSAGE)
      if (stored?.canEdit === false || stored?.approvalStatus === "APPROVED" || academicWeek?.weeklyMenuStatus === "APPROVED") throw new Error("Thực đơn đã duyệt chỉ được xem.")
      setHasUnsavedChanges(true)
      setWeeklyMeals((prev) => ({
        ...prev,
        [dateISO]: {
          ...prev[dateISO],
          ...updatedDay,
        },
      }))
      showToast("Đã cập nhật. Nhớ bấm Lưu hoặc Gửi duyệt.", "success")
    },
    [weeklyMeals, academicWeek, weekPending]
  )

  // Thống kê tổng số món của cả tuần
  const totalWeeklyDishesCount = useMemo(() => {
    let count = 0
    Object.values(weeklyMeals).forEach((day) => {
      for (const code of menuMealCodes) {
        if (Array.isArray(day?.[code])) count += day[code].length
      }
    })
    return count
  }, [weeklyMeals, menuMealCodes])


  // Ngày học chưa đủ các bữa -> chưa được gửi duyệt
  const missingDayLabels = useMemo(() => schoolDays
    .filter((sd) => {
      if (sd.isHoliday) return false
      const dayData = weeklyMeals[sd.dateISO] || {}
      if (!menuMeals.length) return true
      return missingMealCodes(dayData, menuMeals).length > 0
    })
    .map((sd) => sd.dayLabel), [schoolDays, weeklyMeals, menuMeals])
  const missingDaysMessage = missingDayLabels.length
    ? `Chưa đủ thực đơn. Còn thiếu: ${missingDayLabels.join(", ")}.`
    : ""

  // 6. Xử lý Sao chép từ thực đơn tuần trước
  const handleTriggerCopyPreviousWeek = async () => {
    if (!selectedGrades.length) { showToast("Chọn khối áp dụng trước khi sao chép.", "warning"); return }
    const currentMondayISO = schoolDays[0]?.dateISO
    if (!currentMondayISO) {
      showToast("Chưa xác định được tuần học hiện tại", "warning")
      return
    }

    // Nếu tuần này đã có món ăn, hỏi xác nhận để tránh mất dữ liệu dở dang
    if (totalWeeklyDishesCount > 0) {
      setShowCopyConfirmModal(true)
      return
    }

    // Nếu tuần hiện tại đang trống, thực hiện sao chép ngay
    await executeCopyPreviousWeek()
  }

  const executeCopyPreviousWeek = async () => {
    setIsCopying(true)
    setShowCopyConfirmModal(false)

    try {
      const currentMondayISO = schoolDays[0]?.dateISO
      if (!currentMondayISO) throw new Error("Chưa có ngày bắt đầu tuần")

      // Lưu snapshot của thực đơn hiện tại trước khi thực hiện sao chép
      const currentSnapshot = JSON.parse(JSON.stringify(weeklyMeals))
      const currentOptionalSnapshot = [...optionalMealIds]

      // Tính ngày Thứ Hai tuần trước (-7 ngày)
      const prevDate = new Date(`${currentMondayISO}T00:00:00Z`)
      prevDate.setUTCDate(prevDate.getUTCDate() - 7)
      const prevMondayISO = prevDate.toISOString().slice(0, 10)

      let sourceDays = []
      let sourceOptionalIds = []
      let sourceLabel = "tuần trước"

      // Bước 1: Thử lấy lịch thực đơn tuần trước qua MenuService.getWeekSchedule
      try {
        const prevScheduleRes = await loadGradeAuthoringWeek(prevMondayISO, selectedGrades)
        const days = prevScheduleRes?.data?.days || []
        const hasAnyDishes = days.some((d) =>
          Object.values(d.meals || {}).some((meal) => (meal?.dishes?.length || 0) > 0),
        )
        if (hasAnyDishes) {
          sourceDays = days
          sourceOptionalIds = Array.isArray(prevScheduleRes?.data?.optionalMealIds)
            ? prevScheduleRes.data.optionalMealIds
            : []
          sourceLabel = prevScheduleRes?.data?.weekLabel || "tuần trước"
        }
      } catch (err) {
        console.warn("Không tải được schedule tuần trước:", err)
      }

      // Bước 2: Nếu tuần trước rỗng, tìm thực đơn đã có gần nhất
      if (!sourceDays.length && !selectedGrades.length) {
        try {
          const menusRes = await MenuService.getMenus({ limit: 10 })
          const menuList = Array.isArray(menusRes?.data)
            ? menusRes.data
            : Array.isArray(menusRes)
            ? menusRes
            : []
          const prevMenu =
            menuList.find(
              (m) => m.weekStartDate && m.weekStartDate < currentMondayISO
            ) || menuList.find((m) => m.weekStartDate !== currentMondayISO)

          if (prevMenu?.id) {
            const detailRes = await http.get(`/v1/menus/${prevMenu.id}`, {
              notifyOnError: false,
            })
            if (detailRes?.data) {
              sourceDays = menuWeekMeals(detailRes.data, schoolMeals)
              sourceOptionalIds = Array.isArray(detailRes.data.optionalMealIds)
                ? detailRes.data.optionalMealIds
                : []
              sourceLabel = prevMenu.title || `thực đơn ${prevMenu.weekStartDate}`
            }
          }
        } catch (err) {
          console.warn("Không tìm thấy thực đơn gần nhất:", err)
        }
      }

      // Nếu không tìm thấy thực đơn nào trước đó trên hệ thống
      if (!sourceDays.length) {
        showToast(
          "Tuần trước chưa có thực đơn.",
          "warning"
        )
        return
      }

      const validSet = new Set(activeSchoolMealIds)
      const filteredSourceIds = sourceOptionalIds.filter((id) => validSet.has(id))
      const nextOptionalMealIds = filteredSourceIds.length
        ? filteredSourceIds
        : activeSchoolMealIds
      const nextApplicableCodes = applicableMeals(schoolMeals, nextOptionalMealIds).map(
        (m) => m.code,
      )

      // Bước 3: Ánh xạ thực đơn theo các thứ trong tuần (Thứ Hai -> Thứ Sáu)
      const newWeeklyMeals = { ...weeklyMeals }
      let copiedCount = 0

      schoolDays.forEach((sd, index) => {
        if (sd.isHoliday || isPastMenuDay(sd.dateISO) || weeklyMeals[sd.dateISO]?.canEdit === false || weeklyMeals[sd.dateISO]?.approvalStatus === "APPROVED") return

        const srcDay =
          sourceDays[index] ||
          sourceDays.find((d, dIdx) => dIdx === index) ||
          sourceDays.find((d) => d.targetDayOfWeek === (index + 2))
        if (!srcDay) return

        const srcMealCodes = orderMealCodes(nextApplicableCodes, schoolMeals)
        const mealDishMap = Object.fromEntries(
          srcMealCodes.map((code) => [code, (srcDay.meals?.[code]?.dishes || []).map((d) => ({ ...d }))]),
        )

        const seasonings = Array.isArray(srcDay.seasonings)
          ? srcDay.seasonings.map((s) => ({ ...s }))
          : []

        const seasoningsByMeal = Object.fromEntries(
          srcMealCodes.map((code) => [
            code,
            (srcDay.seasoningsByMeal?.[code] || []).map((s) => ({ ...s })),
          ]),
        )

        newWeeklyMeals[sd.dateISO] = {
          ...weeklyMeals[sd.dateISO],
          ...mealDishMap,
          mealOrder: srcMealCodes,
          seasonings,
          seasoningsByMeal,
          portionGroupsByMeal: Object.fromEntries(
            Object.entries(srcDay.portionGroupsByMeal || {})
              .filter(([mealType]) => srcMealCodes.includes(mealType))
              .map(([mealType, groups]) => [mealType, groups.map(({ id, ...group }) => group)]),
          ),
          persistedMeals: undefined,
          useDishRecipes: true,
          substitutesByMeal: Object.fromEntries(
            srcMealCodes.map((code) => [code, srcDay.substitutesByMeal?.[code] || {}]),
          ),
          substituteDish: srcDay.substituteDish || null,
        }

        copiedCount += srcMealCodes.reduce((sum, code) => sum + (mealDishMap[code]?.length || 0), 0)
      })

      preCopyDirty.current = hasUnsavedChanges
      setHasUnsavedChanges(true)
      setOptionalMealIds(nextOptionalMealIds)
      setWeeklyMeals(newWeeklyMeals)
      setPreCopyMealsSnapshot(currentSnapshot)
      setPreCopyOptionalMealIds(currentOptionalSnapshot)
      setHasCopiedPreviousWeek(true)
      showToast(
        `Đã sao chép ${copiedCount} món`,
        "success"
      )
    } catch (error) {
      console.error("Lỗi khi sao chép thực đơn tuần trước:", error)
      showToast(
        "Không sao chép được. Vui lòng thử lại.",
        "warning"
      )
    } finally {
      setIsCopying(false)
    }
  }

  // 7. Xử lý Bỏ sao chép (Undo khôi phục thực đơn trước khi sao chép)
  const handleUndoCopyPreviousWeek = () => {
    if (!preCopyMealsSnapshot) return
    setHasUnsavedChanges(preCopyDirty.current)
    setWeeklyMeals(preCopyMealsSnapshot)
    if (Array.isArray(preCopyOptionalMealIds)) {
      setOptionalMealIds(preCopyOptionalMealIds)
    }
    setHasCopiedPreviousWeek(false)
    setPreCopyMealsSnapshot(null)
    setPreCopyOptionalMealIds(null)
    showToast("Đã hoàn tác sao chép", "info")
  }

  // Chuẩn hóa payload theo đúng schema MenuWrite của Backend
  const buildWeeklyMenuPayload = () => ({
    gradeIds: selectedGrades,
    weekStartDate: schoolDays[0]?.dateISO,
    title: menuTitle.trim(),
    optionalMealIds,
    days: schoolDays.flatMap(sd => {
      const day = weeklyMeals[sd.dateISO]
      if (!day) return []
      const payload = menuDayWrite({ ...day, dateISO: sd.dateISO }, menuMealCodes)
      return payload.meals.length ? [payload] : []
    }),
  })

  const handleSaveDraft = async () => {
    if (!menuTitle.trim()) {
      showToast("Chưa có tuần học. Kiểm tra cấu hình năm học.", "warning")
      return
    }

    if (!targetScope.trim()) {
      showToast("Chọn đối tượng áp dụng.", "warning")
      return
    }

    const payload = buildWeeklyMenuPayload()
    if (!payload.days.length) {
      showToast("Thêm ít nhất một món.", "warning")
      return
    }

    if (saveLock.current || loadingSchedule || scheduleError) return
    saveLock.current = true
    setSaving(true)
    try {
      const response = await MenuService.saveGradeBatch(payload)
      setHasUnsavedChanges(false)
      MenuService.invalidateMenuCache()
      if (!Array.isArray(response?.data?.allergyChecks)) {
        showToast("Đã lưu nháp, chưa kiểm tra được dị ứng.", "warning")
        return
      }
      setAllergyReport(response.data)
      if (response.data.hasUnresolvedAllergies) {
        showToast("Đã lưu nháp. Bổ sung suất riêng trước khi gửi duyệt.", "warning")
        return
      }
      showToast("Đã lưu nháp thực đơn", "success")
      setTimeout(() => {
        navigate(ROUTER.SCHOOL_MENU_PLANNING)
      }, 1000)
    } catch (err) {
      showToast(
        err?.response?.data?.message || err?.message || "Không lưu được. Vui lòng thử lại.",
        "warning",
      )
    } finally {
      saveLock.current = false
      setSaving(false)
    }
  }

  const draftMenuIds = useMemo(() => {
    if (loadingSchedule || scheduleError || weekReadOnly) return []
    if (Array.isArray(academicWeek?.gradeMenus) && academicWeek.gradeMenus.length) {
      return [
        ...new Set(
          academicWeek.gradeMenus
            .filter((item) => item?.id && isDraftMenuDeletable({ status: item.status }))
            .map((item) => item.id),
        ),
      ]
    }
    if (
      academicWeek?.weeklyMenuId &&
      isDraftMenuDeletable({ status: academicWeek.weeklyMenuStatus })
    ) {
      return [academicWeek.weeklyMenuId]
    }
    return []
  }, [academicWeek, loadingSchedule, scheduleError, weekReadOnly])

  const handleConfirmDeleteDraft = async () => {
    if (!draftMenuIds.length || deletingDraft) return
    setDeletingDraft(true)
    setDeleteError("")
    try {
      await Promise.all(draftMenuIds.map((menuId) => MenuService.deleteMenu(menuId)))
      setHasUnsavedChanges(false)
      setIsDeleteModalOpen(false)
      navigate(returnTo || ROUTER.SCHOOL_MENU_PLANNING, {
        replace: true,
        state: { toastMessage: "Đã xóa bản nháp thực đơn" },
      })
    } catch (err) {
      setDeleteError(
        err?.response?.data?.message || err?.message || "Không thể xóa bản nháp thực đơn.",
      )
    } finally {
      setDeletingDraft(false)
    }
  }

  // Mở modal xác nhận gửi duyệt
  const handleOpenConfirmSubmit = () => {
    if (!menuTitle.trim()) {
      showToast("Chưa có tuần học. Kiểm tra cấu hình năm học.", "warning")
      return
    }
    if (!targetScope.trim()) {
      showToast("Chọn đối tượng áp dụng.", "warning")
      return
    }
    if (totalWeeklyDishesCount === 0) {
      showToast("Thêm ít nhất một món.", "warning")
      return
    }
    if (missingDaysMessage) {
      showToast(missingDaysMessage, "warning")
      return
    }
    setIsConfirmModalOpen(true)
  }

  // Xác nhận gửi Ban Giám Hiệu duyệt (gọi API thực tế)
  const handleConfirmSubmit = async () => {
    setIsConfirmModalOpen(false)
    const payload = buildWeeklyMenuPayload()
    if (!payload.days.length) {
      showToast("Thêm ít nhất một món.", "warning")
      return
    }

    if (saveLock.current || loadingSchedule || scheduleError) return
    saveLock.current = true
    setSaving(true)
    setSendingToBgh(true)
    let draftSaved = false
    try {
      const createRes = await MenuService.saveGradeBatch(payload, { submit: true })
      draftSaved = true
      setHasUnsavedChanges(false)
      MenuService.invalidateMenuCache()
      if (!Array.isArray(createRes?.data?.allergyChecks)) {
        showToast("Đã lưu nháp, chưa kiểm tra được dị ứng nên chưa gửi duyệt.", "warning")
        return
      }
      setAllergyReport(createRes.data)
      if (createRes.data.hasUnresolvedAllergies) {
        showToast("Đã lưu nháp. Bổ sung suất riêng trước khi gửi duyệt.", "warning")
        return
      }
      if (!createRes.data.submitted) throw new Error("Các khối chưa cùng được gửi duyệt. Vui lòng kiểm tra lại bản nháp.")
      MenuService.invalidateMenuCache()
      setSubmittedToBgh(true)
      showToast(
        "Đã gửi Ban Giám hiệu duyệt",
        "success"
      )
      setTimeout(() => {
        navigate(ROUTER.SCHOOL_MENU_PLANNING)
      }, 1200)
    } catch (err) {
      const message =
        err?.response?.data?.message || err?.message || "Không thể gửi thực đơn."
      showToast(draftSaved ? `Đã lưu bản nháp. ${message}` : message, "warning")
    } finally {
      saveLock.current = false
      setSaving(false)
      setSendingToBgh(false)
    }
  }

  // Thông báo duyệt theo khối: lọc khối thì chỉ báo khối đó đã duyệt; xem cả tuần thì nêu rõ từng khối.
  const approvalNotice = weekApprovalNotice({
    weekRange: `${(weekInfo?.schoolDays?.[0]?.dateVN || "").slice(0, 10)}–${(weekInfo?.schoolDays?.at(-1)?.dateVN || "").slice(0, 10)}`,
    grades: GRADE_OPTIONS,
    menus: weekMenus,
    selectedGradeIds: selectedGrades,
    selectedStatus: academicWeek?.weeklyMenuStatus ?? null,
  })

  const weekRangeText =
    schoolDays.length >= 5
      ? `${schoolDays[0].dateVN.slice(0, 5)} – ${schoolDays[4].dateVN}`
      : ""

  return (
    <div className={styles.pageContainer}>
      {/* Toast thông báo */}
      {toast && (
        <div className={`${styles.toastNotice} ${styles[toast.type]}`}>
          {toast.type === "success" && <CheckCircle2 size={16} />}
          {toast.type === "warning" && <AlertTriangle size={16} />}
          {toast.type === "info" && <Info size={16} />}
          <span>{toast.message}</span>
        </div>
      )}

      <div className={styles.contentWrapper}>
        {/* Header trang chuẩn mực */}
        <MenuAllergyReport report={allergyReport}/>
        {revisionRequested && !loadingSchedule && !scheduleError && (
          <MenuRevisionNotice
            review={revisionReview}
            loading={revisionLoading}
            error={revisionError}
            onRetry={retryRevisionReview}
            compact
          />
        )}
        {(() => {
          // Tiêu đề theo trạng thái thực đơn của tuần đang chọn
          const status = loadingSchedule || scheduleError ? null : academicWeek?.weeklyMenuStatus
          const header = ({
            DRAFT: {
              title: "Tiếp tục soạn thực đơn",
            },
            PENDING_APPROVAL: {
              title: "Sửa thực đơn",
            },
            REVISION_REQUIRED: {
              title: "Sửa thực đơn theo yêu cầu BGH",
            },
            REVISION_REQUESTED: {
              title: "Sửa thực đơn theo yêu cầu BGH",
            },
            APPROVED: {
              title: "Xem thực đơn",
            },
          })[status] || { title: "Tạo thực đơn" }
          const meta = ({
            DRAFT: ["Bản nháp", styles.weekStatusDraft],
            PENDING_APPROVAL: ["Chờ duyệt", styles.weekStatusPending],
            REVISION_REQUIRED: ["Cần chỉnh sửa", styles.weekStatusRevision],
            REVISION_REQUESTED: ["Cần chỉnh sửa", styles.weekStatusRevision],
            APPROVED: ["Đã duyệt", styles.weekStatusApproved],
          })[status] || ["Chưa tạo", styles.weekStatusEmpty]
          return (
            <CreateMenuHeader
              onBack={() => navigate(returnTo || ROUTER.SCHOOL_MENU_PLANNING)}
              title={header.title}
              subtitle={header.subtitle}
              showStatus={false}
              badge={
                loadingSchedule || scheduleError ? null : (
                  <span className={`${styles.weekStatusBadge} ${meta[1]}`} title="Trạng thái thực đơn của tuần">{meta[0]}</span>
                )
              }
              actions={
                weekReadOnly ? null : (
                  <>
                    {hasCopiedPreviousWeek && (
                      <button
                        type="button"
                        className={styles.undoCopyBtn}
                        onClick={handleUndoCopyPreviousWeek}
                        title="Hủy bỏ sao chép và khôi phục lại thực đơn trước khi sao chép"
                      >
                        <RotateCcw size={14} />
                        <span>Bỏ sao chép</span>
                      </button>
                    )}
                    <button
                      type="button"
                      className={styles.copyPrevWeekBtn}
                      onClick={handleTriggerCopyPreviousWeek}
                      disabled={isCopying || loadingSchedule || saving || Boolean(scheduleError)}
                      title="Sao chép toàn bộ món ăn và gia vị từ thực đơn của tuần liền trước sang tuần này"
                    >
                      {isCopying ? <Loader2 size={15} className={styles.spin} /> : <Copy size={15} />}
                      <span>{isCopying ? "Đang sao chép..." : hasCopiedPreviousWeek ? "Sao chép lại" : "Sao chép từ tuần trước"}</span>
                    </button>
                  </>
                )
              }
            />
          )
        })()}

        {/* 1. THANH ĐIỀU KHIỂN ĐẦU TRANG: CHỌN TUẦN & THÔNG TIN THỰC ĐƠN */}
        <div className={styles.topControlsCard}>
          {/* Hàng điều khiển gọn: Tuần · Tên thực đơn · Khối áp dụng */}
          <div className={styles.compactControlsRow}>
            <div className={styles.compactField}>
              <span className={styles.compactLabel}>Tuần</span>
            <div className={styles.weekStepper}>
              <button
                type="button"
                className={styles.weekNavBtn}
                onClick={() => handleShiftWeek(-1)}
                disabled={saving || loadingSchedule}
                title="Chuyển sang tuần trước"
                aria-label="Tuần trước"
              >
                <ChevronLeft size={16} />
              </button>
              <span className={styles.weekRangeText}>
                {academicWeek?.weekLabel ? `${academicWeek.weekLabel} • ` : ""}{weekRangeText}
              </span>
              <button
                type="button"
                className={styles.weekNavBtn}
                onClick={() => handleShiftWeek(1)}
                disabled={saving || loadingSchedule}
                title="Chuyển sang tuần sau"
                aria-label="Tuần sau"
              >
                <ChevronRight size={16} />
              </button>
            </div>
            </div>

            {/* Tên thực đơn do hệ thống đặt theo tuần: hiện dạng chữ, không cần ô nhập */}
            <div className={`${styles.compactField} ${styles.compactFieldGrow}`}>
              <span className={styles.compactLabel}>Tên thực đơn</span>
              <span className={`${styles.compactValue} ${!menuTitle ? styles.compactValueMuted : ""}`} title={menuTitle || undefined}>
                {menuTitle || (loadingSchedule ? "Đang tải tuần học..." : "Chưa xác định được tuần học")}
              </span>
            </div>

            {/* Select sổ xuống có checkbox chọn nhiều khối lớp */}
            <div className={`${styles.compactField} ${styles.compactFieldGrade}`} ref={gradeDropdownRef}>
              <span className={styles.compactLabel}>
                Khối áp dụng <span className={styles.inputRequired}>*</span>
              </span>

              <div className={styles.multiSelectContainer}>
                <div
                  className={`${styles.selectTrigger} ${
                    isGradeDropdownOpen ? styles.selectTriggerOpen : ""
                  }`}
                  onClick={() => setIsGradeDropdownOpen((prev) => !prev)}
                  tabIndex={0}
                  role="button"
                  aria-haspopup="listbox"
                  aria-expanded={isGradeDropdownOpen}
                >
                  <span
                    className={`${styles.selectValueText} ${
                      !targetScopeText ? styles.selectPlaceholder : ""
                    }`}
                  >
                    {targetScopeText || "Chọn khối..."}
                  </span>
                  {isGradeDropdownOpen ? (
                    <ChevronUp size={16} className={styles.selectChevron} />
                  ) : (
                    <ChevronDown size={16} className={styles.selectChevron} />
                  )}
                </div>

                {isGradeDropdownOpen && (
                  <div className={styles.selectDropdownMenu} role="listbox">
                    {/* Mục Chọn tất cả */}
                    <label className={styles.dropdownOptionAll}>
                      <input
                        type="checkbox"
                        className={styles.dropdownCheckbox}
                        checked={
                          selectedGrades.length === GRADE_OPTIONS.length
                        }
                        onChange={handleToggleAllGrades}
                      />
                      <span className={styles.dropdownOptionTextBold}>
                        Toàn trường
                      </span>
                    </label>

                    {/* Danh sách từng khối lớp */}
                    <div className={styles.dropdownOptionsList}>
                      {GRADE_OPTIONS.map((grade) => {
                        const isChecked = selectedGrades.includes(grade.id)
                        return (
                          <label
                            key={grade.id}
                            className={styles.dropdownOptionItem}
                          >
                            <input
                              type="checkbox"
                              className={styles.dropdownCheckbox}
                              checked={isChecked}
                              onChange={() => handleToggleGrade(grade.id)}
                            />
                            <span className={styles.dropdownOptionText}>
                              {grade.label}
                            </span>
                          </label>
                        )
                      })}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>

          <OptionalMealPicker
            schoolMeals={schoolMeals}
            optionalMealIds={optionalMealIds}
            disabled={loadingSchedule || saving || Boolean(scheduleError) || weekReadOnly}
            onToggleOptionalMeal={handleToggleOptionalMeal}
          />
        </div>

        {/* 2. 1 HÀNG DÀI THỰC ĐƠN TUẦN (WEEKLY GRID: 5 CỘT T2 - T6) */}
        <div className={styles.weeklySectionWrap}>
          <CreateMenuWeeklyGrid
            schoolDays={schoolDays}
            weeklyMeals={weeklyMeals}
            schoolMeals={schoolMeals}
            activeMeals={menuMeals}
            onOpenDayModal={handleOpenDayModal}
            readOnly={loadingSchedule || saving || Boolean(scheduleError) || weekReadOnly}
          />
        </div>
      </div>

      <InlineError messages={[scheduleError, gradeError, deadlineLockReason]} />
      {weekPending && !loadingSchedule && !scheduleError && (
        <Alert severity="info" sx={{ mt: 2 }}>{MENU_PENDING_LOCK_MESSAGE}</Alert>
      )}
      {approvalNotice && !loadingSchedule && !scheduleError && (
        <Alert severity={approvalNotice.severity} sx={{ mt: 2 }}>
          {approvalNotice.lines.map((line, index) => (
            <div key={index}>{line}</div>
          ))}
        </Alert>
      )}
      {!GRADE_OPTIONS.length && !gradeError && <p role="status">Chưa có khối để lập thực đơn. Ban Giám hiệu cần cấu hình khối trước.</p>}
      {/* Sticky Bottom Bar */}
      <CreateMenuBottomBar
        onCancel={() => navigate(returnTo || ROUTER.SCHOOL_MENU_PLANNING)}
        onSaveDraft={handleSaveDraft}
        onSubmitApproval={handleOpenConfirmSubmit}
        onDeleteDraft={
          draftMenuIds.length > 0
            ? () => {
                setDeleteError("")
                setIsDeleteModalOpen(true)
              }
            : undefined
        }
        submitDisabled={Boolean(missingDaysMessage)}
        submitTitle={missingDaysMessage}
        isLoading={loadingSchedule || Boolean(scheduleError)}
        isSubmitting={saving}
        isSending={sendingToBgh}
        isSubmitted={submittedToBgh}
        readOnly={weekReadOnly}
        submitText={revisionRequested || weekPending ? "Gửi lại BGH duyệt" : "Gửi BGH duyệt"}
      />

      {/* 3. POPUP MODAL TO RỘNG (50/50: NỬA TRÁI PREVIEW, NỬA PHẢI CHỌN MÓN & NHẬP GIA VỊ KHO) */}
      <CreateMenuDayModal
        gradeIds={selectedGrades}
        isOpen={dayModalState.isOpen}
        onClose={handleCloseDayModal}
        dayData={dayModalState.dayData}
        dayMenu={
          dayModalState.dayData
            ? weeklyMeals[dayModalState.dayData.dateISO]
            : null
        }
        initialMealType={dayModalState.mealType}
        initialTab={dayModalState.tab}
        schoolMeals={schoolMeals}
        activeMeals={menuMeals}
        onSaveDay={handleSaveDayFromModal}
        submitText="Cập nhật"
      />

      {/* Modal xác nhận gửi BGH duyệt */}
      <ConfirmSubmitModal
        isOpen={isConfirmModalOpen}
        onClose={() => setIsConfirmModalOpen(false)}
        onConfirm={handleConfirmSubmit}
        menuData={{
          name: menuTitle,
          date: weekRangeText,
          mealType: "WEEKLY",
        }}
        dishesCount={totalWeeklyDishesCount}
        selectedAllergyOption="OPTION_2"
        conflictCount={0}
      />

      {/* Modal xác nhận sao chép từ tuần trước */}
      {showCopyConfirmModal && (
        <div
          className={styles.modalOverlay}
          onClick={(e) =>
            e.target === e.currentTarget &&
            !isCopying &&
            setShowCopyConfirmModal(false)
          }
        >
          <div className={styles.confirmModalBox}>
            <div className={styles.confirmModalHeader}>
              <div className={styles.confirmModalIconWrap}>
                <Copy size={20} />
              </div>
              <div className={styles.confirmModalHeaderContent}>
                <h3 className={styles.confirmModalTitle}>
                  Sao chép thực đơn tuần trước?
                </h3>
                <p className={styles.confirmModalDesc}>
                  Tuần hiện tại đang có <strong>{totalWeeklyDishesCount}</strong> món ăn. Hành động này sẽ thay thế các món ăn hiện có bằng thực đơn của tuần trước. Bạn có chắc chắn muốn tiếp tục?
                </p>
              </div>
            </div>
            <div className={styles.confirmModalFooter}>
              <button
                type="button"
                className={styles.confirmCancelBtn}
                onClick={() => setShowCopyConfirmModal(false)}
                disabled={isCopying}
              >
                Hủy bỏ
              </button>
              <button
                type="button"
                className={styles.confirmAcceptBtn}
                onClick={executeCopyPreviousWeek}
                disabled={isCopying}
              >
                {isCopying ? "Đang sao chép..." : "Xác nhận sao chép"}
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Modal xác nhận bỏ bữa còn món */}
      <Dialog
        open={Boolean(pendingRemoveMeal)}
        onClose={() => setPendingRemoveMeal(null)}
        maxWidth="xs"
        fullWidth
      >
        <DialogTitle>
          Bỏ bữa {pendingRemoveMeal?.meal?.name || pendingRemoveMeal?.meal?.code}?
        </DialogTitle>
        <DialogContent>
          <DialogContentText>
            Món và gia vị của bữa này ở {pendingRemoveMeal?.count || 0} ngày sẽ bị xóa khỏi bản nháp.
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setPendingRemoveMeal(null)}>Hủy</Button>
          <Button
            color="error"
            variant="contained"
            disableElevation
            onClick={handleConfirmRemoveOptionalMeal}
          >
            Xác nhận bỏ
          </Button>
        </DialogActions>
      </Dialog>

      <ConfirmDeleteDraftModal
        open={isDeleteModalOpen}
        menuTitle={menuTitle || "bản nháp thực đơn"}
        targetScope={targetScope || academicWeek?.targetScope || ""}
        deleting={deletingDraft}
        error={deleteError}
        onClose={() => {
          if (!deletingDraft) setIsDeleteModalOpen(false)
        }}
        onConfirm={handleConfirmDeleteDraft}
      />
    </div>
  )
}
