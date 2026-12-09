// Thông báo trạng thái thực đơn tuần theo từng khối trên màn lập thực đơn.
// Thuần JS để test bằng node --test. `grades`: [{ id, label }]; `menus`: availableMenus của tuần
// ({ status, isSchoolWide, gradeIds }).

const STATUS_TEXT = {
  APPROVED: "đã được Ban Giám hiệu duyệt",
  PENDING_APPROVAL: "đang chờ Ban Giám hiệu duyệt",
  REVISION_REQUIRED: "Ban Giám hiệu yêu cầu chỉnh sửa",
  REVISION_REQUESTED: "Ban Giám hiệu yêu cầu chỉnh sửa",
  DRAFT: "mới lưu nháp, chưa gửi duyệt",
}
const NO_MENU_TEXT = "chưa có thực đơn"

const statusText = status => (status ? STATUS_TEXT[status] || "chưa gửi duyệt" : NO_MENU_TEXT)

/** Trạng thái thực đơn của từng khối trong tuần (null = chưa có thực đơn); thực đơn toàn trường phủ mọi khối. */
export function gradeMenuStatuses(grades, menus) {
  const list = Array.isArray(menus) ? menus : []
  return (Array.isArray(grades) ? grades : []).map(grade => {
    const menu = list.find(item => item.isSchoolWide || (item.gradeIds || []).includes(grade.id))
    return { id: grade.id, label: grade.label, status: menu?.status ?? null }
  })
}

/** Mọi khối của trường đều đã có thực đơn được BGH duyệt. */
export const isWholeWeekApproved = (grades, menus) => {
  const statuses = gradeMenuStatuses(grades, menus)
  return statuses.length > 0 && statuses.every(item => item.status === "APPROVED")
}

/**
 * Nội dung thông báo "đã duyệt" trên màn lập thực đơn, hoặc null nếu không có gì để báo.
 * - Đang lọc theo khối: chỉ báo khi thực đơn của đúng các khối đó đã được duyệt; khối đang yêu cầu chỉnh sửa
 *   hoặc chưa có thực đơn thì không hiện.
 * - Xem cả tuần: mọi khối đã duyệt thì báo toàn trường; có khối đã duyệt nhưng khối khác chưa thì nêu rõ từng khối.
 */
export function weekApprovalNotice({ weekRange, grades, menus, selectedGradeIds = [], selectedStatus = null }) {
  const range = weekRange ? ` ${weekRange}` : ""
  if (selectedGradeIds.length) {
    if (selectedStatus !== "APPROVED") return null
    const names = (grades || [])
      .filter(grade => selectedGradeIds.includes(grade.id))
      .map(grade => grade.label)
    const scope = names.length ? `của ${names.join(", ")}` : ""
    return {
      severity: "success",
      lines: [`Thực đơn tuần${range} ${scope} đã được tạo và Ban Giám hiệu duyệt thành công.`.replace(/\s+/g, " ")],
    }
  }

  const statuses = gradeMenuStatuses(grades, menus)
  if (!statuses.some(item => item.status === "APPROVED")) return null
  if (statuses.every(item => item.status === "APPROVED")) {
    return {
      severity: "success",
      lines: [`Thực đơn tuần${range} của toàn trường đã được tạo và Ban Giám hiệu duyệt thành công.`],
    }
  }

  // Gom các khối cùng trạng thái, giữ thứ tự khối.
  const groups = []
  for (const item of statuses) {
    const key = item.status ?? "NONE"
    const group = groups.find(entry => entry.key === key)
    if (group) group.labels.push(item.label)
    else groups.push({ key, status: item.status, labels: [item.label] })
  }
  return {
    severity: "warning",
    lines: [
      `Thực đơn tuần${range} theo từng khối:`,
      ...groups.map(group => `${group.labels.join(", ")}: ${statusText(group.status)}.`),
    ],
  }
}
