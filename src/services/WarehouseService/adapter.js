/**
 * Adapter chuẩn hóa dữ liệu Kho nguyên liệu & Hàng khô (Warehouse & Lots)
 */

/**
 * Tổng lượng khả dụng của các lô AVAILABLE/RELEASED, làm tròn 3 chữ số thập phân
 * (cộng số thực trong JS có sai số, ví dụ 3.3 + 5.6 = 8.899999999999999).
 */
function sumAvailableStock(lots = []) {
  const sum = lots.reduce((acc, l) => {
    if (l.status === "AVAILABLE" || l.status === "RELEASED") {
      return acc + (Number(l.availableQuantity) || 0)
    }
    return acc
  }, 0)
  return Number(sum.toFixed(3))
}

/**
 * Kiểm tra xem một mặt hàng có phải là Đồ lưu kho (DRY_STOCK) hay không.
 * Loại trừ tuyệt đối các mặt hàng tươi sống (thịt, cá, tôm, rau, củ, quả, trứng...).
 */
export function isDryIngredient(item = {}, entries = []) {
  // 1. Kiểm tra đối chiếu với danh sách ingredient_entries cấu hình của trường
  if (entries && entries.length > 0) {
    const entry = entries.find(
      e => e.ingredientId === item.id || e.id === item.ingredientEntryId
    )
    if (entry) {
      if (entry.status && entry.status !== "ACTIVE") return false
      if (entry.handlingType === "DRY_STOCK") return true
      if (entry.handlingType === "DIRECT_USE") return false
    }
    return false
  }

  // 2. Kiểm tra thuộc tính handlingType nếu đã có sẵn
  if (item.handlingType === "DRY_STOCK") return true
  if (item.handlingType === "DIRECT_USE") return false

  const name = String(item.name || "").toLowerCase()
  const cat = String(item.category || item.categoryName || "").toLowerCase()

  // 3. Loại trừ dứt khoát các mặt hàng tươi sống (dùng ngay trong ngày)
  const freshKeywords = [
    "thịt", "heo", "lợn", "bò", "gà", "vịt", "chim",
    "cá", "tôm", "cua", "mực", "nghêu", "sò", "ốc", "hải sản",
    "rau", "cải", "muống", "ngót", "mồng tơi", "bắp cải", "xà lách", "súp lơ",
    "củ", "cà rốt", "khoai tây", "khoai lang", "su hào", "củ cải", "cà chua", "dưa chuột",
    "bí đỏ", "bí xanh", "mướp", "đậu phụ", "tàu hũ",
    "trứng", "trứng gà", "trứng vịt", "trứng cút",
    "trái cây", "chuối", "dưa hấu", "táo", "lê", "xoài", "thanh long", "quít", "cam",
    "sữa tươi", "sữa chua"
  ]

  if (freshKeywords.some(kw => name.includes(kw) || cat.includes(kw))) {
    return false
  }

  // 4. Các từ khóa đặc trưng xác định đồ lưu kho / lương thực / gia vị lưu kho
  const dryKeywords = [
    "gạo", "lương thực", "gia vị", "muối", "đường", "dầu ăn", "dầu thực vật", "dầu",
    "nước mắm", "nước tương", "hạt nêm", "bột ngọt", "tiêu", "bột canh", "bột nêm", "mắm",
    "đồ khô", "hàng khô", "khô", "kho khô", "ngũ cốc", "bột mì", "bột năng", "bột bắp",
    "miến", "bún khô", "mì sợi", "mộc nhĩ", "nấm hương khô", "đậu xanh", "đậu đỏ", "đậu đen",
    "đậu tương", "đậu nành", "lạc", "đậu phộng", "vừng", "mè", "seasoning", "dry"
  ]

  if (dryKeywords.some(kw => name.includes(kw) || cat.includes(kw))) {
    return true
  }

  return false
}

export const adaptIngredientLot = (raw = {}) => {
  const deliveryItem = raw.DeliveryItem || {}
  const requestItem = deliveryItem.SupplyRequestItem || {}
  const entry = requestItem.IngredientEntry || {}
  const ingredient = entry.Ingredient || {}
  const supplier = ingredient.Supplier || {}
  const category = ingredient.ingredientCategory || {}
  const delivery = deliveryItem.Delivery || {}
  const facility = raw.SourceFacility || {}

  return {
    id: raw.id,
    lotCode: raw.lotCode || "LÔ-CHƯA-MÃ",
    manufactureDate: raw.manufactureDate ? String(raw.manufactureDate).slice(0, 10) : null,
    expiryDate: raw.expiryDate ? String(raw.expiryDate).slice(0, 10) : null,
    receivedQuantity: Number(raw.receivedQuantity) || 0,
    availableQuantity: Number(raw.availableQuantity) || 0,
    unit: raw.unit || ingredient.defaultUnit || "kg",
    status: raw.status || "AVAILABLE",
    sourceFacilityName: facility.name || null,
    deliveryNo: delivery.deliveryNo || "—",
    deliveryStatus: delivery.status || null,
    arrivedAt: delivery.arrivedAt || null,
    ingredientId: ingredient.id || entry.ingredientId || null,
    ingredientName: ingredient.name || "Nguyên liệu",
    category: category.categoryName || "Lương thực & Gia vị",
    handlingType: entry.handlingType || "DRY_STOCK",
    dryStockKind: entry.dryStockKind || null,
    supplierId: supplier.id || ingredient.supplierId || null,
    supplierName: supplier.name || "Nhà cung cấp đối tác",
    supplierPhone: supplier.phone || "",
  }
}

