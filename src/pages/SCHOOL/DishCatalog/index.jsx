import { NO_DATA_TEXT } from "src/constants/ui"
import { findMeasurementUnit } from "src/utils/measurementUnits"
import useMeasurementUnits from "src/hooks/useMeasurementUnits"
import useSchoolMeals from "src/hooks/useSchoolMeals"
import { buildDishPayload, mealLabel, mealTone, orderMealCodes } from "src/utils/schoolMeals"
import InlineError from "src/components/InlineError"
import { formatSmallQuantity, smallQuantity } from "src/utils/quantity"
import React, { useState, useMemo, useCallback, useEffect } from "react"
import { Alert, Button, InputAdornment, Snackbar, TextField } from "@mui/material"
import { InlineSelect, PageTitleBar, ToolbarRow, listToolbarStyles as lt } from "src/components/ListToolbar"
import {
  Pencil,
  Trash2,
  Plus,
  Eye,
  X,
  ChevronLeft,
  ChevronRight,
  Layers,
  Sparkles,
  Utensils,
  Info,
  Search,
  AlertTriangle,
} from "lucide-react"
import {
  loadDishCatalog,
  loadDishCatalogData,
  loadRecipeOptions,
  saveDishRecipe,
  deleteDishRecipe,
  dishCategoryKey,
  groupDishesByCategory,
  dishMealLabel,
  dishSchoolMealCodes,
} from "src/services/DishService"
import IngredientPickerModal from "src/pages/SCHOOL/MenuPlanning/component/IngredientPickerModal"
import DishCategoryModal from "./component/DishCategoryModal"
import DishVersionHistory from "./component/DishVersionHistory"
import {
  isNewVersionEdit,
  newVersionNotice,
  replacementDishToOpen,
  saveResultMessage,
} from "./component/dishVersionRules"
import GradeRecipeFields, {
  gradePortionPayload,
  validRecipeLines,
} from "./component/GradeRecipeFields"
import {
  dishMissingGrades,
  standardQuantityIssue,
  toSmallestUnit,
  uniformRecipeUnit,
  validQuantity,
} from "./component/dishStandardRules"
import MenuService from "src/services/MenuService"
import { dishSeasoningOptions } from "src/lib/dishIngredientOptions"
import styles from "./index.module.scss"
import TerminationNotices from "src/components/ContractTermination/TerminationNotices"

/** Ngày đầu tiên được sửa món: sau ngày ăn cuối cùng còn khóa (YYYY-MM-DD). */
const dishUnlockDateLabel = lockedUntil => {
  const date = new Date(`${lockedUntil}T00:00:00Z`)
  if (Number.isNaN(date.getTime())) return ""
  date.setUTCDate(date.getUTCDate() + 1)
  return date.toLocaleDateString("vi-VN", { timeZone: "UTC" })
}
const dishLockMessage = dish =>
  dish?.editLock?.locked
    ? `Món đang dùng trong thực đơn đã gửi duyệt hoặc đã duyệt. Có thể sửa từ ngày ${dishUnlockDateLabel(dish.editLock.lockedUntil)}.`
    : ""

/* ─── Helpers ────────────────────────────────────── */
const CAT_STYLE = {
  RICE_STARCH: styles.catRice,
  MAIN_DISH: styles.catMain,
  VEGETABLE: styles.catVeg,
  SOUP: styles.catSoup,
  DESSERT: styles.catDessert,
}

const getCategoryBadgeClass = (categoryLabel, categoryKey) => {
  if (categoryKey && CAT_STYLE[categoryKey]) return CAT_STYLE[categoryKey]
  if (!categoryLabel) return styles.catDefault
  const l = categoryLabel.toLowerCase()
  if (l.includes("mặn")) return styles.catMain
  if (l.includes("xào")) return styles.catStir
  if (l.includes("rau")) return styles.catVeg
  if (l.includes("canh")) return styles.catSoup
  if (l.includes("súp")) return styles.catBroth
  if (l.includes("cơm")) return styles.catRice
  if (l.includes("cháo")) return styles.catPorridge
  if (
    l.includes("bún") ||
    l.includes("phở") ||
    l.includes("mì") ||
    l.includes("miến")
  )
    return styles.catNoodle
  if (l.includes("nui")) return styles.catPasta
  if (l.includes("bánh mì")) return styles.catBread
  if (l.includes("bánh bao") || l.includes("bánh hấp")) return styles.catBao
  if (l.includes("bánh ngọt")) return styles.catSweet
  if (l.includes("bánh mặn") || l.includes("bánh")) return styles.catPastry
  if (l.includes("sữa chua") || l.includes("chế phẩm")) return styles.catYogurt
  if (l.includes("sữa")) return styles.catMilk
  if (l.includes("trái cây") || l.includes("hoa quả")) return styles.catFruit
  if (l.includes("tráng miệng")) return styles.catDessert
  if (l.includes("đồ uống") || l.includes("nước")) return styles.catDrink
  if (l.includes("phụ")) return styles.catSide
  return styles.catDefault
}

const EMPTY_FORM = {
  name: "",
  category: "",
  mealCodes: [],
  // Mốc chuẩn của món: định lượng nguyên liệu/gia vị được nhập cho đúng mốc này.
  standardQuantity: "",
  standardUnit: "",
}

const PAGE_SIZE = 8

