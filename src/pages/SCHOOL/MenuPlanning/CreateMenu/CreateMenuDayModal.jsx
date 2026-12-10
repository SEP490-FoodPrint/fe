import InlineError from "src/components/InlineError"
import { formatSmallQuantity, sumDecimals } from "src/utils/quantity"
import { dishForGrades } from "src/services/DishService"
import React, { useState, useMemo, useEffect, useCallback, useRef } from "react"
import {
  X,
  Search,
  Plus,
  Check,
  Utensils,
  Coffee,
  Sparkles,
  Trash2,
  AlertCircle,
  AlertTriangle,
  ShieldCheck,
  ChevronDown,
  ChevronUp,
  Filter,
} from "lucide-react"
import styles from "./CreateMenuDayModal.module.scss"
import {
  loadDishCatalogData,
  loadRecipeOptions,
  dishIngredientIds,
  dishCategoryKey,
  dishSchoolMealCodes,
} from "src/services/DishService"
import MenuService, { inspectMenuMealSelection } from "src/services/MenuService"
import { mealLabel, orderMealCodes } from "src/utils/schoolMeals"
import MenuRevisionNotice from "../component/MenuRevisionNotice"

export const renderCategoryBadge = (dish) => {
  const cat = dishCategoryKey(dish)
  const badgeStyles = {
    MAIN_DISH: styles.badgeMain,
    SOUP: styles.badgeSoup,
    VEGETABLE: styles.badgeVeg,
    RICE_STARCH: styles.badgeRice,
    DESSERT: styles.badgeAfternoon,
  }
  return (
    <span className={badgeStyles[cat] || styles.badgeMain}>
      {dish.categoryLabel || "Chưa phân nhóm"}
    </span>
  )
}

