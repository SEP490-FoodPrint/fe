import InlineError from "src/components/InlineError"
import React, { useState, useMemo, useEffect } from "react"
import { useLocation, useNavigate, useSearchParams } from "react-router-dom"
import { CheckCircle2, AlertTriangle, Info, Plus, Pencil, Clock } from "lucide-react"
import { MENU_PENDING_LOCK_MESSAGE } from "./menuEditable"
import FoodPrintLoading from "src/components/FoodPrintLoading"
import styles from "./index.module.scss"
import ROUTER from "src/router/ROUTER"
import MenuService, { isNoResponseError, SLOW_RESPONSE_TEXT } from "src/services/MenuService"
import useSchoolMeals from "src/hooks/useSchoolMeals"
import { firstActiveMealCode, mealLabel, orderMealCodes } from "src/utils/schoolMeals"
import { SCHOOL_DAY_LABELS } from "src/services/MenuService/adapter"
import {
  filterMenuCardsByGrade,
  groupMenuCardsByWeek,
} from "src/services/MenuService/listGrades"

import MenuListFilterStrip from "./component/MenuListFilterStrip"
import MenuDetailModal from "./component/MenuDetailModal"
import MenuListWeeklyVerticalView from "./component/MenuListWeeklyVerticalView"
import MenuYearWeeksTable from "./component/MenuYearWeeksTable"
import MenuDeadlineBanner from "./component/MenuDeadlineBanner"
import {
  academicWeekSearch,
  mondayOfIsoDate,
  resolveAcademicWeekView,
} from "src/services/MenuService/academicWeekView"
import { buildMenuAuthoringUrl } from "src/services/MenuService/authoringTarget"
import TerminationNotices from "src/components/ContractTermination/TerminationNotices"

