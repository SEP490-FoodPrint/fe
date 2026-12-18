/** Hiển thị yêu cầu chấm dứt hợp đồng (specs/supplier-contract-termination). */

/** "2026-12-11" hoặc ISO → "11/12/2026". */
export const dayText = value => {
  if (!value) return "—"
  const [year, month, day] = String(value).slice(0, 10).split("-")
  return year && month && day ? `${day}/${month}/${year}` : "—"
}

export const dateTimeText = value =>
  value
    ? new Date(value).toLocaleString("vi-VN", {
        timeZone: "Asia/Ho_Chi_Minh",
        hour: "2-digit",
        minute: "2-digit",
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
      })
    : "—"

export const SIDE_LABELS = { SCHOOL: "Nhà trường", SUPPLIER: "Nhà cung cấp" }

/** Nhãn + màu trạng thái yêu cầu. */
export const statusMeta = item => {
  if (item.status === "WITHDRAWN") return { label: "Đã rút", tone: "default" }
  if (item.status === "COMPLETED")
    return { label: "Đã kết thúc", tone: "default" }
  return item.urgent
    ? { label: "Đang chấm dứt khẩn", tone: "error" }
    : { label: "Đang hủy liên kết", tone: "warning" }
}

export const STATUS_FILTERS = [
  { id: "", label: "Tất cả" },
  { id: "PENDING", label: "Đang chờ" },
  { id: "COMPLETED", label: "Đã kết thúc" },
  { id: "WITHDRAWN", label: "Đã rút" },
]

/** Câu giải thích ngày kết thúc cho yêu cầu đang chờ. */
export const endText = item =>
  item.urgent
    ? `Hợp đồng kết thúc ngay hôm nay (${dayText(item.effectiveOn)}), sau khi bếp phân bổ suất ăn xong bữa cuối cùng trong ngày.`
    : `Hợp đồng vẫn dùng được đến hết ngày ${dayText(item.effectiveOn)}. Các đơn giao sau ngày này sẽ bị hủy.`

/** Nguyên liệu thay thế phải cùng loại (dùng ngay / đồ khô / gia vị) với nguyên liệu cũ. */
export const sameHandling = (from, to) =>
  from.handlingType === to.handlingType &&
  (from.dryStockKind ?? null) === (to.dryStockKind ?? null)

/** Các dòng thay đổi cần gửi: chỉ dòng chưa đổi xong và khác lựa chọn đã lưu. */
export const replacementChanges = (affected, selected) =>
  affected
    .filter(row => !row.replacement?.appliedAt)
    .filter(row => (selected[row.entryId] ?? savedChoice(row)) !== savedChoice(row))
    .map(row => ({
      fromEntryId: row.entryId,
      toEntryId: selected[row.entryId] || null,
    }))

export const savedChoice = row => row.replacement?.toEntryId || ""

/** Ngày "yyyy-mm-dd" → "dd/mm/yyyy" cho danh sách thực đơn bị bỏ món. */
const menuDayText = day => dayText(day)