/**
 * Ngưỡng an toàn mặc định ≈ lượng dùng trong 2 tuần học (10 ngày), làm tròn lên.
 * Số liệu lấy từ thực đơn đã duyệt 16–27/11/2026 của trường ~650 suất/ngày
 * (tổng định lượng/suất × số suất). Với mốc trạng thái của trang Đồ lưu kho:
 * đủ an toàn (≥ 50%) = còn ≥ 1 tuần, cần nhập (30–50%) = còn 3–5 ngày, báo động (< 30%).
 * Chỉ áp dụng khi đơn vị là kg / lít; đơn vị khác dùng mức theo đơn vị bên dưới.
 */
const SAFETY_STOCK_BY_NAME = [
  [["gạo"], 1500], // ~142 kg/ngày
  [["nước mắm"], 150], // ~14 l/ngày
  [["đậu phộng", "lạc"], 140], // ~14 kg/ngày
  [["dầu"], 90], // ~8,7 l/ngày
  [["hạt nêm"], 70], // ~6,8 kg/ngày
  [["muối"], 50], // ~4,9 kg/ngày
  [["đường"], 35], // ~3,1 kg/ngày
  [["hạt sen"], 30],
  [["hành", "tỏi"], 10],
]

// Sức chứa tối đa mặc định = 2 × ngưỡng an toàn ≈ lượng dùng 4 tuần (1 tháng học).
const defaultMaxCapacity = safetyStock => safetyStock * 2

const BULK_UNITS = new Set(["kg", "kilogram", "lít", "lit", "l", "liter", "litre"])

const getDefaultSafetyStock = (unit = "kg", name = "") => {
  const u = String(unit).normalize("NFC").toLowerCase().trim()
  const n = String(name).normalize("NFC").toLowerCase().trim()

  if (BULK_UNITS.has(u)) {
    const match = SAFETY_STOCK_BY_NAME.find(([keys]) => keys.some(k => n.includes(k)))
    if (match) return match[1]
    return 30
  }
  if (u.includes("can") || u.includes("thùng")) return 10
  if (u.includes("chai") || u.includes("gói") || u.includes("hộp") || u.includes("túi")) return 30
  return 20
}

/**
 * Tổng hợp danh mục tồn kho HÀNG KHÔ (Warehouse Inventory Items)
 * Chỉ giữ lại mặt hàng khô (DRY_STOCK), loại trừ toàn bộ đồ tươi sống (DIRECT_USE).
 */