export default function DishCatalogPage() {
  const unitCatalog = useMeasurementUnits()
  const { meals: schoolMeals, activeMeals, loading: schoolMealsLoading } = useSchoolMeals()
  const [catalog, setCatalog] = useState([])
  const [categoryOptions, setCategoryOptions] = useState([])
  const [isCategoryModalOpen, setIsCategoryModalOpen] = useState(false)
  const DISH_CATEGORIES = useMemo(
    () => [{ key: "ALL", label: "Tất cả nhóm món" }, ...categoryOptions],
    [categoryOptions],
  )
  const [recipeOptions, setRecipeOptions] = useState([])
  const [grades, setGrades] = useState([])
  const [gradeError, setGradeError] = useState("")
  const [gradeProfiles, setGradeProfiles] = useState([])
  const [detailGradeId, setDetailGradeId] = useState("")
  useEffect(() => {
    let active = true
    MenuService.getContext()
      .then(context => {
        if (active) {
          if (!Array.isArray(context.grades))
            throw new Error("Không tải được danh sách khối.")
          setGrades(context.grades)
        }
      })
      .catch(error => {
        if (active) setGradeError(error.message)
      })
    return () => {
      active = false
    }
  }, [])
  const [catalogError, setCatalogError] = useState("")
  const [catalogLoadError, setCatalogLoadError] = useState("")
  const [recipeOptionsError, setRecipeOptionsError] = useState("")
  const [catalogLoading, setCatalogLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [saveToast, setSaveToast] = useState("")
  const [unclassifiedLines, setUnclassifiedLines] = useState([])
  const providedIngredients = useMemo(
    () =>
      recipeOptions
        .filter(o => o.mainAllowed)
        .map(o => ({ ...o, id: o.ingredientId, ingredientEntryId: o.id })),
    [recipeOptions],
  )
  const linkedSuppliers = useMemo(
    () => [
      ...new Map(
        recipeOptions
          .filter(o => o.mainAllowed)
          .map(o => [o.supplierId, { id: o.supplierId, name: o.supplierName }]),
      ).values(),
    ],
    [recipeOptions],
  )
  const CATALOG_SUPPLIERS = linkedSuppliers
  const WAREHOUSE_SEASONINGS_CATALOG = useMemo(
    () => dishSeasoningOptions(recipeOptions),
    [recipeOptions],
  )

  useEffect(() => {
    let active = true
    Promise.allSettled([loadDishCatalogData(), loadRecipeOptions()])
      .then(([catalogResult, optionsResult]) => {
        if (!active) return
        if (catalogResult.status === "fulfilled") {
          setCatalog(catalogResult.value.items)
          setCategoryOptions(catalogResult.value.categories)
        } else
          setCatalogLoadError(
            catalogResult.reason?.message || "Không tải được danh sách món ăn.",
          )
        if (optionsResult.status === "fulfilled")
          setRecipeOptions(optionsResult.value)
        else
          setRecipeOptionsError(
            optionsResult.reason?.message ||
              "Không tải được nguyên liệu để tạo món.",
          )
      })
      .finally(() => {
        if (active) setCatalogLoading(false)
      })
    return () => {
      active = false
    }
  }, [])

  const dishCounts = useMemo(() => {
    const counts = {}
    for (const dish of catalog) {
      const catKey = dish.category || "UNCLASSIFIED"
      counts[catKey] = (counts[catKey] || 0) + 1
    }
    return counts
  }, [catalog])
  const [search, setSearch] = useState("")
  const [activeCat, setActiveCat] = useState("ALL")
  const [mealFilter, setMealFilter] = useState("ALL")
  const [supplierFilter, setSupplierFilter] = useState("ALL")
  const [currentPage, setCurrentPage] = useState(1)

  // Modal Xem chi tiết
  const [viewingDish, setViewingDish] = useState(null)

  // Modal thêm / sửa
  const [modalOpen, setModalOpen] = useState(false)
  const [editingDish, setEditingDish] = useState(null)
  const [form, setForm] = useState(EMPTY_FORM)

  // Danh sách nguyên liệu cấu thành món ăn (kèm định lượng từng nguyên liệu)
  const [selectedIngredients, setSelectedIngredients] = useState([])
  const [pickerOpen, setPickerOpen] = useState(false)

  // Danh sách gia vị kho dùng cho món này (kèm định lượng từng gia vị)
  const [selectedSeasonings, setSelectedSeasonings] = useState([])

  // Mọi nguyên liệu và gia vị cùng một đơn vị đang dùng → mốc chuẩn của món cố định
  // bằng tổng định lượng các dòng, đúng đơn vị đó, và không cho sửa tay.
  const lockedStandard = useMemo(() => {
    const items = [...selectedIngredients, ...selectedSeasonings]
    if (unitCatalog.loading || unitCatalog.error) return null
    const unit = uniformRecipeUnit(items, unitCatalog.units)
    if (!unit || findMeasurementUnit(unitCatalog.units, unit)?.status !== "ACTIVE") return null
    const total = items.reduce((sum, item) => {
      const value = Number(toSmallestUnit(item.portionQty, item.unit || "g").quantity)
      return sum + (Number.isFinite(value) ? value : 0)
    }, 0)
    const rounded = Math.round(total * 1000) / 1000
    return { quantity: rounded > 0 ? String(rounded) : "", unit }
  }, [selectedIngredients, selectedSeasonings, unitCatalog.units, unitCatalog.loading, unitCatalog.error])
  const standardQuantity = lockedStandard
    ? lockedStandard.quantity
    : form.standardQuantity
  const savedUnit = editingDish?.standardUnit
  const savedStandardUnit = savedUnit
    ? findMeasurementUnit(unitCatalog.units, savedUnit)?.symbol ?? savedUnit
    : ""
  const hasActiveGram = unitCatalog.units.some(unit => unit.symbol === "g" && unit.status === "ACTIVE")
  const selectedStandardUnit = form.standardUnit || (!editingDish && hasActiveGram ? "g" : "")
  const standardUnitValue = lockedStandard?.unit ?? selectedStandardUnit
  const standardUnitRecord = standardUnitValue
    ? findMeasurementUnit(unitCatalog.units, standardUnitValue)
    : undefined
  const standardUnit = standardUnitRecord?.symbol ?? standardUnitValue

  // Danh sách ID nguyên liệu để đồng bộ với IngredientPickerModal
  const selectedIngredientIds = useMemo(
    () => selectedIngredients.map(i => i.id),
    [selectedIngredients],
  )

  // Modal xác nhận xóa
  const [deletingDish, setDeletingDish] = useState(null)

  /* ─── Filtered list ─────────────────────────── */
  const filtered = useMemo(() => {
    let list = catalog
    if (activeCat !== "ALL") {
      list = list.filter(d => dishCategoryKey(d) === activeCat)
    }
    if (mealFilter !== "ALL") {
      list = list.filter(d => dishSchoolMealCodes(d).includes(mealFilter))
    }
    if (supplierFilter !== "ALL") {
      list = list.filter(
        d =>
          d.supplierId === supplierFilter ||
          d.supplierName === supplierFilter ||
          (d.supplierIds && d.supplierIds.includes(supplierFilter)),
      )
    }
    if (search.trim()) {
      const q = search.toLowerCase()
      list = list.filter(
        d =>
          d.name.toLowerCase().includes(q) ||
          (d.mainIngredient || "").toLowerCase().includes(q) ||
          (d.supplierName || "").toLowerCase().includes(q),
      )
    }
    return groupDishesByCategory(list)
  }, [catalog, activeCat, mealFilter, supplierFilter, search])

  /* ─── Pagination ─────────────────────────────── */
  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))

  // Giữ nguyên trang khi lọc; nếu trang hiện tại vượt quá tổng số trang mới thì điều chỉnh về totalPages
  useEffect(() => {
    if (currentPage > totalPages) {
      setCurrentPage(Math.max(1, totalPages))
    }
  }, [currentPage, totalPages])
  const paginatedList = useMemo(() => {
    const start = (currentPage - 1) * PAGE_SIZE
    return filtered.slice(start, start + PAGE_SIZE)
  }, [filtered, currentPage])

  const PAGE_CHUNK = 3
  const visiblePages = useMemo(() => {
    const chunkIndex = Math.floor((currentPage - 1) / PAGE_CHUNK)
    const startPage = chunkIndex * PAGE_CHUNK + 1
    const endPage = Math.min(totalPages, startPage + PAGE_CHUNK - 1)
    const pages = []
    for (let p = startPage; p <= endPage; p++) {
      pages.push(p)
    }
    return pages
  }, [currentPage, totalPages])

  /* ─── Stats ──────────────────────────────────── */
  const stats = useMemo(() => {
    const catCount = new Set(catalog.map(d => d.category).filter(Boolean)).size
    const supplierCount = linkedSuppliers.length
    const missingPortionCount = grades.length
      ? catalog.filter(dish => dishMissingGrades(dish, grades).length > 0).length
      : 0
    return { total: catalog.length, catCount, supplierCount, missingPortionCount }
  }, [catalog, linkedSuppliers, grades])

  /* ─── Handlers ───────────────────────────────── */
  const openAdd = useCallback(() => {
    setCatalogError("")
    setUnclassifiedLines([])
    setEditingDish(null)
    setForm(EMPTY_FORM)
    setSelectedIngredients([])
    setSelectedSeasonings([])
    setGradeProfiles(
      grades.map(grade => ({ gradeId: grade.id, portionQuantity: "" })),
    )
    setModalOpen(true)
  }, [grades])

  const openEdit = useCallback(dish => {
    setEditingDish(dish)
    const saved = (dish.gradeRecipes || []).map(profile => ({
      gradeId: profile.gradeId,
      portionQuantity: profile.portionQuantity ?? "",
    }))
    const missingForEdit = grades
      .filter(grade => !saved.some(item => item.gradeId === grade.id))
      .map(grade => ({ gradeId: grade.id, portionQuantity: "" }))
    // Hiển thị và cho sửa khẩu phần của mọi khối (kể cả khối mới thêm của trường).
    setGradeProfiles([...saved, ...missingForEdit])
    setForm({
      name: dish.name || "",
      category: dish.category || "",
      mealCodes: dishSchoolMealCodes(dish),
      standardQuantity: dish.standardQuantity ?? "",
      standardUnit: dish.standardUnit ?? "",
    })

    // Công thức luôn là định lượng trong mốc chuẩn của món.
    const sourceLines = dish.lines || []
    const asIngredient = l => {
      const converted = toSmallestUnit(l.requiredQuantity, l.unit || "g")
      return {
        ...l,
        id: l.ingredientId || l.ingredientEntryId,
        ingredientEntryId: l.ingredientEntryId || l.id,
        name: l.name,
        category: l.category || "-",
        portionQty: String(converted.quantity ?? ""),
        unit: converted.unit || "g",
        supplierName: l.supplierName || "",
      }
    }

    const initialIngredients = [
      ...sourceLines
        .filter(line => line.ingredientRole !== "SEASONING")
        .map(asIngredient),
    ]

    const uniqueIngredients = [
      ...new Map(
        initialIngredients.map(i => [i.id || i.ingredientEntryId || i.name, i]),
      ).values(),
    ]

    const initialSeasonings = sourceLines
      .filter(line => line.ingredientRole === "SEASONING")
      .map(line => ({ ...asIngredient(line), id: line.ingredientEntryId }))
    setSelectedIngredients(uniqueIngredients)
    setSelectedSeasonings(initialSeasonings)
    setUnclassifiedLines([])
    setCatalogError("")
    setModalOpen(true)
  }, [grades])

  const closeModal = useCallback(() => {
    setUnclassifiedLines([])
    setModalOpen(false)
    setEditingDish(null)
    setSelectedIngredients([])
    setSelectedSeasonings([])
    setForm(EMPTY_FORM)
  }, [])

  const handleFormChange = useCallback((field, value) => {
    setForm(prev => ({ ...prev, [field]: value }))
    setCatalogError("")
  }, [])

  // Toggle chọn nguyên liệu từ IngredientPickerModal
  const handleToggleIngredient = useCallback(ing => {
    setSelectedIngredients(prev => {
      if (prev.some(i => i.id === ing.id))
        return prev.filter(i => i.id !== ing.id)
      const converted = toSmallestUnit("", ing.defaultUnit || "g")
      return [...prev, { ...ing, portionQty: "", unit: converted.unit || "g" }]
    })
  }, [])

  // Cập nhật định lượng / đơn vị cho từng nguyên liệu
  const handleUpdateIngredientPortion = useCallback((ingId, field, val) => {
    setSelectedIngredients(prev =>
      prev.map(i =>
        i.id === ingId
          ? {
              ...i,
              portionQty: smallQuantity(i.portionQty, i.unit || "g").quantity,
              unit: smallQuantity(null, i.unit || "g").unit,
              [field]: val,
            }
          : i,
      ),
    )
  }, [])

  // Xóa nguyên liệu khỏi bảng trong modal
  const handleRemoveIngredient = useCallback(ingId => {
    setSelectedIngredients(prev => prev.filter(i => i.id !== ingId))
  }, [])

  // Thêm gia vị từ kho
  const handleAddSeasoning = useCallback(seasItem => {
    setSelectedSeasonings(prev => {
      if (prev.some(s => s.id === seasItem.id)) return prev
      const converted = toSmallestUnit("", seasItem.defaultUnit || "g")
      return [
        ...prev,
        {
          id: seasItem.id,
          name: seasItem.name.replace(/\(.*?\)/g, "").trim(),
          portionQty: "",
          unit: converted.unit || "g",
        },
      ]
    })
  }, [])

  // Cập nhật định lượng gia vị
  const handleUpdateSeasoning = useCallback((seasId, field, val) => {
    setSelectedSeasonings(prev =>
      prev.map(s =>
        s.id === seasId
          ? {
              ...s,
              portionQty: smallQuantity(s.portionQty, s.unit || "g").quantity,
              unit: smallQuantity(null, s.unit || "g").unit,
              [field]: val,
            }
          : s,
      ),
    )
  }, [])

  // Xóa gia vị khỏi danh sách
  const handleRemoveSeasoning = useCallback(seasId => {
    setSelectedSeasonings(prev => prev.filter(s => s.id !== seasId))
  }, [])

  // Lưu món ăn
  const recipeLines = [
    ...selectedIngredients.map(i => {
      const c = toSmallestUnit(i.portionQty, i.unit || "g")
      return {
        ingredientEntryId: i.ingredientEntryId || i.id,
        ingredientRole: "MAIN",
        requiredQuantity: String(c.quantity || ""),
        unit: c.unit || "g",
      }
    }),
    ...selectedSeasonings.map(i => {
      const c = toSmallestUnit(i.portionQty, i.unit || "g")
      return {
        ingredientEntryId: i.ingredientEntryId || i.id,
        ingredientRole: "SEASONING",
        requiredQuantity: String(c.quantity || ""),
        unit: c.unit || "g",
      }
    }),
  ]
  const handleSave = async () => {
    setCatalogError("")
    const dishName = form.name.trim().toLocaleLowerCase("vi")
    if (
      dishName &&
      catalog.some(
        row =>
          row.id !== editingDish?.id &&
          String(row.name || "").trim().toLocaleLowerCase("vi") === dishName,
      )
    ) {
      setCatalogError("Tên món đã có. Đặt tên khác.")
      return
    }
    if (!categoryOptions.some(option => option.key === form.category)) {
      setCatalogError("Vui lòng chọn nhóm món ăn.")
      return
    }
    if (!Array.isArray(form.mealCodes) || form.mealCodes.length === 0) {
      setCatalogError("Vui lòng chọn ít nhất một bữa ăn áp dụng cho món.")
      return
    }
    if (!grades.length) {
      setCatalogError(
        "Chưa có khối để nhập khẩu phần. Ban Giám hiệu cần cấu hình khối trước.",
      )
      return
    }
    if (!gradeProfiles.some(profile => profile.gradeId)) {
      setCatalogError("Vui lòng chọn ít nhất một khối áp dụng.")
      return
    }
    if (gradeProfiles.some(profile => !profile.gradeId)) {
      setCatalogError("Vui lòng chọn khối cho từng dòng khẩu phần hoặc xóa dòng trống.")
      return
    }
    const missingGrades = grades.filter(
      grade => !gradeProfiles.some(profile => profile.gradeId === grade.id),
    )
    if (missingGrades.length > 0) {
      setCatalogError(
        `Vui lòng nhập khẩu phần cho đầy đủ các khối của trường (thiếu: ${missingGrades.map(g => g.name).join(", ")}).`,
      )
      return
    }
    if (!validRecipeLines(recipeLines)) {
      setCatalogError(
        "Cần nguyên liệu chính không trùng, định lượng dương tối đa 3 chữ số thập phân và đơn vị hợp lệ.",
      )
      return
    }
    if (unitCatalog.loading || unitCatalog.error) {
      setCatalogError(unitCatalog.error || "Đang tải danh mục đơn vị.")
      return
    }
    if (standardUnit && standardUnitRecord?.status !== "ACTIVE" && standardUnit !== savedStandardUnit) {
      setCatalogError("Chọn đơn vị mốc chuẩn đang dùng trong danh mục.")
      return
    }
    const standardIssue = standardQuantityIssue(
      recipeLines,
      standardQuantity,
      standardUnit,
      standardUnitRecord?.group,
      unitCatalog.units,
    )
    if (standardIssue) {
      setCatalogError(standardIssue)
      return
    }
    if (
      gradeProfiles.some(profile => !validQuantity(profile.portionQuantity))
    ) {
      setCatalogError(
        "Khẩu phần của từng khối phải dương, tối đa 3 chữ số thập phân.",
      )
      return
    }
    setSaving(true)
    try {
      const response = await saveDishRecipe(
        editingDish?.id,
        buildDishPayload({
          name: form.name,
          category: form.category,
          mealCodes: form.mealCodes,
          description: editingDish?.description,
          standardQuantity,
          standardUnit,
          gradeRecipes: gradePortionPayload(gradeProfiles),
          lines: recipeLines,
          activeMeals,
        }),
      )
      const noticeMessage = saveResultMessage(response?.data)
      setEditingDish(response.data)
      const rows = await loadDishCatalog()
      setCatalog(rows)
      if (!editingDish) {
        setSearch("")
        setActiveCat("ALL")
        setSupplierFilter("ALL")
        setCurrentPage(1)
      }
      closeModal()
      // Vừa tạo phiên bản mới: món cũ đã rời danh mục, mở luôn chi tiết món mới.
      const replacement = replacementDishToOpen(response?.data, rows)
      if (replacement) {
        setDetailGradeId("")
        setViewingDish(replacement)
      }
      if (noticeMessage) setSaveToast(noticeMessage)
    } catch (error) {
      setCatalogError(error.message)
      if (error?.response?.status === 409) {
        try {
          setCatalog(await loadDishCatalog())
        } catch {
          // Giữ nguyên thông báo lỗi 409 khi tải lại danh mục thất bại.
        }
      }
    } finally {
      setSaving(false)
    }
  }

  const handleDeleteConfirm = async () => {
    if (!deletingDish) return
    setSaving(true)
    setCatalogError("")
    try {
      await deleteDishRecipe(deletingDish.id)
      setCatalog(await loadDishCatalog())
      setDeletingDish(null)
    } catch (error) {
      setCatalogError(error.message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className={styles.page}>
      <TerminationNotices />
      <InlineError
        messages={[catalogError, catalogLoadError, recipeOptionsError]}
      />
      {/* Tiêu đề, thống kê gọn và hàng lọc cùng kiểu các màn của Ban quản lý nguyên liệu */}
      <PageTitleBar
        icon={<Utensils size={20} />}
        title="Danh Sách Món Ăn Bán Trú"
        actions={
          <>
            <Button
              variant="outlined"
              startIcon={<Layers size={16} />}
              onClick={() => setIsCategoryModalOpen(true)}
              title="Xem danh sách nhóm món ăn quy chuẩn từ Database"
            >
              Danh sách nhóm món ăn
            </Button>
            <Button
              variant="contained"
              disableElevation
              startIcon={<Plus size={16} />}
              disabled={
                catalogLoading ||
                !!catalogError ||
                !!catalogLoadError ||
                !!recipeOptionsError
              }
              onClick={openAdd}
            >
              Thêm món ăn mới
            </Button>
          </>
        }
      />
      <div className={lt.metaLine}>
        <span>
          <strong>{stats.total}</strong> món ăn
        </span>
        <span>
          <strong>{stats.catCount}</strong> nhóm món ăn dinh dưỡng
        </span>
        <span>
          <strong>{stats.supplierCount}</strong> nhà cung cấp liên kết
        </span>
        {stats.missingPortionCount > 0 && (
          <span className={styles.missingPortionMeta}>
            <AlertTriangle size={14} aria-hidden="true" />
            <strong>{stats.missingPortionCount}</strong> món chưa có khẩu phần cho đủ các khối
          </span>
        )}
      </div>
      <div className={lt.metaLine}>
        Nhân viên dinh dưỡng quản lý danh mục món ăn chuẩn, định lượng theo suất và nguyên liệu từ Nhà cung cấp
      </div>

      <ToolbarRow
        divider
        left={
          <TextField
            size="small"
            placeholder="Tìm theo tên món, nguyên liệu, nhà cung cấp..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            className={lt.search}
            sx={{ minWidth: { sm: 340 } }}
            slotProps={{
              input: {
                startAdornment: (
                  <InputAdornment position="start">
                    <Search size={16} color="#94a3b8" />
                  </InputAdornment>
                ),
              },
            }}
          />
        }
        right={
          <>
            <InlineSelect
              name="Nhóm món"
              value={activeCat}
              options={DISH_CATEGORIES.map(cat => ({ value: cat.key, label: cat.label }))}
              onChange={setActiveCat}
              minWidth={200}
            />
            <InlineSelect
              name="Bữa ăn"
              value={mealFilter}
              options={[
                { value: "ALL", label: "Tất cả" },
                ...orderMealCodes(
                  [
                    ...activeMeals.map(m => m.code),
                    ...catalog.flatMap(d => dishSchoolMealCodes(d)),
                  ],
                  schoolMeals,
                ).map(code => ({ value: code, label: mealLabel(code, schoolMeals) })),
              ]}
              onChange={setMealFilter}
              minWidth={170}
            />
            <InlineSelect
              name="NCC"
              value={supplierFilter}
              options={[
                { value: "ALL", label: "Tất cả" },
                ...CATALOG_SUPPLIERS.map(supplier => ({ value: supplier.id, label: supplier.name })),
              ]}
              onChange={setSupplierFilter}
              minWidth={170}
            />
          </>
        }
      />

      {/* Bảng danh sách món ăn (Đã xóa cột Định lượng / suất) */}
      <div className={styles.tableWrap}>
        {catalogLoading ? (
          <div className={styles.empty} role="status">
            <p>Đang tải danh sách món ăn…</p>
          </div>
        ) : catalogLoadError ? (
          <div className={styles.empty}>
            <p>
              Không thể hiển thị danh sách món ăn. Vui lòng kiểm tra kết nối và
              thử tải lại trang.
            </p>
          </div>
        ) : filtered.length === 0 ? (
          <div className={styles.empty}>
            <p>Không tìm thấy món ăn nào phù hợp với bộ lọc.</p>
          </div>
        ) : (
          <table className={styles.table}>
            <thead>
              <tr>
                <th style={{ width: 45, textAlign: "center" }}>#</th>
                <th style={{ minWidth: 220 }}>Tên món ăn</th>
                <th style={{ width: 150 }}>Nhóm món</th>
                <th style={{ width: 145 }}>Bữa ăn</th>
                <th style={{ minWidth: 280 }}>Nguyên liệu chính & NCC</th>
                <th style={{ width: 120, textAlign: "center" }}>Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {paginatedList.map((dish, idx) => {
                const globalIdx = (currentPage - 1) * PAGE_SIZE + idx + 1
                const catClass = getCategoryBadgeClass(
                  dish.categoryLabel,
                  dish.category,
                )
                const mainIng =
                  dish.mainIngredient || dish.ingredientNames?.[0] || dish.name
                const missingDishGrades = dishMissingGrades(dish, grades)
                return (
                  <tr key={dish.id}>
                    <td
                      style={{
                        textAlign: "center",
                        color: "#6b7c74",
                        fontSize: 12,
                      }}
                    >
                      {globalIdx}
                    </td>
                    <td>
                      <div className={styles.dishName}>{dish.name}</div>
                      {missingDishGrades.length > 0 && (
                        <div className={styles.dishGradeWarn} role="status">
                          <AlertTriangle size={12} aria-hidden="true" />
                          <span>
                            Chưa có khẩu phần cho đủ các khối (thiếu:{" "}
                            {missingDishGrades.map(grade => grade.name).join(", ")})
                          </span>
                        </div>
                      )}
                    </td>
                    <td>
                      <span className={`${styles.catBadge} ${catClass}`}>
                        {dish.categoryLabel || "Chưa phân nhóm"}
                      </span>
                    </td>
                    {/* Cột Nguyên liệu chính (kèm NCC) */}
                    <td>
                      {(() => {
                        const codes = dishSchoolMealCodes(dish)
                        const badgeTone = codes.length > 1
                          ? styles.mealBoth
                          : mealTone(codes[0], schoolMeals) === "secondary"
                            ? styles.mealAfter
                            : styles.mealLunch
                        return (
                          <span className={`${styles.mealBadge} ${badgeTone}`}>
                            {dishMealLabel(dish, schoolMeals)}
                          </span>
                        )
                      })()}
                    </td>
                    <td>
                      <div className={styles.mainIngredientWrap}>
                        {Array.isArray(dish.ingredients) &&
                        dish.ingredients.length > 0 ? (
                          <div className={styles.mainIngredientName}>
                            {dish.ingredients.map(ing => ing.name).join(", ")}
                          </div>
                        ) : (
                          <div className={styles.mainIngredientName}>
                            {mainIng}
                          </div>
                        )}
                      </div>
                      <div className={styles.supplierText}>
                        <span>NCC: {dish.supplierName || "Chưa gắn"}</span>
                        {dish.supplierBadge && (
                          <span className={styles.supplierBadgePill}>
                            {dish.supplierBadge}
                          </span>
                        )}
                      </div>
                    </td>
                    <td style={{ textAlign: "center" }}>
                      <div className={styles.actionBtns}>
                        {/* Nút Xem chi tiết (icon mắt) */}
                        <button
                          type="button"
                          className={styles.iconViewBtn}
                          onClick={() => {
                            setDetailGradeId("")
                            setViewingDish(dish)
                          }}
                          title="Xem chi tiết nguyên liệu & gia vị"
                          aria-label="Xem chi tiết món ăn"
                        >
                          <Eye size={16} />
                        </button>
                        <button
                          type="button"
                          className={styles.iconDeleteBtn}
                          onClick={() => setDeletingDish(dish)}
                          title="Xóa món ăn"
                          aria-label="Xóa món ăn"
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        )}
      </div>

      {/* Phân trang (Pagination) */}
      {filtered.length > PAGE_SIZE && (
        <div className={styles.paginationWrap}>
          <div className={styles.pageInfo}>
            Hiển thị{" "}
            <strong>
              {(currentPage - 1) * PAGE_SIZE + 1} -{" "}
              {Math.min(currentPage * PAGE_SIZE, filtered.length)}
            </strong>{" "}
            trên <strong>{filtered.length}</strong> món ăn
          </div>
          <div className={styles.pageControls}>
            <button
              type="button"
              className={styles.pageArrowBtn}
              onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
              disabled={currentPage === 1}
              aria-label="Trang trước"
            >
              <ChevronLeft size={16} />
            </button>
            {visiblePages.map(pageNum => (
              <button
                key={pageNum}
                type="button"
                className={`${styles.pageBtn} ${
                  currentPage === pageNum ? styles.activePageBtn : ""
                }`}
                onClick={() => setCurrentPage(pageNum)}
              >
                {pageNum}
              </button>
            ))}
            <button
              type="button"
              className={styles.pageArrowBtn}
              onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
              disabled={currentPage === totalPages}
              aria-label="Trang sau"
            >
              <ChevronRight size={16} />
            </button>
          </div>
        </div>
      )}

      {/* Modal Thêm / Sửa món ăn */}
      {modalOpen && (
        <div
          className={styles.modalOverlay}
          onClick={e => e.target === e.currentTarget && closeModal()}
        >
          <div className={styles.modal}>
            <div className={styles.modalHeader}>
              <div className={styles.modalHeaderTitleBlock}>
                <h2 className={styles.modalTitle}>
                  {editingDish ? "Chỉnh sửa món ăn" : "Thêm món ăn mới"}
                </h2>
                <p className={styles.modalSubtitle}>
                  {editingDish
                    ? "Cập nhật công thức theo mốc chuẩn và khẩu phần từng khối"
                    : "Thiết lập món ăn chuẩn, nguyên liệu chính và định lượng gia vị"}
                </p>
              </div>
              <button
                type="button"
                className={styles.closeBtn}
                onClick={closeModal}
                aria-label="Đóng"
              >
                <X size={18} />
              </button>
            </div>

            <div className={styles.modalBody}>
              <InlineError messages={[catalogError, gradeError]} />
              <div className={styles.formGrid}>
                {/* Tên món và nhóm món nằm hàng đầu; bữa ăn tách xuống hàng riêng để đủ rộng cho 3+ bữa */}
                <div className={styles.formDishInfoRow}>
                  <div>
                    <label className={styles.formLabel}>
                      Tên món ăn <span className={styles.required}>*</span>
                    </label>
                    <input
                      type="text"
                      className={styles.formInput}
                      placeholder="Ví dụ: Thịt ba chỉ rang cháy cạnh, Cơm tám thơm, Súp gà ngô..."
                      value={form.name}
                      onChange={e => handleFormChange("name", e.target.value)}
                    />
                  </div>

                  <div>
                    <label className={styles.formLabel}>Nhóm món ăn</label>
                    <select
                      className={styles.formSelect}
                      value={form.category}
                      disabled={saving}
                      onChange={event =>
                        handleFormChange("category", event.target.value)
                      }
                      aria-label="Nhóm món ăn"
                      required
                    >
                      <option value="">Chọn nhóm món ăn</option>
                      {categoryOptions.map(option => (
                        <option key={option.key} value={option.key}>
                          {option.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className={styles.formFullRow}>
                  <span className={styles.formLabel}>
                    Bữa ăn áp dụng <span className={styles.required}>*</span>
                  </span>
                  {schoolMealsLoading ? (
                    <div className={styles.mealStatusHint}>
                      Đang tải danh sách bữa ăn...
                    </div>
                  ) : activeMeals.length === 0 ? (
                    <div className={styles.mealStatusHint}>
                      Trường chưa cấu hình bữa ăn hoạt động.
                    </div>
                  ) : (
                    <div
                      role="group"
                      aria-label="Bữa ăn áp dụng"
                      className={styles.mealSelectorGroup}
                    >
                      {activeMeals.map(meal => {
                        const checked = (form.mealCodes || []).includes(meal.code)
                        return (
                          <label
                            key={meal.code}
                            className={`${styles.mealOptionCard} ${
                              checked ? styles.mealOptionCardChecked : ""
                            } ${saving ? styles.mealOptionCardDisabled : ""}`}
                          >
                            <input
                              type="checkbox"
                              className={styles.mealOptionCheckbox}
                              checked={checked}
                              disabled={saving}
                              onChange={event => {
                                const nextCodes = event.target.checked
                                  ? [...(form.mealCodes || []), meal.code]
                                  : (form.mealCodes || []).filter(code => code !== meal.code)
                                handleFormChange("mealCodes", nextCodes)
                              }}
                            />
                            <span>{meal.name || meal.code}</span>
                          </label>
                        )
                      })}
                    </div>
                  )}
                </div>

                {/* KHU VỰC 1: BẢNG NGUYÊN LIỆU CẤU THÀNH (ĐỊNH LƯỢNG TRONG MỐC CHUẨN CỦA MÓN) */}
                <div className={styles.ingredientsSection}>
                  <div className={styles.sectionHeaderRow}>
                    <div className={styles.sectionTitleBlock}>
                      <label className={styles.sectionTitle}>
                        Nguyên liệu chính cấu thành món ăn{" "}
                        <span className={styles.required}>*</span>
                      </label>
                      <span className={styles.sectionHint}>
                        Chọn nguyên liệu từ NCC và nhập định lượng thành phẩm
                        trong mốc chuẩn của món
                      </span>
                    </div>

                    {selectedIngredients.length > 0 && (
                      <button
                        type="button"
                        className={styles.openPickerBtn}
                        onClick={() => setPickerOpen(true)}
                      >
                        <Plus size={14} />
                        <span>
                          Thêm nguyên liệu ({selectedIngredients.length})
                        </span>
                      </button>
                    )}
                  </div>

                  {selectedIngredients.length === 0 ? (
                    <div
                      className={styles.emptyIngredientBox}
                      onClick={() => setPickerOpen(true)}
                      role="button"
                      tabIndex={0}
                    >
                      <div className={styles.emptyIconCircle}>
                        <Plus size={18} />
                      </div>
                      <div className={styles.emptyPrompt}>
                        <p className={styles.emptyPromptTitle}>
                          Chọn nguyên liệu từ Nhà cung cấp
                        </p>
                        <p className={styles.emptyPromptSub}>
                          Bấm vào đây để mở bảng chọn nguyên liệu từ NCC liên
                          kết
                        </p>
                      </div>
                    </div>
                  ) : (
                    <div className={styles.ingTableWrap}>
                      <table className={styles.ingTable}>
                        <thead>
                          <tr>
                            <th style={{ width: 40, textAlign: "center" }}>
                              #
                            </th>
                            <th style={{ minWidth: 160 }}>Tên nguyên liệu</th>
                            <th style={{ width: 130 }}>Phân loại</th>
                            <th style={{ minWidth: 160 }}>Nhà cung cấp</th>
                            <th
                              style={{ width: 160, textAlign: "center" }}
                              title="Lượng thành phẩm sau chế biến cho 1 suất. Lượng nguyên liệu sống cần đặt do bếp tính theo tỷ lệ hao hụt."
                            >
                              Định lượng trong mốc chuẩn{" "}
                              <span className={styles.required}>*</span>
                            </th>
                            <th style={{ width: 50, textAlign: "center" }}>
                              Xóa
                            </th>
                          </tr>
                        </thead>
                        <tbody>
                          {selectedIngredients.map((ing, iIdx) => {
                            const sup = linkedSuppliers.find(
                              s => s.id === ing.supplierId,
                            )
                            return (
                              <tr key={ing.id || iIdx}>
                                <td
                                  style={{
                                    textAlign: "center",
                                    color: "#6b7c74",
                                    fontSize: 12,
                                  }}
                                >
                                  {iIdx + 1}
                                </td>
                                <td>
                                  <strong className={styles.ingTableNameText}>
                                    {ing.name}
                                  </strong>
                                </td>
                                <td>
                                  <span className={styles.ingTableCatBadge}>
                                    {ing.category}
                                  </span>
                                </td>
                                <td>
                                  <div className={styles.ingTableSupplierWrap}>
                                    <span
                                      className={styles.ingTableSupplierName}
                                    >
                                      {sup?.name ||
                                        ing.supplierName ||
                                        "NCC liên kết"}
                                    </span>
                                  </div>
                                </td>
                                <td>
                                  <div className={styles.portionInputGroup}>
                                    <input
                                      type="number"
                                      min="0.001"
                                      step="0.001"
                                      className={styles.portionQtyInput}
                                      value={
                                        smallQuantity(
                                          ing.portionQty,
                                          ing.unit || "g",
                                        ).quantity ?? ""
                                      }
                                      onChange={e =>
                                        handleUpdateIngredientPortion(
                                          ing.id,
                                          "portionQty",
                                          e.target.value,
                                        )
                                      }
                                      placeholder="..."
                                    />
                                    <select
                                      className={styles.portionUnitSelect}
                                      disabled
                                      title="Đơn vị theo hệ thống, không chỉnh được"
                                      value={
                                        smallQuantity(null, ing.unit || "g")
                                          .unit
                                      }
                                      onChange={e =>
                                        handleUpdateIngredientPortion(
                                          ing.id,
                                          "unit",
                                          e.target.value,
                                        )
                                      }
                                    >
                                      <option
                                        value={
                                          smallQuantity(null, ing.unit || "g")
                                            .unit
                                        }
                                      >
                                        {
                                          smallQuantity(null, ing.unit || "g")
                                            .unit
                                        }
                                      </option>
                                      {unitCatalog.units
                                        .filter(
                                          unit => unit.status === "ACTIVE",
                                        )
                                        .map(unit => (
                                          <option
                                            key={unit.id}
                                            value={unit.symbol}
                                          >
                                            {unit.symbol}
                                          </option>
                                        ))}
                                    </select>
                                  </div>
                                </td>
                                <td style={{ textAlign: "center" }}>
                                  <button
                                    type="button"
                                    className={styles.ingTableRemoveBtn}
                                    onClick={() =>
                                      handleRemoveIngredient(ing.id)
                                    }
                                    title={`Xóa ${ing.name}`}
                                    aria-label="Xóa nguyên liệu"
                                  >
                                    <Trash2 size={15} />
                                  </button>
                                </td>
                              </tr>
                            )
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>

                {/* KHU VỰC 2: CHỌN GIA VỊ CHO MÓN & NHẬP ĐỊNH LƯỢNG TRONG MỐC CHUẨN */}
                <div className={styles.seasoningsSection}>
                  <div className={styles.sectionHeaderRow}>
                    <div className={styles.sectionTitleBlock}>
                      <label className={styles.sectionTitle}>
                        Gia vị định lượng của món ăn
                      </label>
                      <span className={styles.sectionHint}>
                        Gia vị từ kho trường (tùy chọn)
                      </span>
                    </div>

                    {/* Selector chọn gia vị để thêm nhanh */}
                    <div className={styles.seasoningAddPickerWrap}>
                      <select
                        className={styles.seasoningSelectPicker}
                        defaultValue=""
                        onChange={e => {
                          const found = WAREHOUSE_SEASONINGS_CATALOG.find(
                            s => s.id === e.target.value,
                          )
                          if (found) {
                            handleAddSeasoning(found)
                            e.target.value = ""
                          }
                        }}
                      >
                        <option value="" disabled>
                          + Thêm gia vị từ kho...
                        </option>
                        {WAREHOUSE_SEASONINGS_CATALOG.map(s => (
                          <option key={s.id} value={s.id}>
                            {s.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {selectedSeasonings.length === 0 ? (
                    <div className={styles.emptySeasoningBox}>
                      <Sparkles
                        size={15}
                        className={styles.emptySeasoningIcon}
                      />
                      <p className={styles.emptySeasoningText}>
                        Chưa chọn gia vị cho món này (chọn từ danh sách phía
                        trên nếu cần)
                      </p>
                    </div>
                  ) : (
                    <div className={styles.ingTableWrap}>
                      <table className={styles.ingTable}>
                        <thead>
                          <tr>
                            <th style={{ width: 40, textAlign: "center" }}>
                              #
                            </th>
                            <th style={{ minWidth: 200 }}>Tên gia vị</th>
                            <th style={{ width: 160, textAlign: "center" }}>
                              Định lượng trong mốc chuẩn
                            </th>
                            <th style={{ width: 50, textAlign: "center" }}>
                              Xóa
                            </th>
                          </tr>
                        </thead>
                        <tbody>
                          {selectedSeasonings.map((seas, sIdx) => (
                            <tr key={seas.id || sIdx}>
                              <td
                                style={{
                                  textAlign: "center",
                                  color: "#6b7c74",
                                  fontSize: 12,
                                }}
                              >
                                {sIdx + 1}
                              </td>
                              <td>
                                <strong className={styles.ingTableNameText}>
                                  {seas.name}
                                </strong>
                              </td>
                              <td>
                                <div className={styles.portionInputGroup}>
                                  <input
                                    type="number"
                                    min="0.001"
                                    step="0.001"
                                    className={styles.portionQtyInput}
                                    value={
                                      smallQuantity(
                                        seas.portionQty,
                                        seas.unit || "g",
                                      ).quantity ?? ""
                                    }
                                    onChange={e =>
                                      handleUpdateSeasoning(
                                        seas.id,
                                        "portionQty",
                                        e.target.value,
                                      )
                                    }
                                    placeholder="..."
                                  />
                                  <select
                                    className={styles.portionUnitSelect}
                                    disabled
                                    title="Đơn vị theo hệ thống, không chỉnh được"
                                    value={
                                      smallQuantity(null, seas.unit || "g").unit
                                    }
                                    onChange={e =>
                                      handleUpdateSeasoning(
                                        seas.id,
                                        "unit",
                                        e.target.value,
                                      )
                                    }
                                  >
                                    <option
                                      value={
                                        smallQuantity(null, seas.unit || "g")
                                          .unit
                                      }
                                    >
                                      {
                                        smallQuantity(null, seas.unit || "g")
                                          .unit
                                      }
                                    </option>
                                    {unitCatalog.units
                                      .filter(unit => unit.status === "ACTIVE")
                                      .map(unit => (
                                        <option
                                          key={unit.id}
                                          value={unit.symbol}
                                        >
                                          {unit.symbol}
                                        </option>
                                      ))}
                                  </select>
                                </div>
                              </td>
                              <td style={{ textAlign: "center" }}>
                                <button
                                  type="button"
                                  className={styles.ingTableRemoveBtn}
                                  onClick={() => handleRemoveSeasoning(seas.id)}
                                  title={`Xóa ${seas.name}`}
                                  aria-label="Xóa gia vị"
                                >
                                  <Trash2 size={15} />
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>

                {/* KHU VỰC 3: MỐC CHUẨN CỦA MÓN VÀ KHẨU PHẦN THEO KHỐI */}
                {gradeError ? null : (
                  <GradeRecipeFields
                    grades={grades}
                    profiles={gradeProfiles}
                    onChange={next => {
                      setGradeProfiles(next)
                      setCatalogError("")
                    }}
                    standardQuantity={standardQuantity}
                    standardUnit={standardUnit}
                    standardUnitGroup={standardUnitRecord?.group}
                    savedStandardUnit={savedStandardUnit}
                    units={unitCatalog.units}
                    unitLoading={unitCatalog.loading}
                    unitError={unitCatalog.error}
                    retryUnits={unitCatalog.retry}
                    standardLocked={Boolean(lockedStandard)}
                    onStandardChange={patch => {
                      setForm(prev => ({ ...prev, ...patch }))
                      setCatalogError("")
                    }}
                    lines={recipeLines}
                    savedProfiles={editingDish?.gradeRecipes ?? []}
                    disabled={saving}
                  />
                )}
              </div>
            </div>

            {isNewVersionEdit(editingDish) && (
              <div className={styles.newVersionNotice} role="status">
                <Info size={16} style={{ flexShrink: 0, marginTop: 2 }} />
                <span>{newVersionNotice}</span>
              </div>
            )}

            <div className={styles.modalFooter}>
              <div className={styles.modalFooterHint}>
                {selectedIngredients.length === 0 ? (
                  <span className={styles.footerWarning}>
                    * Vui lòng chọn ít nhất 1 nguyên liệu chính cho món ăn
                  </span>
                ) : (
                  <span className={styles.footerSuccess}>
                    Đã chọn {selectedIngredients.length} nguyên liệu chính
                    {selectedSeasonings.length > 0 &&
                      ` • ${selectedSeasonings.length} loại gia vị`}
                  </span>
                )}
              </div>
              <div className={styles.modalFooterActions}>
                <button
                  type="button"
                  className={styles.cancelBtn}
                  onClick={closeModal}
                >
                  Hủy
                </button>
                <button
                  type="button"
                  className={styles.saveBtn}
                  onClick={handleSave}
                  disabled={
                    saving ||
                    !form.name.trim() ||
                    selectedIngredients.length === 0
                  }
                >
                  {editingDish ? "Lưu thay đổi" : "Lưu món ăn"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal Xem chi tiết món ăn (Icon Mắt) */}
      {viewingDish &&
        (() => {
          const selectedGrade = grades.find(grade => grade.id === detailGradeId)
          const profile = viewingDish.gradeRecipes?.find(
            item => item.gradeId === detailGradeId,
          )
          const isBaseView = !selectedGrade
          const hasGradeLines = Boolean(profile?.lines?.length)
          const showQuantities = isBaseView || hasGradeLines
          const quantityHeading = isBaseView
            ? "Lượng theo mốc gốc"
            : "Lượng cho 1 suất"
          const portionQuantity = isBaseView
            ? viewingDish.standardQuantity
            : profile?.portionQuantity
          const portionLabel = isBaseView
            ? "Định lượng mốc gốc"
            : `Khẩu phần 1 suất · ${selectedGrade.name}`
          const selectedLines = hasGradeLines
            ? profile.lines
            : viewingDish.lines || []
          const resolvedIngs = selectedLines
            .filter(line => line.ingredientRole === "MAIN")
            .map(line => {
              const c = toSmallestUnit(line.requiredQuantity, line.unit)
              return {
                ...line,
                id: line.ingredientEntryId,
                portionQty: c.quantity,
                unit: c.unit,
              }
            })
          const resolvedSeas = selectedLines
            .filter(line => line.ingredientRole === "SEASONING")
            .map(line => {
              const c = toSmallestUnit(line.requiredQuantity, line.unit)
              return {
                ...line,
                id: line.ingredientEntryId,
                portionQty: c.quantity,
                unit: c.unit,
              }
            })

          return (
            <div
              className={styles.modalOverlay}
              onClick={e =>
                e.target === e.currentTarget && setViewingDish(null)
              }
            >
              <div className={styles.detailModal}>
                {/* Header chi tiết */}
                <div className={styles.detailModalHeader}>
                  <div className={styles.detailHeaderTitleWrap}>
                    <div className={styles.detailModalIconWrap}>
                      <Utensils size={18} className={styles.detailHeaderIcon} />
                    </div>
                    <div className={styles.detailTitleInfo}>
                      <div className={styles.detailTitleRow}>
                        <h2 className={styles.detailModalTitle}>
                          {viewingDish.name}
                        </h2>
                        {(() => {
                          const codes = dishSchoolMealCodes(viewingDish)
                          const badgeTone = codes.length > 1
                            ? styles.mealBoth
                            : mealTone(codes[0], schoolMeals) === "secondary"
                              ? styles.mealAfter
                              : styles.mealLunch
                          return (
                            <span className={`${styles.mealBadge} ${badgeTone}`}>
                              {dishMealLabel(viewingDish, schoolMeals)}
                            </span>
                          )
                        })()}
                        <span
                          className={`${styles.catBadge} ${getCategoryBadgeClass(
                            viewingDish.categoryLabel,
                            viewingDish.category,
                          )}`}
                        >
                          {viewingDish.categoryLabel || "Chưa phân nhóm"}
                        </span>
                      </div>
                      <span className={styles.detailSubText}>
                        Danh mục món ăn chuẩn học đường • Quản lý dinh dưỡng bán
                        trú
                      </span>
                    </div>
                  </div>

                  <div className={styles.detailHeaderActions}>
                    <button
                      type="button"
                      className={styles.closeBtn}
                      onClick={() => setViewingDish(null)}
                      title="Đóng cửa sổ"
                      aria-label="Đóng"
                    >
                      <X size={18} />
                    </button>
                  </div>
                </div>

                {/* Body chi tiết */}
                <div className={styles.detailModalBody}>
                  <label className={styles.formLabel}>
                    Xem định lượng theo
                    <select
                      className={styles.formSelect}
                      value={selectedGrade?.id ?? ""}
                      onChange={event => setDetailGradeId(event.target.value)}
                      disabled={!grades.length}
                    >
                      <option value="">Mốc gốc của món ăn</option>
                      {grades.map(grade => (
                        <option key={grade.id} value={grade.id}>
                          {grade.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <InlineError messages={gradeError} />
                  <div className={styles.detailPortionSummary} role="status">
                    {isBaseView || portionQuantity ? (
                      <>
                        <span>{portionLabel}</span>
                        <strong>
                          {viewingDish.standardUnit
                            ? formatSmallQuantity(portionQuantity, viewingDish.standardUnit)
                            : NO_DATA_TEXT}
                        </strong>
                      </>
                    ) : (
                      <span>
                        Chưa thiết lập khẩu phần cho {selectedGrade.name}.
                      </span>
                    )}
                  </div>
                  {/* Bảng Nguyên liệu chính */}
                  <div className={styles.detailSectionBox}>
                    <div className={styles.detailSectionHeader}>
                      <div className={styles.detailSectionTitleLeft}>
                        <Layers size={15} style={{ color: "#0a8066" }} />
                        <span>Nguyên liệu chính cấu thành món ăn</span>
                      </div>
                      <span className={styles.detailCountBadge}>
                        {resolvedIngs.length} nguyên liệu
                      </span>
                    </div>

                    {resolvedIngs.length > 0 ? (
                      <div className={styles.detailTableWrap}>
                        <table className={styles.detailTable}>
                          <thead>
                            <tr>
                              <th style={{ width: 45, textAlign: "center" }}>
                                #
                              </th>
                              <th>Tên nguyên liệu</th>
                              <th>Phân loại</th>
                              <th>Nhà cung cấp</th>
                              {showQuantities && (
                                <th className={styles.detailQuantityCell}>
                                  {quantityHeading}
                                </th>
                              )}
                            </tr>
                          </thead>
                          <tbody>
                            {resolvedIngs.map((ing, idx) => (
                              <tr key={ing.id || idx}>
                                <td
                                  style={{
                                    textAlign: "center",
                                    color: "#64748b",
                                  }}
                                >
                                  {idx + 1}
                                </td>
                                <td>
                                  <strong style={{ color: "#0f172a" }}>
                                    {ing.name}
                                  </strong>
                                </td>
                                <td>
                                  <span className={styles.ingTableCatBadge}>
                                    {ing.category || "Chưa phân loại"}
                                  </span>
                                </td>
                                <td>
                                  <div
                                    style={{
                                      display: "inline-flex",
                                      alignItems: "center",
                                      gap: 5,
                                    }}
                                  >
                                    <span>
                                      {ing.supplierName || "NCC liên kết"}
                                    </span>
                                    {ing.supplierBadge && (
                                      <span
                                        className={styles.supplierBadgePill}
                                      >
                                        {ing.supplierBadge}
                                      </span>
                                    )}
                                  </div>
                                </td>
                                {showQuantities && (
                                  <td className={styles.detailQuantityCell}>
                                    <span className={styles.detailPortionBadge}>
                                      {formatSmallQuantity(
                                        ing.portionQty,
                                        ing.unit || "g",
                                      )}
                                    </span>
                                  </td>
                                )}
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    ) : (
                      <div className={styles.detailEmptyText}>
                        Chưa có dữ liệu nguyên liệu cấu thành cho món ăn này.
                      </div>
                    )}
                  </div>

                  {/* Bảng Gia vị món ăn */}
                  <div className={styles.detailSectionBox}>
                    <div className={styles.detailSectionHeader}>
                      <div className={styles.detailSectionTitleLeft}>
                        <Sparkles size={15} style={{ color: "#75635c" }} />
                        <span>Gia vị định lượng của món ăn</span>
                      </div>
                      <span className={styles.detailCountBadge}>
                        {resolvedSeas.length} gia vị kho
                      </span>
                    </div>

                    {resolvedSeas.length > 0 ? (
                      <div className={styles.detailTableWrap}>
                        <table className={styles.detailTable}>
                          <thead>
                            <tr>
                              <th style={{ width: 45, textAlign: "center" }}>
                                #
                              </th>
                              <th>Tên gia vị từ kho trường</th>
                              {showQuantities && (
                                <th className={styles.detailQuantityCell}>
                                  {quantityHeading}
                                </th>
                              )}
                            </tr>
                          </thead>
                          <tbody>
                            {resolvedSeas.map((s, idx) => (
                              <tr key={s.id || idx}>
                                <td
                                  style={{
                                    textAlign: "center",
                                    color: "#64748b",
                                  }}
                                >
                                  {idx + 1}
                                </td>
                                <td>
                                  <strong style={{ color: "#0f172a" }}>
                                    {s.name}
                                  </strong>
                                </td>
                                {showQuantities && (
                                  <td className={styles.detailQuantityCell}>
                                    <span
                                      className={styles.detailPortionBadgeBrown}
                                    >
                                      {formatSmallQuantity(
                                        s.portionQty,
                                        s.unit || "g",
                                      )}
                                    </span>
                                  </td>
                                )}
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    ) : (
                      <div className={styles.detailEmptyText}>
                        Món ăn chưa cài đặt gia vị kho đi kèm. Có thể bấm "Chỉnh
                        sửa" để thêm gia vị từ kho.
                      </div>
                    )}
                  </div>

                  {viewingDish?.hasVersions && (
                    <DishVersionHistory dishId={viewingDish.id} />
                  )}
                </div>

                {/* Footer chi tiết */}
                <div className={styles.detailModalFooter}>
                  {dishLockMessage(viewingDish) && (
                    <span className={styles.detailLockNote} role="status">
                      {dishLockMessage(viewingDish)}
                    </span>
                  )}
                  <button
                    type="button"
                    className={styles.detailFooterEditBtn}
                    disabled={Boolean(viewingDish?.editLock?.locked)}
                    title={dishLockMessage(viewingDish) || undefined}
                    onClick={() => {
                      const target = viewingDish
                      setViewingDish(null)
                      openEdit(target)
                    }}
                  >
                    <Pencil size={15} />
                    <span>Chỉnh sửa món ăn</span>
                  </button>
                </div>
              </div>
            </div>
          )
        })()}

      {/* Popup Modal Chọn nguyên liệu chuẩn theo phân loại & NCC */}
      <IngredientPickerModal
        providedIngredients={providedIngredients}
        isOpen={pickerOpen}
        onClose={() => setPickerOpen(false)}
        selectedIngredientIds={selectedIngredientIds}
        onToggleIngredient={handleToggleIngredient}
        dishContextName={
          form.name.trim() || (editingDish ? editingDish.name : "Món ăn mới")
        }
      />

      {/* Modal Xác nhận xóa */}
      {deletingDish && (
        <div className={styles.confirmOverlay}>
          <div className={styles.confirmBox}>
            <h3 className={styles.confirmTitle}>Xác nhận xóa món ăn</h3>
            <p className={styles.confirmMsg}>
              Bạn có chắc chắn muốn xóa món{" "}
              <strong>"{deletingDish.name}"</strong> khỏi danh sách món ăn? Thao
              tác này sẽ không thể hoàn tác.
            </p>
            <div className={styles.confirmActions}>
              <InlineError messages={catalogError} />
              <button
                type="button"
                className={styles.confirmCancel}
                onClick={() => setDeletingDish(null)}
              >
                Hủy
              </button>
              <button
                type="button"
                className={styles.confirmDelete}
                disabled={saving}
                onClick={handleDeleteConfirm}
              >
                Xóa món
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Xem danh sách nhóm món ăn quy chuẩn từ Database */}
      <DishCategoryModal
        isOpen={isCategoryModalOpen}
        onClose={() => setIsCategoryModalOpen(false)}
        categories={categoryOptions}
        dishCounts={dishCounts}
        onChanged={async () => {
          const data = await loadDishCatalogData()
          setCategoryOptions(data.categories)
          setCatalog(data.items)
          setActiveCat(current =>
            data.categories.some(option => option.key === current) ||
            current === "ALL" ||
            current === "UNCLASSIFIED"
              ? current
              : "ALL",
          )
        }}
      />
      <Snackbar
        open={Boolean(saveToast)}
        autoHideDuration={4000}
        onClose={() => setSaveToast("")}
        anchorOrigin={{ vertical: "bottom", horizontal: "center" }}
      >
        <Alert
          onClose={() => setSaveToast("")}
          severity="success"
          variant="filled"
        >
          {saveToast}
        </Alert>
      </Snackbar>
    </div>
  )
}