/** Kết quả sau khi chấm dứt, nhóm theo chủ đề để hiển thị. */
export const outcomeGroups = (outcome, supplierName) => {
  if (!outcome) return []
  const groups = [
    {
      key: "menus",
      title: "Thực đơn bị bỏ bớt món",
      hint: "Nhân viên dinh dưỡng chọn món khác thay vào và gửi Ban Giám hiệu duyệt lại.",
      items: (outcome.reopenedMenuDays || []).map(
        day => `Thực đơn ngày ${menuDayText(day)}`,
      ),
    },
    {
      key: "dishes",
      title: "Món ngừng sử dụng",
      hint: `Không có nguyên liệu thay thế cho nguyên liệu của ${supplierName}. Khi chọn được nguyên liệu thay thế, món sẽ dùng được trở lại.`,
      items: (outcome.removedDishes || []).map(name => `Món “${name}”`),
    },
    {
      key: "allergies",
      title: "Thông tin dị ứng tạm ẩn",
      hint: "Khi chọn được nguyên liệu thay thế, thông tin dị ứng sẽ hiện lại.",
      items: (outcome.hiddenAllergies || []).map(
        item =>
          `Lớp ${item.className}: dị ứng “${item.ingredient}” (${item.affectedCount} học sinh)`,
      ),
    },
    {
      key: "replaced",
      title: "Nguyên liệu đã đổi sang nhà cung cấp khác",
      hint: "Định lượng trong món giữ nguyên.",
      items: (outcome.replaced || []).map(
        item =>
          `“${item.from}” → “${item.to}” của ${item.supplierName}${item.auto ? " (hệ thống tự đổi vì trùng tên)" : ""}`,
      ),
    },
    {
      key: "stock",
      title: "Hàng trong kho cần trả lại",
      hint: `Không dùng hàng này nữa, trả lại cho ${supplierName}.`,
      items: (outcome.returnedLots || []).map(
        lot => `“${lot.ingredient}” lô ${lot.lotCode}: ${lot.quantity} ${lot.unit}`,
      ),
    },
    {
      key: "cancelled",
      title: "Đơn đã hủy",
      hint: "Các đơn giao sau ngày cuối của hợp đồng.",
      items: (outcome.cancelledOrders || []).map(no => `Đơn ${no}`),
    },
    {
      key: "kept",
      title: "Đơn chưa hủy được",
      hint: `Hàng đang trên đường giao, hoặc đơn có cả nguyên liệu của hợp đồng khác. Vui lòng liên hệ ${supplierName} để xử lý.`,
      items: (outcome.keptOrders || []).map(no => `Đơn ${no}`),
    },
    {
      key: "skipped",
      title: "Chưa đổi được sang nguyên liệu thay thế",
      hint: "",
      items: outcome.skipped || [],
    },
  ]
  return groups.filter(group => group.items.length)
}

export const UNCATEGORIZED_KEY = "__UNCATEGORIZED__"

/** Thu thập danh sách danh mục nguyên liệu duy nhất (sắp xếp tiếng Việt), gồm cả mục chưa phân loại nếu có. */
export const collectCategoryOptions = items => {
  const named = new Set()
  let hasEmpty = false
  for (const item of items || []) {
    const name = item?.category?.trim()
    if (name) named.add(name)
    else hasEmpty = true
  }
  const options = [...named]
    .sort((a, b) => a.localeCompare(b, "vi"))
    .map(name => ({ value: name, label: name }))
  if (hasEmpty)
    options.push({ value: UNCATEGORIZED_KEY, label: "Chưa phân loại" })
  return options
}

/** Thu thập danh sách nhà cung cấp duy nhất (sắp xếp tiếng Việt). */
export const collectSupplierOptions = items => {
  const map = new Map()
  for (const item of items || []) {
    if (!item?.supplierId || map.has(item.supplierId)) continue
    map.set(item.supplierId, item.supplierName || item.supplierId)
  }
  return [...map.entries()]
    .map(([value, label]) => ({ value, label }))
    .sort((a, b) => a.label.localeCompare(b.label, "vi"))
}

const foldVietnamese = text =>
  String(text || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[đĐ]/g, "d")
    .toLowerCase()
    .trim()

/** Tìm kiếm tiếng Việt: gõ có dấu thì khớp theo dấu, gõ không dấu thì khớp không dấu theo từng từ. */
export const matchesVietnameseText = (text, query) => {
  const qLower = String(query || "")
    .trim()
    .toLowerCase()
  if (!qLower) return true
  const qFold = foldVietnamese(qLower)
  const rawLower = String(text || "").toLowerCase()
  if (qLower !== qFold) {
    return qLower
      .split(/\s+/)
      .filter(Boolean)
      .every(token => rawLower.includes(token))
  }
  const folded = foldVietnamese(rawLower)
  const words = folded.split(/[\s,()/+.-]+/).filter(Boolean)
  return qFold
    .split(/\s+/)
    .filter(Boolean)
    .every(
      token => words.some(word => word.startsWith(token)) || folded.includes(token),
    )
}

/** Kiểm tra dòng nguyên liệu có khớp bộ lọc danh mục và từ khóa tìm kiếm hay không. */
export const matchesIngredientFilter = (
  item,
  { categoryFilter = "", search = "" } = {},
) => {
  if (categoryFilter) {
    const name = item?.category?.trim() || ""
    if (
      categoryFilter === UNCATEGORIZED_KEY
        ? name !== ""
        : name !== categoryFilter
    )
      return false
  }
  return matchesVietnameseText(item?.name, search)
}
