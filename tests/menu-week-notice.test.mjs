import assert from "node:assert/strict"
import { test } from "node:test"
import {
  gradeMenuStatuses,
  isWholeWeekApproved,
  weekApprovalNotice,
} from "../src/pages/SCHOOL/MenuPlanning/menuWeekNotice.js"

const grades = [
  { id: "g1", label: "Khối 1" },
  { id: "g2", label: "Khối 2" },
  { id: "g3", label: "Khối 3" },
]
const menu = (status, gradeIds, isSchoolWide = false) => ({ status, gradeIds, isSchoolWide })
const range = "14/12/2026–18/12/2026"

test("gradeMenuStatuses: thực đơn toàn trường phủ mọi khối, khối chưa có thực đơn là null", () => {
  assert.deepEqual(
    gradeMenuStatuses(grades, [menu("APPROVED", ["g1"]), menu("REVISION_REQUIRED", ["g2"])]).map(item => item.status),
    ["APPROVED", "REVISION_REQUIRED", null],
  )
  assert.ok(gradeMenuStatuses(grades, [menu("PENDING_APPROVAL", [], true)]).every(item => item.status === "PENDING_APPROVAL"))
})

test("xem cả tuần: khối chưa có thực đơn thì chưa tính là cả tuần đã duyệt", () => {
  assert.equal(isWholeWeekApproved(grades, [menu("APPROVED", ["g1", "g2"])]), false)
  assert.equal(isWholeWeekApproved(grades, [menu("APPROVED", ["g1", "g2"]), menu("APPROVED", ["g3"])]), true)
  assert.equal(isWholeWeekApproved(grades, []), false)
})

test("lọc theo khối: chỉ báo khi thực đơn khối đó đã duyệt", () => {
  const base = { weekRange: range, grades, menus: [], selectedGradeIds: ["g1"] }
  const ok = weekApprovalNotice({ ...base, selectedStatus: "APPROVED" })
  assert.equal(ok.severity, "success")
  assert.deepEqual(ok.lines, [`Thực đơn tuần ${range} của Khối 1 đã được tạo và Ban Giám hiệu duyệt thành công.`])
  for (const selectedStatus of ["REVISION_REQUIRED", "REVISION_REQUESTED", "PENDING_APPROVAL", "DRAFT", null]) {
    assert.equal(weekApprovalNotice({ ...base, selectedStatus }), null, String(selectedStatus))
  }
})

test("xem cả tuần: mọi khối đã duyệt thì báo toàn trường", () => {
  const notice = weekApprovalNotice({
    weekRange: range,
    grades,
    menus: [menu("APPROVED", ["g1", "g2"]), menu("APPROVED", ["g3"])],
  })
  assert.equal(notice.severity, "success")
  assert.deepEqual(notice.lines, [`Thực đơn tuần ${range} của toàn trường đã được tạo và Ban Giám hiệu duyệt thành công.`])
})

test("xem cả tuần: có khối đã duyệt, khối khác chưa thì nêu rõ từng khối", () => {
  const notice = weekApprovalNotice({
    weekRange: range,
    grades,
    menus: [menu("APPROVED", ["g1"]), menu("REVISION_REQUIRED", ["g2"])],
  })
  assert.equal(notice.severity, "warning")
  assert.deepEqual(notice.lines, [
    `Thực đơn tuần ${range} theo từng khối:`,
    "Khối 1: đã được Ban Giám hiệu duyệt.",
    "Khối 2: Ban Giám hiệu yêu cầu chỉnh sửa.",
    "Khối 3: chưa có thực đơn.",
  ])
  // Khối cùng trạng thái được gộp
  const grouped = weekApprovalNotice({ weekRange: range, grades, menus: [menu("APPROVED", ["g1", "g2"])] })
  assert.deepEqual(grouped.lines.slice(1), [
    "Khối 1, Khối 2: đã được Ban Giám hiệu duyệt.",
    "Khối 3: chưa có thực đơn.",
  ])
})

test("xem cả tuần: chưa khối nào được duyệt thì không báo", () => {
  assert.equal(weekApprovalNotice({ weekRange: range, grades, menus: [menu("PENDING_APPROVAL", ["g1"])] }), null)
  assert.equal(weekApprovalNotice({ weekRange: range, grades, menus: [] }), null)
})
