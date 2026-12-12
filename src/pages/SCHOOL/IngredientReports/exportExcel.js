import {
  evaluateDeliveryTiming,
  formatQuantity,
  vnTodayStr,
} from "./reportMetrics"

// Xuất file Excel Báo Cáo Nguyên Liệu (không bao gồm thống kê tài chính / tiền tệ)
const loadExcel = async () => {
  const module = await import("exceljs")
  return module.default || module
}

const HEADER_FILL = {
  type: "pattern",
  pattern: "solid",
  fgColor: { argb: "FFE8F5E9" },
}

const styleHeader = row => {
  row.font = { bold: true, color: { argb: "FF1E7E34" }, size: 11 }
  row.alignment = { vertical: "middle", horizontal: "center" }
  row.height = 26
  row.eachCell(cell => {
    cell.fill = HEADER_FILL
    cell.border = {
      top: { style: "thin", color: { argb: "FFB0BEC5" } },
      bottom: { style: "medium", color: { argb: "FF1E7E34" } },
      left: { style: "thin", color: { argb: "FFCFD8DC" } },
      right: { style: "thin", color: { argb: "FFCFD8DC" } },
    }
  })
}

const styleDataRow = (row, isAlt = false) => {
  row.alignment = { vertical: "middle" }
  row.height = 22
  if (isAlt) {
    row.eachCell(cell => {
      cell.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FFF9FAFB" },
      }
    })
  }
}

const downloadWorkbook = async (workbook, filename) => {
  const buffer = await workbook.xlsx.writeBuffer()
  const blob = new Blob([buffer], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  })
  const url = URL.createObjectURL(blob)
  const link = document.createElement("a")
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)
}

export async function exportIngredientReportExcel({
  deliveries = [],
  consolidatedRows = [],
}) {
  const ExcelJS = await loadExcel()
  const workbook = new ExcelJS.Workbook()
  workbook.creator = "FoodPrint - Quản Lý Nguyên Liệu Trường Học"
  workbook.created = new Date()

  // Sheet 1: Tổng hợp nguyên liệu, nhập kỳ & cảnh báo kho / hạn dùng
  const sheetSummary = workbook.addWorksheet("Tong_Hop_Nguyen_Lieu", {
    views: [{ state: "frozen", ySplit: 1 }],
  })

  sheetSummary.columns = [
    { header: "Mã NL", key: "code", width: 14 },
    { header: "Tên nguyên liệu", key: "name", width: 30 },
    { header: "Phân loại", key: "typeLabel", width: 20 },
    { header: "Đơn vị", key: "unit", width: 10 },
    { header: "Tổng nhập trong kỳ", key: "deliveredQty", width: 18 },
    { header: "Tồn kho hiện tại", key: "currentStock", width: 18 },
    { header: "Ngưỡng an toàn", key: "safetyStock", width: 16 },
    { header: "Hạn sử dụng", key: "expiryLabel", width: 24 },
    { header: "Mức tồn / Tiếp nhận", key: "stockLabel", width: 20 },
    { header: "Nhà cung cấp", key: "supplierName", width: 28 },
  ]

  styleHeader(sheetSummary.getRow(1))

  consolidatedRows.forEach((rowItem, idx) => {
    const isDry = rowItem.type === "DRY"
    const row = sheetSummary.addRow({
      code: rowItem.code || "--",
      name: rowItem.name || "--",
      typeLabel: rowItem.typeLabel || "--",
      unit: rowItem.unit || "--",
      deliveredQty: formatQuantity(rowItem.deliveredQty),
      currentStock: isDry
        ? formatQuantity(rowItem.currentStock)
        : "Dùng trong ngày",
      safetyStock: isDry ? formatQuantity(rowItem.safetyStock) : "--",
      expiryLabel: rowItem.expiryLabel || "--",
      stockLabel: rowItem.stockLabel || "--",
      supplierName: rowItem.supplierName || "--",
    })
    styleDataRow(row, idx % 2 === 1)
  })

  // Sheet 2: Chi tiết phiếu giao nhận & tiến độ đúng giờ
  const sheetDeliveries = workbook.addWorksheet("Phieu_Giao_Nhan", {
    views: [{ state: "frozen", ySplit: 1 }],
  })

  sheetDeliveries.columns = [
    { header: "Mã phiếu", key: "deliveryNo", width: 20 },
    { header: "Ngày giao", key: "deliveryDate", width: 14 },
    { header: "Loại đợt / đơn", key: "batchLabel", width: 22 },
    { header: "Nhà cung cấp", key: "supplierName", width: 28 },
    { header: "Tiến độ giờ giao", key: "timingLabel", width: 22 },
    { header: "Số mặt hàng", key: "itemCount", width: 14 },
    { header: "Trạng thái nghiệm thu", key: "statusLabel", width: 24 },
  ]

  styleHeader(sheetDeliveries.getRow(1))

  deliveries.forEach((d, idx) => {
    const timing = evaluateDeliveryTiming(d)
    const timeSuffix = d.deliveryTime ? ` (${d.deliveryTime})` : ""
    const timingLabel =
      timing === "ON_TIME"
        ? `Đúng hẹn${timeSuffix}`
        : timing === "LATE"
          ? `Trễ hẹn${timeSuffix}`
          : d.deliveryTime || "--"
    const itemCount = Array.isArray(d.items) ? d.items.length : 0

    const row = sheetDeliveries.addRow({
      deliveryNo: d.deliveryNo || "--",
      deliveryDate: d.deliveryDate || "--",
      batchLabel: d.batchLabel || "Chưa xác định",
      supplierName: d.supplierName || "--",
      timingLabel,
      itemCount,
      statusLabel: d.statusLabel || d.status || "--",
    })
    styleDataRow(row, idx % 2 === 1)
  })

  const dateStr = vnTodayStr().replace(/-/g, "")
  const filename = `Bao_Cao_Nguyen_Lieu_${dateStr}.xlsx`
  await downloadWorkbook(workbook, filename)
}