export default function CreateMenuDayModal({
  isOpen,
  gradeIds,
  onClose,
  dayData,
  dayMenu,
  initialMealType = "",
  schoolMeals = [],
  activeMeals = [],
  onSaveDay,
  submitText = "Cập nhật",
  revisionRequested = false,
  revisionReview = null,
  revisionLoading = false,
  revisionError = "",
  onRetryRevision,
}) {
  const mealCodes = useMemo(() => {
    return orderMealCodes(
      [
        ...activeMeals.map((m) => m.code),
        ...(dayMenu?.mealOrder || []),
        ...Object.keys(dayMenu?.meals || {}),
        initialMealType,
      ].filter(Boolean),
      schoolMeals,
    )
  }, [activeMeals, dayMenu, initialMealType, schoolMeals])

  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState("")
  const saveLock = useRef(false)
  const [selectedMealType, setSelectedMealType] = useState(
    initialMealType || ""
  )

  // Local state món ăn của ngày đang chỉnh sửa theo mã bữa
  const [dishesByMeal, setDishesByMeal] = useState({})
  const [seasoningsByMeal, setSeasoningsByMeal] = useState({})
  const [recipeLoading, setRecipeLoading] = useState(false)
  const [allergyLoading, setAllergyLoading] = useState(false)
  const [allergyIssuesByMeal, setAllergyIssuesByMeal] = useState({})
  // Nguyên liệu trong danh mục món trùng dị ứng đã khai của các khối đang chọn (kiểm tra theo TÊN ở BE),
  // để cảnh báo ngay cả món chưa được chọn vào bữa.
  const [catalogConflicts, setCatalogConflicts] = useState([])
  const [edited, setEdited] = useState(false)
  const [recipeOptions, setRecipeOptions] = useState([])
  const [dishCatalog, setDishCatalog] = useState([])
  const [categoryOptions, setCategoryOptions] = useState([])
  const DISH_CATEGORIES = useMemo(() => [
    { key: "ALL", label: "Tất cả loại món" },
    ...categoryOptions,
    { key: "UNCLASSIFIED", label: "Chưa phân nhóm" },
  ], [categoryOptions])

  // Quản lý món ăn thay thế cho học sinh dị ứng theo từng ca ăn
  const [substitutesByMeal, setSubstitutesByMeal] = useState({})

  // Chế độ chọn món riêng thay thế cho học sinh dị ứng ở cột bên phải
  const [selectingSubstituteFor, setSelectingSubstituteFor] = useState(null)

  // Kết quả kiểm tra dị ứng tự động cho từng ca ăn
  const [allergiesByMeal, setAllergiesByMeal] = useState({})

  // Gia vị theo suất của cả ngày: cộng dồn các bữa theo cùng gia vị và đơn vị.
  // Cộng thập phân chính xác (không cộng số thực, tránh 0.1 + 0.2 = 0.30000000000000004); chỉ để hiển thị.
  const seasonings = useMemo(() => {
    const merged = new Map()
    for (const code of mealCodes) {
      for (const item of seasoningsByMeal[code] || []) {
        const unit = item.unit || "g"
        const key = `${item.ingredientEntryId || item.id || item.name}:${unit}`
        const existing = merged.get(key)
        if (!existing) {
          merged.set(key, { ...item, unit })
        } else {
          const total = sumDecimals([existing.portionQty, item.portionQty])
          if (total != null) existing.portionQty = total
        }
      }
    }
    return [...merged.values()]
  }, [seasoningsByMeal, mealCodes])

  // Search & filter món ăn từ kho
  const [searchKeyword, setSearchKeyword] = useState("")
  const [selectedCategories, setSelectedCategories] = useState([])
  const [isCatDropdownOpen, setIsCatDropdownOpen] = useState(false)
  const [categoryKeyword, setCategoryKeyword] = useState("")
  const catDropdownRef = useRef(null)

  const visibleCategories = useMemo(() => {
    const keyword = categoryKeyword.trim().toLowerCase()
    return DISH_CATEGORIES.filter((cat) => cat.label.toLowerCase().includes(keyword))
  }, [DISH_CATEGORIES, categoryKeyword])

  const categoryTriggerLabel = useMemo(() => {
    if (!selectedCategories.length) return "Loại món ăn"
    if (selectedCategories.length === 1) {
      return DISH_CATEGORIES.find((c) => c.key === selectedCategories[0])?.label || "Loại món ăn"
    }
    return `${selectedCategories.length} loại món`
  }, [selectedCategories, DISH_CATEGORIES])

  const toggleCategory = (key) => {
    setSelectedCategories((prev) => prev.includes(key) ? prev.filter((item) => item !== key) : [...prev, key])
  }

  // Đóng dropdown phân loại khi click ra ngoài
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (
        catDropdownRef.current &&
        !catDropdownRef.current.contains(e.target)
      ) {
        setIsCatDropdownOpen(false)
      }
    }
    if (isCatDropdownOpen) {
      document.addEventListener("mousedown", handleClickOutside)
    }
    return () => {
      document.removeEventListener("mousedown", handleClickOutside)
    }
  }, [isCatDropdownOpen])

  // Trạng thái thu gọn (collapsible) ở cột preview bên trái
  const [collapsedMeals, setCollapsedMeals] = useState({})
  const [isSeasoningCollapsed, setIsSeasoningCollapsed] = useState(false)

  // Đồng bộ dữ liệu khi modal mở ra
  useEffect(() => {
    if (isOpen) {
      const targetInitial = mealCodes.includes(initialMealType)
        ? initialMealType
        : (mealCodes[0] || "")
      setSelectedMealType(targetInitial)

      const initialDishes = Object.fromEntries(
        mealCodes.map((code) => [
          code,
          Array.isArray(dayMenu?.[code])
            ? [...dayMenu[code]]
            : Array.isArray(dayMenu?.meals?.[code]?.dishes)
              ? [...dayMenu.meals[code].dishes]
              : [],
        ]),
      )
      setDishesByMeal(initialDishes)
      setEdited(false)
      setSaveError("")

      const firstMealCode = mealCodes[0]
      const initialSeasonings = Object.fromEntries(
        mealCodes.map((code) => [
          code,
          dayMenu?.seasoningsByMeal?.[code] ||
            (code === firstMealCode && !dayMenu?.seasoningsByMeal ? dayMenu?.seasonings || [] : []),
        ]),
      )
      setSeasoningsByMeal(initialSeasonings)

      // Khởi tạo món thay thế nếu có sẵn trong dayMenu
      const existingSubs = Object.fromEntries(
        mealCodes.map((code) => [code, { ...(dayMenu?.substitutesByMeal?.[code] || {}) }]),
      )
      if (dayMenu?.substituteDish) {
        const targetMeal = initialMealType || mealCodes[0] || ""
        const conflictDish = (initialDishes[targetMeal] || []).find(
          (d) => (d.dishId || d.id) === dayMenu.substituteDish.substituteForDishId
        )
        if (conflictDish) {
          existingSubs[targetMeal] = {
            ...existingSubs[targetMeal],
            [conflictDish.dishId || conflictDish.id]: dayMenu.substituteDish,
          }
        }
      }
      setSubstitutesByMeal(existingSubs)
      setSelectingSubstituteFor(null)

      setSearchKeyword("")
      setSelectedCategories([])
      setIsCatDropdownOpen(false)
    }
  }, [isOpen, dayMenu, initialMealType, mealCodes])

  // Tải danh mục món ăn & kho gia vị
  useEffect(() => {
    if (!isOpen) return
    let active = true
    setRecipeLoading(true)
    Promise.all([loadDishCatalogData(), loadRecipeOptions()])
      .then(([data, options]) => {
        if (active) {
          setDishCatalog(data.items.map((dish) => dishForGrades(dish, gradeIds)))
          setCategoryOptions(data.categories)
          setRecipeOptions(options || [])
        }
      })
      .catch((e) => {
        console.warn("Không tải được kho món ăn:", e)
      })
      .finally(() => {
        if (active) setRecipeLoading(false)
      })
    return () => {
      active = false
    }
  }, [isOpen, gradeIds])

  // Kiểm tra dị ứng độc lập với việc tổng hợp định lượng công thức.
  useEffect(() => {
    if (!isOpen) return
    let active = true
    setAllergyLoading(true)

    const inspect = (type, list) => inspectMenuMealSelection({
      dishes: [
        ...list,
        ...Object.values(substitutesByMeal[type] || {}),
      ],
      seasonings: seasoningsByMeal[type] || [],
      gradeIds,
      gradeSnapshots: Object.fromEntries(Object.entries(dayMenu?.gradeSnapshots || {}).map(([gradeId, meals]) => [gradeId, meals[type]])),
      refreshRecipe: edited,
    })

    Promise.all(
      mealCodes.map((type) =>
        inspect(type, dishesByMeal[type] || []).then((result) => [type, result]),
      ),
    )
      .then((entries) => {
        if (active) {
          setAllergiesByMeal(Object.fromEntries(entries.map(([code, r]) => [code, r.allergies])))
          setAllergyIssuesByMeal(Object.fromEntries(entries.map(([code, r]) => [code, r.issues])))
          setSeasoningsByMeal(Object.fromEntries(entries.map(([code, r]) => [code, r.seasonings])))
        }
      })
      .catch((error) => {
        if (active) setAllergyIssuesByMeal({
          [mealCodes[0] || "GENERAL"]: [`Chưa kiểm tra được dị ứng: ${error.message || "Vui lòng thử lại."}`],
        })
      })
      .finally(() => {
        if (active) setAllergyLoading(false)
      })

    return () => {
      active = false
    }
  }, [isOpen, edited, dishesByMeal, substitutesByMeal, gradeIds, dayMenu?.gradeSnapshots, mealCodes])

  // Các nguyên liệu gây dị ứng mà món `dish` đang chứa: theo kết quả kiểm tra của bữa và theo danh mục món.
  const allergenConflictsOf = useCallback(
    (dish, mealType) => {
      const ids = dishIngredientIds(dish)
      const found = new Map()
      for (const conflict of [
        ...(allergiesByMeal[mealType]?.conflicts || []),
        ...catalogConflicts,
      ])
        if (ids.includes(conflict.ingredientId) && !found.has(conflict.ingredientId))
          found.set(conflict.ingredientId, conflict)
      return [...found.values()]
    },
    [allergiesByMeal, catalogConflicts],
  )

  const getDishAllergyConflict = useCallback(
    (dish, mealType) => {
      const ids = dishIngredientIds(dish)
      return (
        (allergiesByMeal[mealType]?.conflicts || []).find((conflict) =>
          ids.includes(conflict.ingredientId)
        ) || null
      )
    },
    [allergiesByMeal]
  )

  // Chỉ hiện món thuộc bữa đang chọn theo danh sách schoolMeals từ API.
  const mealCatalog = useMemo(
    () =>
      dishCatalog.filter((dish) =>
        selectedMealType ? dishSchoolMealCodes(dish).includes(selectedMealType) : false,
      ),
    [dishCatalog, selectedMealType]
  )
  // Kiểm tra dị ứng cả danh mục món của bữa đang chọn một lần để gắn nhãn cảnh báo cho từng món.
  useEffect(() => {
    if (!isOpen) return undefined
    const ids = [...new Set(mealCatalog.flatMap((dish) => dishIngredientIds(dish)))]
    if (!ids.length) {
      setCatalogConflicts([])
      return undefined
    }
    let active = true
    MenuService.checkAllergies(ids, gradeIds)
      .then((result) => {
        if (active) setCatalogConflicts(result?.data?.conflicts || [])
      })
      .catch(() => {
        if (active) setCatalogConflicts([])
      })
    return () => {
      active = false
    }
  }, [isOpen, mealCatalog, gradeIds])

  const unclassifiedMealCount = useMemo(
    () => dishCatalog.filter((dish) => dishSchoolMealCodes(dish).length === 0).length,
    [dishCatalog]
  )

  // Đếm số lượng món theo từng phân loại (trong bữa đang chọn)
  const categoryCounts = useMemo(() => {
    const counts = Object.fromEntries(DISH_CATEGORIES.map(option => [option.key, 0]))
    counts.ALL = mealCatalog.length
    mealCatalog.forEach((dish) => {
      const cat = dishCategoryKey(dish)
      if (counts[cat] !== undefined) {
        counts[cat]++
      } else {
        counts.UNCLASSIFIED++
      }
    })
    return counts
  }, [mealCatalog, DISH_CATEGORIES])

  // Lọc danh mục món ăn theo từ khóa, phân loại và chế độ chọn món thay thế dị ứng
  const filteredCatalog = useMemo(() => {
    return mealCatalog.filter((dish) => {
      // Khi đang chọn món riêng thay thế cho học sinh dị ứng:
      // Hiển thị tất cả món, nhưng loại trừ chính món đang bị dị ứng cần thay thế
      if (selectingSubstituteFor?.dish) {
        const conflictedDishId =
          selectingSubstituteFor.dish.dishId || selectingSubstituteFor.dish.id
        if (dish.id === conflictedDishId) {
          return false
        }
      }

      if (selectedCategories.length && !selectedCategories.includes(dishCategoryKey(dish))) {
        return false
      }
      if (searchKeyword.trim()) {
        const kw = searchKeyword.trim().toLowerCase()
        const matchName = (dish.name || "").toLowerCase().includes(kw)
        const matchMain = (dish.mainIngredient || "")
          .toLowerCase()
          .includes(kw)
        const matchSupplier = (dish.supplierName || "")
          .toLowerCase()
          .includes(kw)
        if (!matchName && !matchMain && !matchSupplier) return false
      }
      return true
    })
  }, [mealCatalog, selectedCategories, searchKeyword, selectingSubstituteFor])

  // Set các món đã chọn trong ca hiện tại
  const currentMealDishes = dishesByMeal[selectedMealType] || []
  const selectedDishIds = useMemo(() => {
    return new Set(currentMealDishes.map((d) => d.dishId || d.id || d.name))
  }, [currentMealDishes])

  // Thao tác thêm/bỏ món vào ca ăn
  const handleToggleDish = useCallback(
    (dish) => {
      setEdited(true)
      setDishesByMeal((prevMap) => {
        const prev = prevMap[selectedMealType] || []
        const exists = prev.some(
          (d) => (d.dishId || d.id || d.name) === dish.id
        )
        if (exists) {
          setSubstitutesByMeal((prevSubs) => {
            const copy = { ...prevSubs }
            if (copy[selectedMealType]?.[dish.id]) {
              const mealSubs = { ...copy[selectedMealType] }
              delete mealSubs[dish.id]
              copy[selectedMealType] = mealSubs
            }
            return copy
          })
          return {
            ...prevMap,
            [selectedMealType]: prev.filter(
              (d) => (d.dishId || d.id || d.name) !== dish.id
            ),
          }
        } else {
          const newDish = {
            id: `dish-picked-${Date.now()}-${Math.random()
              .toString(36)
              .slice(2, 6)}`,
            dishId: dish.id,
            name: dish.name,
            category: dish.category,
            categoryLabel: dish.categoryLabel,
            mainIngredient: dish.mainIngredient || dish.name,
            supplierName: dish.supplierName || "",
            supplierBadge: dish.supplierBadge || "",
            ingredientStandards: dish.ingredientStandards || [],
            ingredientIds: dishIngredientIds(dish),
            lines: dish.lines || [],
            gradeRecipes: dish.gradeRecipes,
            seasonings: dish.seasonings || [],
          }
          return {
            ...prevMap,
            [selectedMealType]: [...prev, newDish],
          }
        }
      })
    },
    [selectedMealType]
  )

  // Xóa món trực tiếp từ cột Preview
  const handleRemoveDishFromPreview = useCallback((mealType, dishId) => {
    setEdited(true)
    setDishesByMeal((prevMap) => ({
      ...prevMap,
      [mealType]: (prevMap[mealType] || []).filter(
        (d) => d.id !== dishId && d.dishId !== dishId
      ),
    }))
    // Dọn dẹp món thay thế nếu có
    setSubstitutesByMeal((prev) => {
      const copy = { ...prev }
      if (copy[mealType]?.[dishId]) {
        const mealSubs = { ...copy[mealType] }
        delete mealSubs[dishId]
        copy[mealType] = mealSubs
      }
      return copy
    })
    // Hủy chế độ chọn món thay thế nếu đang chọn cho chính món bị xóa
    setSelectingSubstituteFor((curr) => {
      if (curr && (curr.dish?.id === dishId || curr.dish?.dishId === dishId)) {
        return null
      }
      return curr
    })
  }, [])

  // Bắt đầu chọn món riêng thay thế ở cột bên phải
  const handleStartSelectSubstitute = (dish, conflict, mealType) => {
    setSelectedMealType(mealType)
    setSelectingSubstituteFor({
      dish,
      conflict,
      mealType,
    })
  }

  // Hủy chế độ chọn món riêng thay thế
  const handleCancelSelectSubstitute = () => {
    setSelectingSubstituteFor(null)
  }

  // Chọn món riêng thay thế từ danh sách món ở cột bên phải
  const handleSelectSubstituteFromRightColumn = (chosenDish) => {
    if (!selectingSubstituteFor || !chosenDish) return
    const { dish, conflict, mealType } = selectingSubstituteFor
    // Món thay thế không được chứa nguyên liệu mà học sinh dị ứng (của món gốc hay của món khác trong bữa).
    const carried = allergenConflictsOf(chosenDish, mealType)
    if (carried.length) {
      setSaveError(
        `Món “${chosenDish.name}” vẫn chứa ${carried.map((item) => item.ingredientName).join(", ")} mà học sinh dị ứng. Vui lòng chọn món khác để thay thế.`,
      )
      return
    }
    setSaveError("")

    setEdited(true)
    const dishKey = dish.dishId || dish.id

    setSubstitutesByMeal((prev) => ({
      ...prev,
      [mealType]: {
        ...prev[mealType],
        [dishKey]: {
          id: `sub-${chosenDish.id}-${Date.now()}`,
          dishId: chosenDish.id,
          name: chosenDish.name,
          categoryLabel: chosenDish.categoryLabel,
          category: chosenDish.category,
          mainIngredient: chosenDish.mainIngredient || chosenDish.name,
          ingredientStandards: chosenDish.ingredientStandards || [],
          ingredientIds: dishIngredientIds(chosenDish),
          lines: chosenDish.lines || [],
          seasonings: chosenDish.seasonings || [],
          isSubstitute: true,
          substituteForDishId: dishKey,
          substituteForName: dish.name,
          allergenName: conflict?.ingredientName || "Dị ứng",
          avoidedIngredientEntryIds: (
            allergiesByMeal[mealType]?.conflicts || []
          )
            .filter((c) => dishIngredientIds(dish).includes(c.ingredientId))
            .map(
              (c) =>
                recipeOptions.find((o) => o.ingredientId === c.ingredientId)?.id
            )
            .filter(Boolean),
        },
      },
    }))

    // Hoàn tất chọn món riêng: quay lại màn hình chọn món thường
    setSelectingSubstituteFor(null)
  }

  // Bỏ món riêng thay thế
  const handleRemoveSubstitute = (mealType, dishId) => {
    setEdited(true)
    setSubstitutesByMeal((prev) => {
      const copy = { ...prev }
      if (copy[mealType]?.[dishId]) {
        const mealSubs = { ...copy[mealType] }
        delete mealSubs[dishId]
        copy[mealType] = mealSubs
      }
      return copy
    })
  }

  // Xây dựng danh sách nhóm suất ăn (Portion Groups) tự động theo chuẩn Backend
  // Giữ lại các nhóm suất riêng chỉ kiêng món (bớt món, không có món thay thế) đã lưu trước đó.
  const keptAvoidanceGroups = (mealType, regularDishIds) => {
    const stored = dayMenu?.portionGroupsByMeal?.[mealType] || []
    const storedDefault = stored.find((g) => g.isDefault)
    if (!storedDefault) return []
    const defaultIds = new Set(storedDefault.dishIds || [])
    const current = new Set(regularDishIds)
    return stored
      .filter((g) => !g.isDefault)
      .filter((g) => (g.dishIds || []).every((id) => defaultIds.has(id)))
      .map((g) => {
        const groupIds = new Set(g.dishIds || [])
        const excluded = [...defaultIds].filter((id) => !groupIds.has(id) && current.has(id))
        return {
          id: g.id,
          name: g.name,
          isDefault: false,
          dishIds: regularDishIds.filter((id) => !excluded.includes(id)),
          avoidedIngredientEntryIds: g.avoidedIngredientEntryIds || [],
          excludedCount: excluded.length,
        }
      })
      // Món bị kiêng đã bị xoá khỏi bữa thì nhóm trùng suất thường, bỏ đi.
      .filter((g) => g.excludedCount > 0 && g.dishIds.length > 0)
      .map(({ excludedCount, ...g }) => g)
  }

  const buildPortionGroupsForMeal = (mealDishes, mealSubsMap, mealType) => {
    const subs = Object.values(mealSubsMap || {})
    const regularDishes = mealDishes.filter(
      (d) => !subs.some((s) => s.dishId === d.dishId)
    )
    const regularDishIds = regularDishes.map((d) => d.dishId || d.id)
    const kept = keptAvoidanceGroups(mealType, regularDishIds)

    if (subs.length === 0) {
      return [
        {
          name: "Suất ăn thường tiêu chuẩn",
          isDefault: true,
          dishIds: regularDishIds,
          avoidedIngredientEntryIds: [],
        },
        ...kept,
      ]
    }

    const groups = [
      {
        name: "Suất ăn thường tiêu chuẩn",
        isDefault: true,
        dishIds: regularDishIds,
        avoidedIngredientEntryIds: [],
      },
    ]

    subs.forEach((sub, idx) => {
      const allergyDishIds = regularDishes
        .filter(
          (d) =>
            d.id !== sub.substituteForDishId &&
            d.dishId !== sub.substituteForDishId
        )
        .map((d) => d.dishId || d.id)

      if (sub.dishId || sub.id) {
        allergyDishIds.push(sub.dishId || sub.id)
      }

      const avoided = sub.avoidedIngredientEntryIds || []

      groups.push({
        name: `Suất riêng (Dị ứng ${sub.allergenName || `nhóm ${idx + 1}`})`,
        isDefault: false,
        dishIds: allergyDishIds,
        avoidedIngredientEntryIds: avoided,
      })
    })

    const usedNames = new Set(groups.map((g) => g.name))
    return [...groups, ...kept.filter((g) => !usedNames.has(g.name))]
  }

  // Lưu và cập nhật về ngày
  const handleSaveAndClose = async () => {
    if (saveLock.current || dayMenu?.canEdit === false || dayMenu?.approvalStatus === "APPROVED") return
    saveLock.current = true
    setSaving(true)
    setSaveError("")
    try {
    // Tổng hợp món ăn theo từng bữa: bao gồm món thường và các món riêng thay thế
    const allDishesByMeal = {}
    for (const mealType of mealCodes) {
      const merged = [...(dishesByMeal[mealType] || [])]
      Object.values(substitutesByMeal[mealType] || {}).forEach((sub) => {
        if (
          sub &&
          !merged.some(
            (d) => (d.dishId || d.id) === (sub.dishId || sub.id)
          )
        ) {
          merged.push(sub)
        }
      })
      allDishesByMeal[mealType] = merged
    }

    const portionGroupsByMeal = !edited && dayMenu?.portionGroupsByMeal
      ? { ...dayMenu.portionGroupsByMeal }
      : Object.fromEntries(
          mealCodes.map((mealType) => [
            mealType,
            buildPortionGroupsForMeal(dishesByMeal[mealType] || [], substitutesByMeal[mealType], mealType),
          ]),
        )

    let firstSubstitute = null
    for (const mealType of mealCodes) {
      const candidate = Object.values(substitutesByMeal[mealType] || {})[0]
      if (candidate) {
        firstSubstitute = candidate
        break
      }
    }

    for (const mealType of mealCodes) {
      const groupsForMeal = portionGroupsByMeal[mealType] || []
      const usedIds = new Set(groupsForMeal.map(group => group.id).filter(Boolean))
      portionGroupsByMeal[mealType] = groupsForMeal.map(group => {
        if (group.id) return group
        const previous = dayMenu?.portionGroupsByMeal?.[mealType]?.find(old =>
          !usedIds.has(old.id) &&
          old.isDefault === group.isDefault &&
          JSON.stringify([...old.avoidedIngredientEntryIds].sort()) === JSON.stringify([...group.avoidedIngredientEntryIds].sort()))
        if (!previous?.id) return group
        usedIds.add(previous.id)
        return { ...group, id: previous.id, name: previous.name }
      })
    }

    if (!onSaveDay) throw new Error("Chưa có thao tác lưu thực đơn.")
    await onSaveDay({
        dateISO: dayData?.dateISO,
        ...allDishesByMeal,
        mealOrder: mealCodes,
        seasonings: seasoningsByMeal[mealCodes[0]] || [],
        seasoningsByMeal,
        useDishRecipes: edited || Boolean(dayMenu?.useDishRecipes),
        ...(!edited && dayMenu?.persistedMeals ? { persistedMeals: dayMenu.persistedMeals } : {}),
        portionGroupsByMeal,
        substituteDish: firstSubstitute,
        substitutesByMeal,
      })
    onClose()
    } catch (error) {
      setSaveError(error?.message || "Không thể lưu thực đơn. Vui lòng thử lại.")
    } finally {
      saveLock.current = false
      setSaving(false)
    }
  }

  // Đánh giá trạng thái dị ứng tổng quát cho ngày
  const hasAnyAllergyConflict = useMemo(
    () => mealCodes.some((code) => (allergiesByMeal[code]?.conflicts || []).length > 0),
    [allergiesByMeal, mealCodes]
  )

  // Xung đột đã có món riêng thay thế: mọi món chứa nguyên liệu dị ứng đều đã được chọn món thay (suất thường
  // vẫn giữ món gốc nên xung đột vẫn được báo, nhưng không còn cần cảnh báo). Món thay thế vẫn chứa nguyên liệu
  // dị ứng, hoặc nguyên liệu nằm ngoài món (ví dụ gia vị) thì vẫn là xung đột chưa xử lý.
  // Mỗi xung đột chưa xử lý là một câu nói rõ món nào chứa nguyên liệu nào và lớp nào bị ảnh hưởng.
  const unresolvedAllergyMessages = useMemo(() => {
    const messages = []
    for (const code of mealCodes) {
      const prefix = mealCodes.length > 1 ? `${mealLabel(code, schoolMeals)}: ` : ""
      for (const conflict of allergiesByMeal[code]?.conflicts || []) {
        const classes = (conflict.affectedClasses || []).map((row) => row.className).filter(Boolean).join(", ")
        const who = classes ? ` (lớp ${classes})` : ""
        const carriers = (dishesByMeal[code] || []).filter((dish) =>
          dishIngredientIds(dish).includes(conflict.ingredientId),
        )
        // Món thay thế vẫn chứa nguyên liệu dị ứng (kể cả nguyên liệu khác mã nhưng cũng bị dị ứng) thì chưa xử lý được.
        const badSubstitutes = Object.values(substitutesByMeal[code] || {}).filter((sub) =>
          dishIngredientIds(sub).includes(conflict.ingredientId),
        )
        if (badSubstitutes.length) {
          for (const sub of badSubstitutes)
            messages.push(
              `${prefix}Món thay thế “${sub.name}” vẫn chứa ${conflict.ingredientName}${who}. Hãy chọn món thay thế khác không chứa nguyên liệu này.`,
            )
          continue
        }
        if (!carriers.length) {
          messages.push(
            `${prefix}${conflict.ingredientName}${who} nằm ở gia vị hoặc nguyên liệu chung của bữa, chưa có món riêng thay thế. Kiểm tra lại gia vị của bữa.`,
          )
          continue
        }
        for (const dish of carriers)
          if (!substitutesByMeal[code]?.[dish.dishId || dish.id])
            messages.push(
              `${prefix}Món “${dish.name}” chứa ${conflict.ingredientName}${who}. Hãy chọn món riêng thay thế ở cột bên trái.`,
            )
      }
    }
    return [...new Set(messages)]
  }, [allergiesByMeal, dishesByMeal, substitutesByMeal, mealCodes, schoolMeals])
  const hasUnresolvedAllergyConflict = unresolvedAllergyMessages.length > 0

  const allergyIssues = mealCodes.flatMap((code) =>
    (allergyIssuesByMeal[code] || []).map((message) => `${mealLabel(code, schoolMeals)}: ${message}`),
  )
  const hasSelectedDishes = mealCodes.some((code) => (dishesByMeal[code] || []).length > 0)

  if (!isOpen) return null

  return (
    <div className={styles.modalOverlay} role="dialog" aria-modal="true">
      <div className={styles.modalContainer}>
        {/* Modal Header */}
        <div className={styles.modalHeader}>
          <div className={styles.headerTitleWrap}>
            <div className={styles.dayBadge}>
              {dayData?.dayLabel || "Thứ Hai"}
            </div>
            <h2 className={styles.headerTitle}>
              Thực đơn ngày {dayData?.dateVN || "Chưa chọn ngày"}
            </h2>
          </div>
          <button
            type="button"
            className={styles.closeBtn}
            onClick={onClose}
            disabled={saving}
            aria-label="Đóng cửa sổ"
          >
            <X size={20} />
          </button>
        </div>

        {revisionRequested && (
          <MenuRevisionNotice review={revisionReview} loading={revisionLoading} error={revisionError} onRetry={onRetryRevision} compact />
        )}

        {/* Modal Body: 50/50 Split View */}
        <div className={styles.modalBody}>
          {/* ========================================================
              CỘT TRÁI (50%): TỔNG QUÁT HÔM ĐÓ
              ======================================================== */}
          <div className={styles.previewColumn}>

            <div className={styles.previewScrollArea}>
              {mealCodes.map((mealCode, mealIdx) => {
                const mealDishes = dishesByMeal[mealCode] || []
                const isCollapsed = !!collapsedMeals[mealCode]
                const isPrimaryTone = mealIdx % 2 === 0
                const MealIcon = isPrimaryTone ? Utensils : Coffee
                const label = mealLabel(mealCode, schoolMeals, dayMenu?.mealNames?.[mealCode])

                return (
                  <div key={mealCode} className={styles.previewMealCard}>
                    <div
                      className={`${styles.mealBanner} ${isPrimaryTone ? styles.lunchBanner : styles.afternoonBanner}`}
                      onClick={() => setCollapsedMeals((prev) => ({ ...prev, [mealCode]: !prev[mealCode] }))}
                      title={`Bấm để sổ lên / sổ xuống ${label.toLowerCase()}`}
                    >
                      <div className={styles.bannerLeft}>
                        <MealIcon size={13} className={isPrimaryTone ? styles.lunchBannerIcon : styles.afternoonBannerIcon} />
                        <span className={styles.bannerText}>{label.toUpperCase()}</span>
                      </div>
                      <div className={styles.bannerRight}>
                        <span className={styles.dishesCountBadge}>
                          {mealDishes.length} món
                        </span>
                        <button
                          type="button"
                          className={styles.bannerCollapseBtn}
                          aria-label={isCollapsed ? "Mở rộng" : "Thu gọn"}
                        >
                          {isCollapsed ? (
                            <ChevronDown size={14} />
                          ) : (
                            <ChevronUp size={14} />
                          )}
                        </button>
                      </div>
                    </div>

                    {!isCollapsed && (
                      <div className={styles.previewDishesList}>
                        {mealDishes.length === 0 ? (
                          <div className={styles.emptyNotice}>
                            <span>
                              Chưa có món ({label}). Chọn món từ danh sách bên phải để thêm.
                            </span>
                          </div>
                        ) : (
                          mealDishes.map((dish) => {
                            const dishKey = dish.dishId || dish.id
                            const conflict = getDishAllergyConflict(dish, mealCode)
                            const substitute = substitutesByMeal[mealCode]?.[dishKey]
                            const affectedCount =
                              conflict?.affectedClasses?.reduce(
                                (acc, c) => acc + c.count,
                                0
                              ) || 0

                            return (
                              <div key={dish.id} className="flex flex-col">
                                <div className={styles.previewDishItem}>
                                  <div className={styles.dishInfoLeft}>
                                    <span className={isPrimaryTone ? styles.dishBulletLunch : styles.dishBulletAfternoon} />
                                    <span
                                      className={styles.dishName}
                                      title={dish.name}
                                    >
                                      {dish.name}
                                    </span>
                                    {substitute && (
                                      <span
                                        className={styles.regularBadge}
                                        title="Món này giữ nguyên cho học sinh không dị ứng"
                                      >
                                        Suất thường
                                      </span>
                                    )}
                                    {renderCategoryBadge(dish)}
                                  </div>
                                  <div className={styles.dishInfoRight}>
                                    <button
                                      type="button"
                                      className={styles.removeIconBtn}
                                      onClick={() =>
                                        handleRemoveDishFromPreview(
                                          mealCode,
                                          dish.id
                                        )
                                      }
                                      title={`Xóa ${dish.name} khỏi ${label.toLowerCase()}`}
                                    >
                                      <Trash2 size={13} />
                                    </button>
                                  </div>
                                </div>

                                {conflict && (
                                  <div className={styles.dishAllergyRow}>
                                    <span className={styles.dishAllergyBadge}>
                                      <AlertTriangle size={12} />
                                      <span>
                                        Dị ứng: {conflict.ingredientName} (
                                        {affectedCount} HS)
                                      </span>
                                    </span>
                                    {(() => {
                                      const isCurrentTarget =
                                        selectingSubstituteFor &&
                                        selectingSubstituteFor.mealType === mealCode &&
                                        (selectingSubstituteFor.dish?.dishId === dishKey ||
                                          selectingSubstituteFor.dish?.id === dishKey)

                                      return (
                                        <button
                                          type="button"
                                          className={`${styles.dishSubstituteActionBtn} ${
                                            isCurrentTarget
                                              ? styles.dishSubstituteActionBtnActive
                                              : ""
                                          }`}
                                          onClick={() => {
                                            if (isCurrentTarget) {
                                              handleCancelSelectSubstitute()
                                            } else {
                                              handleStartSelectSubstitute(
                                                dish,
                                                conflict,
                                                mealCode
                                              )
                                            }
                                          }}
                                          title={
                                            isCurrentTarget
                                              ? "Bấm để hủy chọn món riêng"
                                              : "Chọn món thay thế an toàn ở cột bên phải"
                                          }
                                        >
                                          <ShieldCheck size={13} />
                                          <span>
                                            {isCurrentTarget
                                              ? "Đang chọn ở cột phải..."
                                              : substitute
                                                ? "Đổi món riêng"
                                                : "Món riêng cho người dị ứng"}
                                          </span>
                                        </button>
                                      )
                                    })()}
                                  </div>
                                )}

                                {substitute && (
                                  <div className={styles.substituteDishCard}>
                                    <div className={styles.subLeft}>
                                      <span className={styles.subArrow}>↳</span>
                                      <span className={styles.subBadge}>
                                        Món riêng dị ứng:
                                      </span>
                                      <strong className={styles.subDishName}>
                                        ({substitute.name})
                                      </strong>
                                      <span className={styles.subSafeNote}>
                                        (Thay cho HS dị ứng{" "}
                                        {conflict?.ingredientName || "món gốc"})
                                      </span>
                                    </div>
                                    <button
                                      type="button"
                                      className={styles.subRemoveBtn}
                                      onClick={() =>
                                        handleRemoveSubstitute(mealCode, dishKey)
                                      }
                                      title="Bỏ món riêng này"
                                    >
                                      <X size={12} />
                                    </button>
                                  </div>
                                )}
                              </div>
                            )
                          })
                        )}
                      </div>
                    )}
                  </div>
                )
              })}

              {/* KHỐI 3: GIA VỊ THEO SUẤT */}
              <div className={styles.previewSeasoningCard}>
                <div
                  className={styles.seasoningBanner}
                  onClick={() => setIsSeasoningCollapsed((prev) => !prev)}
                  title="Bấm để sổ lên / sổ xuống gia vị"
                >
                  <div className={styles.bannerLeft}>
                    <Sparkles size={13} className={styles.seasoningBannerIcon} />
                    <span className={styles.bannerText}>
                      GIA VỊ (THEO SUẤT)
                    </span>
                  </div>
                  <div className={styles.bannerRight}>
                    <span className={styles.seasoningCountBadge}>
                      {seasonings.length} loại
                    </span>
                    <button
                      type="button"
                      className={styles.bannerCollapseBtn}
                      aria-label={isSeasoningCollapsed ? "Mở rộng" : "Thu gọn"}
                    >
                      {isSeasoningCollapsed ? (
                        <ChevronDown size={14} />
                      ) : (
                        <ChevronUp size={14} />
                      )}
                    </button>
                  </div>
                </div>

                {!isSeasoningCollapsed && (
                  <div className={styles.previewSeasoningsList}>
                    {seasonings.length === 0 ? (
                      <div className={styles.emptyNotice}>
                        <span>
                          Chưa có gia vị. Gia vị sẽ tự động tính khi bạn chọn món
                          ăn ở danh sách bên phải.
                        </span>
                      </div>
                    ) : (
                      <table className={styles.miniSeasoningTable}>
                        <thead>
                          <tr>
                            <th>Tên gia vị</th>
                            <th className={styles.alignRight}>
                              Định lượng / suất
                            </th>
                          </tr>
                        </thead>
                        <tbody>
                          {seasonings.map((s) => (
                            <tr key={s.id || s.name}>
                              <td className={styles.seasoningNameCell}>
                                <span className={styles.seasoningDot} />
                                <span>
                                  {s.name.replace(/\(.*?\)/g, "").trim()}
                                </span>
                              </td>
                              <td
                                className={`${styles.seasoningPortionCell} ${styles.alignRight}`}
                              >
                                {gradeIds?.length > 1 ? "Theo khối" : formatSmallQuantity(s.portionQty, s.unit || "g")}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* ========================================================
              CỘT PHẢI (50%): CHỌN MÓN TỪ KHO BÁN TRÚ
              ======================================================== */}
          <div className={styles.pickerColumn}>
            {/* Header Tabs: Chọn Ca Bữa trưa / Bữa xế */}
            <div className={styles.columnStickyHeaderRight}>
              <p className={styles.mealPickerLabel} id="meal-picker-label">Chọn bữa để thêm món</p>
              <div className={styles.mealTypeSwitchTabs} role="radiogroup" aria-labelledby="meal-picker-label">
                {mealCodes.map((key, mealIdx) => {
                  const active = selectedMealType === key
                  const isPrimaryTone = mealIdx % 2 === 0
                  const Icon = isPrimaryTone ? Utensils : Coffee
                  const label = mealLabel(key, schoolMeals, dayMenu?.mealNames?.[key])
                  const count = (dishesByMeal[key] || []).length
                  const activeClass = isPrimaryTone ? styles.activeMealTabLunch : styles.activeMealTabAfternoon
                  return (
                    <button
                      key={key}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      className={`${styles.mealTabBtn} ${active ? activeClass : ""}`}
                      onClick={() => {
                        setSelectedMealType(key)
                        setSelectedCategories([])
                        if (selectingSubstituteFor && selectingSubstituteFor.mealType !== key) {
                          setSelectingSubstituteFor(null)
                        }
                      }}
                    >
                      <span className={styles.mealTabRadio} aria-hidden="true">{active && <Check size={12} />}</span>
                      <Icon size={16} aria-hidden="true" />
                      <span className={styles.mealTabText}>
                        <span className={styles.mealTabName}>{label}</span>
                        <span className={styles.mealTabMeta}>{count} món đã chọn</span>
                      </span>
                    </button>
                  )
                })}
              </div>
              <p className={styles.mealPickerHint}>
                Món bạn chọn bên dưới sẽ được thêm vào <strong>{mealLabel(selectedMealType, schoolMeals, dayMenu?.mealNames?.[selectedMealType])}</strong>.
              </p>
            </div>

            <div className={styles.catalogAreaWrap}>
              {/* Banner hiển thị khi đang chọn món riêng thay thế cho học sinh dị ứng */}
              {selectingSubstituteFor && (
                <div className={styles.substituteModeBanner}>
                  <div className={styles.subBannerLeft}>
                    <div className={styles.subBannerIconWrap}>
                      <ShieldCheck size={18} />
                    </div>
                    <div className={styles.subBannerTextWrap}>
                      <div className={styles.subBannerTitle}>
                        Đang chọn món riêng thay cho: <strong>&ldquo;{selectingSubstituteFor.dish?.name}&rdquo;</strong>
                      </div>
                      <div className={styles.subBannerDesc}>
                        Học sinh dị ứng <strong>{selectingSubstituteFor.conflict?.ingredientName}</strong> ({selectingSubstituteFor.conflict?.affectedClasses?.reduce((acc, c) => acc + c.count, 0) || 0} HS) sẽ dùng món riêng này. Món chính vẫn giữ nguyên cho học sinh ăn bình thường.
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    className={styles.subBannerCancelBtn}
                    onClick={handleCancelSelectSubstitute}
                    title="Hủy chọn món riêng và quay lại chọn món thường"
                  >
                    <X size={14} />
                    <span>Hủy chọn</span>
                  </button>
                </div>
              )}

              {/* Thanh tìm kiếm & bộ lọc phân loại món */}
              <div className={styles.searchAndFiltersBar}>
                <div className={styles.searchBox}>
                  <Search size={15} className={styles.searchIcon} />
                  <input
                    type="text"
                    className={styles.searchInput}
                    placeholder="Tìm kiếm món ăn theo tên hoặc nguyên liệu..."
                    value={searchKeyword}
                    onChange={(e) => setSearchKeyword(e.target.value)}
                  />
                  {searchKeyword && (
                    <button
                      type="button"
                      className={styles.clearSearchBtn}
                      onClick={() => setSearchKeyword("")}
                      title="Xóa tìm kiếm"
                    >
                      <X size={14} />
                    </button>
                  )}
                </div>

                {/* Dropdown Bộ lọc phân loại món ăn */}
                <div
                  className={styles.filterDropdownContainer}
                  ref={catDropdownRef}
                >
                  <button
                    type="button"
                    className={`${styles.filterDropdownTrigger} ${
                      isCatDropdownOpen ? styles.triggerOpen : ""
                    } ${
                      selectedCategories.length
                        ? styles.triggerActiveFilter
                        : ""
                    }`}
                    onClick={() => { setCategoryKeyword(""); setIsCatDropdownOpen((prev) => !prev) }}
                    aria-haspopup="listbox"
                    aria-expanded={isCatDropdownOpen}
                    title="Chọn loại món ăn"
                  >
                    <div className={styles.triggerLeft}>
                      <Filter size={14} className={styles.filterIcon} />
                      <span className={styles.triggerText}>
                        {categoryTriggerLabel}
                      </span>
                      <span className={styles.triggerCountBadge}>
                        {selectedCategories.length
                          ? selectedCategories.reduce((total, key) => total + (categoryCounts[key] || 0), 0)
                          : categoryCounts.ALL || 0}
                      </span>
                    </div>
                    <ChevronDown
                      size={14}
                      className={`${styles.chevronIcon} ${
                        isCatDropdownOpen ? styles.chevronRotated : ""
                      }`}
                    />
                  </button>

                  {isCatDropdownOpen && (
                    <div className={styles.dropdownMenu}>
                      <div className={styles.categorySearch}>
                        <Search size={14} aria-hidden="true" />
                        <input
                          type="text"
                          autoFocus
                          value={categoryKeyword}
                          onChange={(e) => setCategoryKeyword(e.target.value)}
                          placeholder="Tìm loại món..."
                          aria-label="Tìm loại món ăn"
                        />
                      </div>
                      <div role="listbox" aria-label="Loại món ăn" className={styles.categoryList}>
                      {!visibleCategories.length && (
                        <p className={styles.categoryEmpty}>Không có loại món phù hợp.</p>
                      )}
                      {visibleCategories.map((cat) => {
                        const isAll = cat.key === "ALL"
                        const isSelected = isAll ? !selectedCategories.length : selectedCategories.includes(cat.key)
                        const count = categoryCounts[cat.key] || 0
                        return (
                          <label
                            key={cat.key}
                            role="option"
                            aria-selected={isSelected}
                            className={`${styles.dropdownItem} ${styles.dropdownCheckItem} ${
                              isSelected ? styles.dropdownItemSelected : ""
                            }`}
                          >
                            <input
                              type="checkbox"
                              className={styles.dropdownCheckbox}
                              checked={isSelected}
                              onChange={() => (isAll ? setSelectedCategories([]) : toggleCategory(cat.key))}
                            />
                            <span className={styles.dropdownItemText}>
                              {cat.label}
                            </span>
                            <span className={styles.dropdownItemCount}>
                              ({count})
                            </span>
                          </label>
                        )
                      })}
                      </div>
                    </div>
                  )}
                </div>
              </div>
              {unclassifiedMealCount > 0 && !selectingSubstituteFor && (
                <p className={styles.mealUnclassifiedNote}>
                  {unclassifiedMealCount} món chưa được gán bữa ăn nên không hiển thị. Cập nhật bữa ăn cho món trong Danh mục món ăn.
                </p>
              )}

              {/* Danh sách món ăn từ Kho (Có thể cuộn lên/xuống mượt mà) */}
              <div className={styles.catalogListScroll}>
                {recipeLoading ? (
                  <div className={styles.loadingCatalog}>
                    <div className={styles.statusSpinner} />
                    <span>Đang tải kho món ăn bán trú...</span>
                  </div>
                ) : filteredCatalog.length === 0 ? (
                  <div className={styles.emptyCatalog}>
                    <AlertCircle size={24} />
                    <p>{mealCatalog.length ? "Không tìm thấy món ăn nào phù hợp với bộ lọc hiện tại." : `Chưa có món nào thuộc ${mealLabel(selectedMealType, schoolMeals, dayMenu?.mealNames?.[selectedMealType])}.`}</p>
                  </div>
                ) : (
                  filteredCatalog.map((dish) => {
                    // Khi đang ở chế độ chọn món riêng thay thế cho học sinh dị ứng
                    if (selectingSubstituteFor) {
                      const dishKey =
                        selectingSubstituteFor.dish?.dishId ||
                        selectingSubstituteFor.dish?.id
                      const currentSub =
                        substitutesByMeal[selectingSubstituteFor.mealType]?.[
                          dishKey
                        ]
                      const isThisSub =
                        (currentSub?.dishId || currentSub?.id) === dish.id
                      const carriedConflicts = allergenConflictsOf(
                        dish,
                        selectingSubstituteFor.mealType,
                      )
                      const containsAllergen = carriedConflicts.length > 0

                      return (
                        <div
                          key={dish.id}
                          className={`${styles.catalogCard} ${
                            isThisSub ? styles.cardPickedSub : ""
                          }`}
                        >
                          <div className={styles.cardMain}>
                            <div className={styles.cardHeaderRow}>
                              <h4 className={styles.dishCardTitle}>
                                {dish.name}
                              </h4>
                              {renderCategoryBadge(dish)}
                              {containsAllergen && (
                                <span className={styles.subAllergyWarnBadge}>
                                  <AlertTriangle size={11} />
                                  <span>
                                    Chứa {carriedConflicts.map((item) => item.ingredientName).join(", ")}
                                  </span>
                                </span>
                              )}
                            </div>
                            {dish.gradeRecipeIssue && <p role="status">{dish.gradeRecipeIssue}</p>}
                          </div>

                          <button
                            type="button"
                            className={`${styles.pickActionBtn} ${
                              isThisSub ? styles.btnPickedSub : styles.btnAddSub
                            }`}
                            disabled={Boolean(dish.gradeRecipeIssue) || containsAllergen}
                            title={
                              dish.gradeRecipeIssue ||
                              (containsAllergen ? "Món này vẫn chứa nguyên liệu học sinh dị ứng, không dùng làm món thay thế." : "")
                            }
                            onClick={() =>
                              handleSelectSubstituteFromRightColumn(dish)
                            }
                          >
                            {isThisSub ? (
                              <>
                                <Check size={12} />
                                <span>Đang chọn làm món riêng</span>
                              </>
                            ) : (
                              <>
                                <Plus size={12} />
                                <span>Chọn làm món riêng</span>
                              </>
                            )}
                          </button>
                        </div>
                      )
                    }

                    // Chế độ chọn món thường
                    const isPicked = selectedDishIds.has(dish.id)
                    return (
                      <div
                        key={dish.id}
                        className={`${styles.catalogCard} ${
                          isPicked ? styles.cardPicked : ""
                        }`}
                      >
                        <div className={styles.cardMain}>
                          <div className={styles.cardHeaderRow}>
                            <h4 className={styles.dishCardTitle}>
                              {dish.name}
                            </h4>
                            {renderCategoryBadge(dish)}
                            {(() => {
                              const carried = allergenConflictsOf(dish, selectedMealType)
                              return carried.length > 0 ? (
                                <span className={styles.subAllergyWarnBadge}>
                                  <AlertTriangle size={11} />
                                  <span>Dị ứng: {carried.map((item) => item.ingredientName).join(", ")}</span>
                                </span>
                              ) : null
                            })()}
                          </div>
                          {dish.gradeRecipeIssue && <p role="status">{dish.gradeRecipeIssue}</p>}
                        </div>

                        <button
                          type="button"
                          className={`${styles.pickActionBtn} ${
                            isPicked ? styles.btnRemovePick : styles.btnAddPick
                          }`}
                          disabled={!isPicked && Boolean(dish.gradeRecipeIssue)}
                          title={dish.gradeRecipeIssue || ""}
                          onClick={() => handleToggleDish(dish)}
                        >
                          {isPicked ? (
                            <>
                              <Check size={12} />
                              <span>Đã chọn</span>
                            </>
                          ) : (
                            <>
                              <Plus size={12} />
                              <span>Thêm</span>
                            </>
                          )}
                        </button>
                      </div>
                    )
                  })
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Modal Footer */}
        <div className={styles.modalFooter}>
          <div className={styles.footerStatusWrap} aria-live="polite">
            {allergyLoading ? (
              <div className={styles.footerStatusLoading}>
                <div className={styles.statusSpinner} />
                <span>Đang kiểm tra an toàn dinh dưỡng &amp; dị ứng học sinh...</span>
              </div>
            ) : hasAnyAllergyConflict && hasUnresolvedAllergyConflict ? (
              <div className={styles.footerStatusWarn}>
                <AlertTriangle size={15} />
                <span>
                  {unresolvedAllergyMessages.slice(0, 2).map((message) => (
                    <span key={message} style={{ display: "block" }}>{message}</span>
                  ))}
                  {unresolvedAllergyMessages.length > 2 && (
                    <span style={{ display: "block" }}>
                      Còn {unresolvedAllergyMessages.length - 2} cảnh báo dị ứng khác.
                    </span>
                  )}
                </span>
              </div>
            ) : allergyIssues.length === 0 && hasSelectedDishes ? (
              <div className={styles.footerStatusSafe}>
                <ShieldCheck size={16} />
                <span>
                  Chưa phát hiện xung đột với hồ sơ dị ứng đã lưu của trường.
                </span>
              </div>
            ) : null}

          </div>

          <InlineError messages={[saveError, ...(allergyLoading ? [] : allergyIssues)]} />
          <div className={styles.footerBtns}>
            <button
              type="button"
              className={styles.cancelBtn}
              onClick={onClose}
              disabled={saving}
            >
              Hủy bỏ
            </button>
            <button
              type="button"
              className={styles.confirmSaveBtn}
              onClick={handleSaveAndClose}
              disabled={saving || allergyLoading || recipeLoading || dayMenu?.canEdit === false}
            >
              <Check size={16} />
              <span>{saving ? "Đang lưu…" : submitText}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