export const buildWarehouseInventory = (
  lots = [],
  catalogIngredients = [],
  suppliers = [],
  entries = []
) => {
  // 1. Lọc chỉ lấy các lô hàng thuộc đồ lưu kho
  const dryLots = lots.filter(lot =>
    isDryIngredient(
      { id: lot.ingredientId, name: lot.ingredientName, category: lot.category, handlingType: lot.handlingType },
      entries
    )
  )

  const lotMapByIngredientId = new Map()
  const lotMapByName = new Map()

  dryLots.forEach(lot => {
    if (lot.ingredientId) {
      const arr = lotMapByIngredientId.get(lot.ingredientId) || []
      arr.push(lot)
      lotMapByIngredientId.set(lot.ingredientId, arr)
    }
    if (lot.ingredientName) {
      const normName = lot.ingredientName.trim().toLowerCase()
      const arr = lotMapByName.get(normName) || []
      arr.push(lot)
      lotMapByName.set(normName, arr)
    }
  })

  // 2. Lọc danh mục nguyên liệu: CHỈ GIỮ LẠI ĐỒ LƯU KHO
  const dryCatalog = catalogIngredients.filter(ing => isDryIngredient(ing, entries))

  const processedIngredientIds = new Set()
  const items = []

  dryCatalog.forEach((ing, index) => {
    processedIngredientIds.add(ing.id)

    // Tìm các lô tương ứng của mặt hàng này
    const matchingLots =
      lotMapByIngredientId.get(ing.id) ||
      lotMapByName.get(ing.name?.trim().toLowerCase()) ||
      []

    // Tính tổng số lượng khả dụng từ các lô đang ACTIVE/AVAILABLE
    const currentStock = sumAvailableStock(matchingLots)

    const unit = ing.defaultUnit || ing.unit || "kg"
    const safetyStock = Number(ing.safetyStock) > 0 ? Number(ing.safetyStock) : getDefaultSafetyStock(unit, ing.name)
    const maxCapacity = Number(ing.maxCapacity) > 0 ? Number(ing.maxCapacity) : defaultMaxCapacity(safetyStock)

    const supplierObj = suppliers.find(s => s.id === ing.supplierId)
    const supplierName = ing.supplierName || supplierObj?.name || "Tổng kho Lương thực & Gia vị"

    const code =
      ing.code ||
      `NLK-${String(index + 1).padStart(3, "0")}`

    // Tìm các NCC cung cấp mặt hàng này trong danh mục nguyên liệu và lô hàng
    const normName = (ing.name || "").trim().toLowerCase()
    const matchingSupIds = new Set()
    if (ing.supplierId) matchingSupIds.add(ing.supplierId)
    if (supplierObj?.id) matchingSupIds.add(supplierObj.id)

    catalogIngredients.forEach(c => {
      const cNorm = (c.name || "").trim().toLowerCase()
      if (cNorm && normName && (cNorm === normName || cNorm.includes(normName) || normName.includes(cNorm))) {
        if (c.supplierId) matchingSupIds.add(c.supplierId)
      }
    })

    matchingLots.forEach(l => {
      if (l.supplierId) matchingSupIds.add(l.supplierId)
    })

    const availableSupplierIds = Array.from(matchingSupIds)
    const matchedEntry = entries.find(e => e.ingredientId === ing.id || e.id === ing.id)

    items.push({
      id: ing.id,
      ingredientEntryId: matchedEntry?.id || null,
      // Gia vị / Đồ khô theo ingredient_entries của trường (GET /ingredient-entries)
      dryStockKind: matchedEntry?.dryStockKind || null,
      code,
      name: ing.name,
      category: ing.category || "Lương thực & Gia vị",
      unit,
      currentStock,
      safetyStock,
      maxCapacity,
      supplierId: ing.supplierId || supplierObj?.id || null,
      supplierName,
      availableSupplierIds,
      unitPrice: ing.unitPrice || (unit === "kg" ? 28000 : 35000),
      description: ing.description || "",
      lots: matchingLots,
    })
  })

  // 3. Thêm các mặt hàng khô có lô trong kho nhưng chưa nằm trong catalog
  dryLots.forEach(lot => {
    if (lot.ingredientId && !processedIngredientIds.has(lot.ingredientId)) {
      processedIngredientIds.add(lot.ingredientId)
      const matchingLots = dryLots.filter(l => l.ingredientId === lot.ingredientId)
      const currentStock = sumAvailableStock(matchingLots)

      const matchingSupIds = new Set()
      if (lot.supplierId) matchingSupIds.add(lot.supplierId)
      matchingLots.forEach(l => {
        if (l.supplierId) matchingSupIds.add(l.supplierId)
      })
      const availableSupplierIds = Array.from(matchingSupIds)

      const safetyStock = getDefaultSafetyStock(lot.unit, lot.ingredientName)
      const lotEntry = entries.find(e => e.ingredientId === lot.ingredientId)
      items.push({
        id: lot.ingredientId,
        dryStockKind: lotEntry?.dryStockKind || lot.dryStockKind || null,
        code: `NLK-${lot.ingredientId.slice(0, 4).toUpperCase()}`,
        name: lot.ingredientName,
        category: lot.category || "Lương thực & Gia vị",
        unit: lot.unit,
        currentStock,
        safetyStock,
        maxCapacity: defaultMaxCapacity(safetyStock),
        supplierId: lot.supplierId,
        supplierName: lot.supplierName,
        availableSupplierIds,
        unitPrice: 28000,
        lots: matchingLots,
      })
    }
  })

  // 4. Thống kê số lượng: Báo động < 30% (Đỏ), Cần nhập 30% - 50% (Vàng), Đủ an toàn >= 50% (Xanh)
  const total = items.length
  const criticalLowCount = items.filter(
    it => it.safetyStock > 0 && it.currentStock / it.safetyStock < 0.3
  ).length
  const warningCount = items.filter(
    it =>
      it.safetyStock > 0 &&
      it.currentStock / it.safetyStock >= 0.3 &&
      it.currentStock / it.safetyStock < 0.5
  ).length
  const safeStockCount = items.filter(
    it => it.safetyStock > 0 && it.currentStock / it.safetyStock >= 0.5
  ).length

  return {
    items,
    stats: {
      total,
      criticalLowCount,
      warningCount,
      safeStockCount,
    },
  }
}