export default function MenuPlanning() {
  const navigate = useNavigate()
  const location = useLocation()
  const [searchParams, setSearchParams] = useSearchParams()

  // Master data: Ban đầu rỗng, tải 100% từ API thật
  const [allMenus, setMenus] = useState([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState("")
  const [gradeOptions, setGradeOptions] = useState([])
  const [gradeLoading, setGradeLoading] = useState(true)
  const [gradeError, setGradeError] = useState("")
  const [gradeRetry, setGradeRetry] = useState(0)
  const [calendarRetry, setCalendarRetry] = useState(0)

  // Danh sách năm học từ cấu hình toàn trường
  const [availableAcademicYears, setAvailableAcademicYears] = useState([])
  const [calendarLoading, setCalendarLoading] = useState(true)
  const [calendarError, setCalendarError] = useState("")
  const { meals: schoolMeals, activeMeals } = useSchoolMeals()

  const filterMealOptions = useMemo(() => {
    const activeByCode = new Map(activeMeals.map(meal => [meal.code, meal]))
    const codes = orderMealCodes(
      [...activeMeals.map(meal => meal.code), ...allMenus.map(menu => menu.mealType)],
      schoolMeals,
    )
    return codes.map(code => ({
      code,
      name: mealLabel(code, schoolMeals, activeByCode.get(code)?.name),
    }))
  }, [activeMeals, allMenus, schoolMeals])

  // Năm học và số tuần đều do BE cung cấp từ cấu hình của trường.
  const [filters, setFilters] = useState({
    searchKeyword: "",
    academicYear: "",
    week: "",
    mealType: "all",
    status: "all",
    gradeId: "",
  })

  const menus = useMemo(
    () => filterMenuCardsByGrade(allMenus, filters.gradeId),
    [allMenus, filters.gradeId],
  )
  // Mỗi thực đơn tuần (theo khối) là một thẻ riêng; "Gửi BGH duyệt" chỉ gửi đúng thực đơn đó.
  const menuGroups = useMemo(
    () =>
      groupMenuCardsByWeek(menus).map(group => ({
        ...group,
        members: [group],
      })),
    [menus],
  )

  useEffect(() => {
    let active = true
    setGradeLoading(true)
    setGradeError("")
    MenuService.getContext({ forceRefresh: true })
      .then(context => {
        if (!active) return
        if (!Array.isArray(context.grades))
          throw new Error("Không tải được danh sách khối của trường.")
        setGradeOptions(context.grades)
      })
      .catch(error => {
        if (active)
          setGradeError(
            error.message || "Không tải được danh sách khối của trường.",
          )
      })
      .finally(() => {
        if (active) setGradeLoading(false)
      })
    return () => {
      active = false
    }
  }, [gradeRetry])

  // Cấu hình năm học hiện tại do BGH setup
  const currentAcademicYearConfig = useMemo(() => {
    return availableAcademicYears.find(
      ay => ay.academicYear === filters.academicYear,
    )
  }, [availableAcademicYears, filters.academicYear])

  // Danh sách các tuần học thực tế trong năm học
  const schoolWeeks = useMemo(() => {
    return currentAcademicYearConfig?.weeks || []
  }, [currentAcademicYearConfig])

  // Tuần đang được chọn
  const selectedWeekObj = useMemo(() => {
    return schoolWeeks.find(w => w.weekStartDate === filters.week)
  }, [schoolWeeks, filters.week])

  const defaultYear = years => years.find(year => year.isCurrent) || years[0]
  const defaultWeek = year =>
    year?.weeks?.find(week => week.isCurrentWeek) || year?.weeks?.[0]

  useEffect(() => {
    let active = true
    setCalendarLoading(true)
    setCalendarError("")
    MenuService.getAcademicCalendar({ forceRefresh: true })
      .then(({ academicYears }) => {
        if (!active) return
        setAvailableAcademicYears(academicYears)
        const selection = resolveAcademicWeekView(
          academicYears,
          location.search,
        )
        setFilters(prev => ({
          ...prev,
          academicYear: selection.year?.academicYear || "",
          week: selection.week?.weekStartDate || "",
        }))
        setCalendarError(
          selection.invalidSelection
            ? "Tuần này ngoài năm học. Đã mở tuần mặc định."
            : "",
        )
      })
      .catch(error => {
        if (active) setCalendarError(error.message || "Không tải được năm học.")
      })
      .finally(() => {
        if (active) setCalendarLoading(false)
      })
    return () => {
      active = false
    }
  }, [calendarRetry])

  const selectedWeekView = searchParams.has("week")
  // Khoá của lượt tải ứng với màn đang xem; menus đang giữ thuộc lượt tải menusKey
  const menusRequestKey = `${filters.status}|${selectedWeekView ? selectedWeekObj?.weekStartDate || "none" : "all"}`
  const [menusKey, setMenusKey] = useState(null)
  // Dữ liệu chưa khớp màn đang xem (vd. vừa bấm xem tuần, còn giữ thực đơn cả năm): coi như đang tải, tránh nháy giao diện
  const menusLoading = loading || menusKey !== menusRequestKey

  // Tải dữ liệu thực tế từ backend API
  useEffect(() => {
    let isMounted = true
    if (!selectedWeekObj && selectedWeekView) {
      setMenus([])
      setMenusKey(menusRequestKey)
      setLoading(false)
      return
    }
    const fetchMenus = async () => {
      setLoading(true)
      setLoadError("")
      try {
        const res = await MenuService.getMenus({
          allPages: true,
          status: filters.status,
          weekStartDate: selectedWeekView
            ? selectedWeekObj?.weekStartDate
            : undefined,
          includeAllergyDishes: selectedWeekView,
        })
        if (isMounted && Array.isArray(res?.data)) {
          setMenus(res.data)
          setMenusKey(menusRequestKey)
        }
      } catch (err) {
        console.warn("Lỗi tải thực đơn:", err)
        if (isMounted) {
          setMenus([])
          setMenusKey(menusRequestKey)
          setLoadError(err.message || "Không tải được thực đơn tuần.")
        }
      } finally {
        if (isMounted) setLoading(false)
      }
    }
    fetchMenus()
    return () => {
      isMounted = false
    }
  }, [filters.status, selectedWeekObj, selectedWeekView])

  const weekMenusMap = useMemo(() => {
    const map = {}
    allMenus.forEach(menu => {
      const start = menu.weekStartDate || mondayOfIsoDate(menu.rawDate)
      if (!start) return
      if (!map[start]) map[start] = []
      map[start].push(menu)
    })
    return map
  }, [allMenus])

  // Detail Modal state
  const [selectedMenu, setSelectedMenu] = useState(null)
  const [isDetailOpen, setIsDetailOpen] = useState(false)

  // Toast notification
  const [toast, setToast] = useState(null)

  const showToast = (message, type = "success") => {
    setToast({ message, type })
    setTimeout(() => {
      setToast(null)
    }, 3500)
  }

  // Filter changes
  const handleChangeFilter = (field, value) => {
    setFilters(prev => {
      const next = { ...prev, [field]: value }
      if (field === "academicYear") {
        const targetConfig = availableAcademicYears.find(
          ay => ay.academicYear === value,
        )
        next.week = defaultWeek(targetConfig)?.weekStartDate || ""
      }
      return next
    })
  }

  const handleResetFilters = () => {
    const year = defaultYear(availableAcademicYears)
    setFilters({
      searchKeyword: "",
      academicYear: year?.academicYear || "",
      week: defaultWeek(year)?.weekStartDate || "",
      mealType: "all",
      status: "all",
      gradeId: "",
    })
  }

  // Lọc thực đơn theo các tiêu chí
  const filteredMenus = useMemo(() => {
    const list = Array.isArray(menus) ? menus : []
    const search = filters.searchKeyword.trim().toLowerCase()
    return list.filter(item => {
      if (
        !selectedWeekObj ||
        item.rawDate < selectedWeekObj.weekStartDate ||
        item.rawDate > selectedWeekObj.weekEndDate
      )
        return false

      if (filters.mealType !== "all") {
        if (item.mealType !== filters.mealType) {
          return false
        }
      }

      if (filters.status !== "all") {
        if (item.status !== filters.status) {
          return false
        }
      }

      if (search) {
        const nameMatch = item.name?.toLowerCase().includes(search)
        const dishMatch = item.dishes?.some(
          d =>
            d.name?.toLowerCase().includes(search) ||
            d.substituteDishes?.some(substitute =>
              substitute.name?.toLowerCase().includes(search),
            ),
        )
        if (!nameMatch && !dishMatch) {
          return false
        }
      }

      return true
    })
  }, [menus, filters, selectedWeekObj])

  // Danh sách các ngày trong tuần được chọn (Thứ 2 đến Thứ 6)
  const weekSchoolDays = useMemo(() => {
    if (!selectedWeekObj?.weekStartDate) return []
    const monday = new Date(`${selectedWeekObj.weekStartDate}T00:00:00Z`)
    const pad = n => String(n).padStart(2, "0")
    const now = new Date()
    const todayISO = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(
      now.getDate(),
    )}`

    const holidays = currentAcademicYearConfig?.holidays || []

    const days = []
    for (let i = 0; i < 5; i++) {
      const d = new Date(monday)
      d.setUTCDate(monday.getUTCDate() + i)
      const dateVN = `${pad(d.getUTCDate())}/${pad(
        d.getUTCMonth() + 1,
      )}/${d.getUTCFullYear()}`
      const dateISO = `${d.getUTCFullYear()}-${pad(
        d.getUTCMonth() + 1,
      )}-${pad(d.getUTCDate())}`

      const holidayMatch = holidays.find(h => h.date === dateISO)

      days.push({
        dayOfWeek: i + 1,
        dayLabel: SCHOOL_DAY_LABELS[i + 1] || `Thứ ${i + 2}`,
        dateVN,
        dateISO,
        isToday: dateISO === todayISO,
        isHoliday: Boolean(holidayMatch),
        holidayReason: holidayMatch ? holidayMatch.reason : null,
      })
    }
    return days
  }, [selectedWeekObj, currentAcademicYearConfig])

  // Nhãn tuần được chọn
  const selectedWeekLabel = useMemo(() => {
    return selectedWeekObj?.weekLabel || ""
  }, [selectedWeekObj])

  // Tiêu đề của thực đơn tuần được chọn
  const weeklyMenuTitle = useMemo(() => {
    return selectedWeekObj
      ? `Thực đơn dinh dưỡng tuần ${selectedWeekObj.weekNumber}`
      : "Thực đơn"
  }, [selectedWeekObj])

  const isCurrentWeek = useMemo(() => {
    return Boolean(selectedWeekObj?.isCurrentWeek)
  }, [selectedWeekObj])

  // Xử lý gửi BGH duyệt tuần (khi DRAFT)
  const handleSubmitWeeklyMenu = async weekMenus => {
    const requiredMealCodes = activeMeals.map(meal => meal.code)
    let missingDays = []
    weekSchoolDays.forEach(sd => {
      if (sd.isHoliday) return

      const dayMenus = weekMenus.filter(
        m => m.rawDate === sd.dateISO || m.date === sd.dateVN,
      )
      const isMissing =
        requiredMealCodes.length === 0
          ? !dayMenus.some(m => m.dishes?.length > 0)
          : requiredMealCodes.some(
              code => !dayMenus.some(m => m.mealType === code && m.dishes?.length > 0),
            )
      if (isMissing) {
        missingDays.push(sd.dayLabel)
      }
    })

    if (missingDays.length > 0) {
      showToast(
        `Chưa gửi được: ${missingDays.length} ngày chưa đủ các bữa ăn.`,
        "warning",
      )
      return
    }

    const weeklyId = weekMenus[0]?.weeklyMenuId || weekMenus[0]?.id

    if (!weeklyId) {
      showToast("Chưa có thực đơn để gửi. Tải lại trang.", "warning")
      return
    }

    try {
      await MenuService.submitMenuGroup([
        ...new Set(weekMenus.map(menu => menu.weeklyMenuId || menu.id)),
      ])
      showToast(
        "Đã gửi Ban Giám hiệu duyệt",
        "success",
      )
      // Tải lại danh sách từ API
      const res = await MenuService.getMenus({
        allPages: true,
        status: filters.status,
        weekStartDate: filters.week,
        includeAllergyDishes: true,
      })
      if (Array.isArray(res?.data)) setMenus(res.data)
    } catch (err) {
      if (isNoResponseError(err)) return reloadAfterSlowSubmit()
      showToast(err.message || "Không thể gửi duyệt thực đơn.", "warning")
    }
  }

  // Hết giờ chờ gửi duyệt: máy chủ có thể đã gửi xong, tải lại danh sách để người dùng thấy trạng thái thật.
  const reloadAfterSlowSubmit = async () => {
    MenuService.invalidateMenuCache()
    showToast(SLOW_RESPONSE_TEXT, "warning")
    const res = await MenuService.getMenus({
      allPages: true,
      status: filters.status,
      weekStartDate: filters.week,
      includeAllergyDishes: true,
    }).catch(() => null)
    if (Array.isArray(res?.data)) setMenus(res.data)
  }

  // Xử lý gửi lại BGH duyệt (khi REVISION_REQUESTED)
  const handleResubmitWeeklyMenu = async weekMenus => {
    const weeklyId = weekMenus[0]?.weeklyMenuId || weekMenus[0]?.id

    if (!weeklyId) {
      showToast(
        "Chưa có thực đơn để gửi. Tải lại trang.",
        "warning",
      )
      return
    }

    try {
      await MenuService.submitMenuGroup([
        ...new Set(weekMenus.map(menu => menu.weeklyMenuId || menu.id)),
      ])
      showToast(
        "Đã gửi lại Ban Giám hiệu duyệt",
        "success",
      )
      const res = await MenuService.getMenus({
        allPages: true,
        status: filters.status,
        weekStartDate: filters.week,
        includeAllergyDishes: true,
      })
      if (Array.isArray(res?.data)) setMenus(res.data)
    } catch (err) {
      if (isNoResponseError(err)) return reloadAfterSlowSubmit()
      showToast(err.message || "Không thể gửi lại thực đơn.", "warning")
    }
  }

  // Navigation handlers
  const handleNavigateCreate = () => {
    navigate(ROUTER.SCHOOL_MENU_CREATE, {
      state: {
        returnTo: `${location.pathname}${academicWeekSearch(location.search, filters.academicYear).toString() ? `?${academicWeekSearch(location.search, filters.academicYear).toString()}` : ""}`,
      },
    })
  }

  const handleNavigateCreateWithDate = (dateISO, mealType, target = {}) => {
    const query = academicWeekSearch(
      location.search,
      filters.academicYear,
      filters.week,
    )
    const gradeIds = target.gradeIds || (filters.gradeId ? [filters.gradeId] : [])
    navigate(
      buildMenuAuthoringUrl({
        basePath: ROUTER.SCHOOL_MENU_CREATE,
        weekStartDate: dateISO,
        mode: target.mode || "",
        menuId: target.menuId || "",
        gradeIds,
        mealType,
      }),
      {
        state: {
          initialDate: dateISO,
          initialMealType: mealType,
          initialMode: target.mode || "",
          initialMenuId: target.menuId || "",
          initialGradeIds: gradeIds,
          returnTo: `${location.pathname}?${query.toString()}`,
        },
      },
    )
  }

  const handleEditMenu = menu => {
    navigate(ROUTER.SCHOOL_MENU_DETAIL.replace(":id", menu.id), {
      state: { menu, autoOpenEdit: true },
    })
  }

  const handleViewDetail = menu => {
    navigate(ROUTER.SCHOOL_MENU_DETAIL.replace(":id", menu.id), {
      state: { menu },
    })
  }

  if (!selectedWeekView)
    return (
      <div className={styles.menuListPage}>
        {/* Chỉ báo hạn chót khi đã tải xong thực đơn (tránh nhấp nháy "chưa được tạo" lúc danh sách còn rỗng)
          và đang xem mọi trạng thái (lọc theo trạng thái sẽ làm thiếu thực đơn của tuần tới) */}
        {!calendarLoading &&
          !menusLoading &&
          !loadError &&
          filters.status === "all" && (
            <MenuDeadlineBanner
              academicYears={availableAcademicYears}
              weekMenus={weekMenusMap}
              grades={gradeOptions}
              onCreate={(weekStartDate, target) =>
                handleNavigateCreateWithDate(weekStartDate, firstActiveMealCode(activeMeals), target)
              }
            />
          )}
        <MenuYearWeeksTable
          academicYears={availableAcademicYears}
          academicYear={filters.academicYear}
          loading={calendarLoading || (!selectedWeekView && menusLoading)}
          error={calendarError || (!selectedWeekView ? loadError : "")}
          onRetry={() => {
            setCalendarRetry(value => value + 1)
          }}
          onYearChange={value => {
            const year = availableAcademicYears.find(
              item => item.academicYear === value,
            )
            const week = defaultWeek(year)
            const query = academicWeekSearch(location.search, value)
            setSearchParams(query)
            setFilters(previous => ({
              ...previous,
              academicYear: value,
              week: week?.weekStartDate || "",
            }))
          }}
          onSelectWeek={week => {
            const query = academicWeekSearch(
              location.search,
              filters.academicYear,
              week.weekStartDate,
            )
            setSearchParams(query)
            setFilters(previous => ({ ...previous, week: week.weekStartDate }))
          }}
          action={
            <button
              type="button"
              className={styles.createBtn}
              onClick={handleNavigateCreate}
            >
              <Plus size={16} />
              <span>Tạo thực đơn</span>
            </button>
          }
          weekMenus={weekMenusMap}
        />
      </div>
    )

  return (
    <div className={styles.menuListPage}>
      <TerminationNotices />
      {/* Toast Notification */}
      {toast && (
        <div className={`${styles.toastNotice} ${styles[toast.type]}`}>
          {toast.type === "success" && <CheckCircle2 size={16} />}
          {toast.type === "warning" && <AlertTriangle size={16} />}
          {toast.type === "info" && <Info size={16} />}
          <span>{toast.message}</span>
        </div>
      )}

      {/* 1. Tiêu đề màn hình chuẩn mực (Clean, tối giản) */}
      <div className={styles.pageHeader}>
        <button
          type="button"
          className={styles.backToWeeks}
          onClick={() => {
            const query = academicWeekSearch(
              location.search,
              filters.academicYear,
            )
            setSearchParams(query)
          }}
        >
          ‹ Danh sách tuần
        </button>
        {/* Nút theo trạng thái thực đơn của tuần đang xem */}
        {(() => {
          const priorityGroup =
            menuGroups.find(group => group.status === "REVISION_REQUESTED") ||
            menuGroups.find(group => group.status === "DRAFT") ||
            menuGroups.find(group => group.status === "PENDING_APPROVAL") ||
            null
          const editAction = priorityGroup?.status === "REVISION_REQUESTED"
            ? {
                label: "Sửa theo yêu cầu BGH",
                title: "Sửa thực đơn tuần theo nhận xét của Ban Giám hiệu",
                mode: "edit",
              }
            : priorityGroup?.status === "DRAFT"
              ? {
                  label: "Tiếp tục soạn thực đơn",
                  title: "Tiếp tục soạn bản nháp thực đơn tuần",
                  mode: "complete",
                }
              : null
          const weekStart = selectedWeekObj?.weekStartDate
          const firstMenu = priorityGroup?.menus?.[0]
          const target = editAction
            ? {
                mode: editAction.mode,
                menuId: priorityGroup.id,
                gradeIds: firstMenu?.isSchoolWide ? [] : firstMenu?.gradeIds || [],
              }
            : { mode: "create" }
          if (priorityGroup?.status === "PENDING_APPROVAL")
            return (
              <button
                type="button"
                className={styles.createBtn}
                disabled
                title={MENU_PENDING_LOCK_MESSAGE}
              >
                <Clock size={15} />
                <span>Chờ BGH duyệt</span>
              </button>
            )
          return editAction ? (
            <button
              type="button"
              className={styles.createBtn}
              onClick={() =>
                weekStart
                  ? handleNavigateCreateWithDate(weekStart, firstActiveMealCode(activeMeals), target)
                  : handleNavigateCreate()
              }
              title={editAction.title}
            >
              <Pencil size={15} />
              <span>{editAction.label}</span>
            </button>
          ) : (
            <button
              type="button"
              className={styles.createBtn}
              onClick={() =>
                weekStart
                  ? handleNavigateCreateWithDate(weekStart, firstActiveMealCode(activeMeals), target)
                  : handleNavigateCreate()
              }
              title="Tạo thực đơn mới"
            >
              <Plus size={16} />
              <span>Tạo thực đơn</span>
            </button>
          )
        })()}
      </div>

      {/* 3. Bộ lọc chi tiết (Năm học, Tuần học theo BGH, Khối, Ca ăn, Tìm kiếm) */}
      <MenuListFilterStrip
        filters={filters}
        academicYearOptions={availableAcademicYears}
        weeks={schoolWeeks}
        gradeOptions={gradeOptions}
        gradeLoading={gradeLoading}
        gradeError={gradeError}
        onRetryGrades={() => setGradeRetry(value => value + 1)}
        onChangeFilter={handleChangeFilter}
        onResetFilters={handleResetFilters}
        meals={filterMealOptions}
      />

      {/* Section 4: HIỂN THỊ DUY NHẤT KIỂU TUẦN DỌC CHUẨN MỰC CHO Y TẾ */}
      {calendarLoading || menusLoading ? (
        <div
          style={{
            padding: "80px 0",
            display: "flex",
            justifyContent: "center",
            alignItems: "center",
          }}
        >
          <FoodPrintLoading />
        </div>
      ) : calendarError || loadError ? (
        <InlineError messages={[calendarError, loadError]} />
      ) : !selectedWeekObj ? (
        <div className={styles.statusNotice} role="status">
          <p>
            Trường chưa có cấu hình năm học. Vui lòng liên hệ Ban Giám Hiệu để
            thiết lập ngày bắt đầu và kết thúc năm học.
          </p>
        </div>
      ) : !menuGroups.length ? (
        <div className={styles.statusNotice} role="status">
          <p>
            {filters.gradeId
              ? "Khối đã chọn chưa có thực đơn phù hợp trong tuần này."
              : "Chưa có thực đơn phù hợp trong tuần này."}
          </p>
        </div>
      ) : (
        menuGroups.map(group => (
          <MenuListWeeklyVerticalView
            key={group.id}
            schoolDays={weekSchoolDays}
            allMenus={group.menus}
            menus={group.menus.filter(menu =>
              filteredMenus.some(row => row.id === menu.id),
            )}
            mealTypeFilter={filters.mealType}
            schoolMeals={schoolMeals}
            activeMeals={activeMeals}
            onViewDetail={handleViewDetail}
            onEditMenu={handleEditMenu}
            onNavigateCreate={handleNavigateCreateWithDate}
            selectedWeekLabel={selectedWeekLabel}
            weeklyMenuTitle={weeklyMenuTitle}
            targetScope={group.targetScope}
            isCurrentWeek={isCurrentWeek}
            weekStatus={group.status}
            onSubmitWeeklyMenu={() =>
              handleSubmitWeeklyMenu(
                group.members.flatMap(member => member.menus),
              )
            }
            onResubmitWeeklyMenu={() =>
              handleResubmitWeeklyMenu(
                group.members.flatMap(member => member.menus),
              )
            }
          />
        ))
      )}

      {/* Detail Modal */}
      <MenuDetailModal
        isOpen={isDetailOpen}
        onClose={() => setIsDetailOpen(false)}
        menu={selectedMenu}
        schoolMeals={schoolMeals}
        onEditMenu={handleEditMenu}
      />
    </div>
  )
}
