import assert from "node:assert/strict"
import test from "node:test"
import { NO_DATA_TEXT } from "../src/constants/ui.js"
import {
  DEFAULT_WEEK_LABELS, TIMELINE_MENU_LABELS, buildSendTimeline, formatDayLabel, formatQuantity,
  formatWeekRange, getEmptyCellLabel, getVisibleBatchStatus, shiftWeek,
} from "../src/pages/SUPPLIER/SupplyForecast/forecastView.js"

test("định dạng tuần và chuyển tuần qua ranh giới năm", () => {
  assert.equal(formatWeekRange("2026-12-28"), "28/12–03/01")
  assert.equal(formatDayLabel("2027-01-03"), "CN 03/01")
  assert.equal(shiftWeek("2026-12-28", 1), "2027-01-04")
  assert.equal(shiftWeek("2027-01-04", -1), "2026-12-28")
  assert.equal(formatWeekRange("2026-02-30"), NO_DATA_TEXT)
  assert.equal(shiftWeek(null, 1), null)
})

test("hiển thị thứ và ngày đầy đủ trong chi tiết đợt giao", () => {
  assert.equal(formatDayLabel("2026-12-28", { long: true }), "Thứ Hai ngày 28/12")
  assert.equal(formatDayLabel("2027-01-03", { long: true }), "Chủ nhật ngày 03/01")
  assert.equal(formatDayLabel("2026-02-30", { long: true }), NO_DATA_TEXT)
})

test("xen kẽ lượt gửi của nhiều trường theo giờ gửi đơn", () => {
  const schools = [
    {
      schoolName: "B",
      batch1: { start: "05:00", end: "06:00" },
      batch2: { start: "07:30", end: "09:30" },
    },
    {
      schoolName: "A",
      batch1: { start: "04:30", end: "06:30" },
      batch2: { start: "08:00", end: "09:00" },
    },
  ]
  const entries = buildSendTimeline(schools)

  assert.deepEqual(entries.map(({ school, batchNo, start, end }) => [
    school.schoolName, batchNo, start, end,
  ]), [
    ["A", 1, "04:30", "06:30"],
    ["B", 1, "05:00", "06:00"],
    ["B", 2, "07:30", "09:30"],
    ["A", 2, "08:00", "09:00"],
  ])
})

test("xếp lượt thiếu giờ gửi đơn ở cuối, kể cả khi có giờ giao xong", () => {
  const school = {
    schoolName: "A",
    batch1: { start: null, end: "05:30" },
    batch2: null,
  }
  const otherSchool = {
    schoolName: "B",
    batch1: { start: "08:00", end: null },
    batch2: { start: "09:00", end: "10:00" },
  }

  assert.deepEqual(buildSendTimeline([school, otherSchool]), [
    { school: otherSchool, batchNo: 1, start: "08:00", end: null },
    { school: otherSchool, batchNo: 2, start: "09:00", end: "10:00" },
    { school, batchNo: 1, start: null, end: "05:30" },
    { school, batchNo: 2, start: null, end: null },
  ])
})

test("cùng giờ gửi đơn thì xếp theo đợt rồi theo tên trường", () => {
  const schools = [
    { schoolName: "B", batch1: { start: "05:00", end: "06:00" }, batch2: { start: "05:00", end: "06:00" } },
    { schoolName: "A", batch1: { start: "05:00", end: "07:00" }, batch2: { start: "05:00", end: "07:00" } },
  ]

  assert.deepEqual(buildSendTimeline(schools).map(({ school, batchNo }) => [
    school.schoolName, batchNo,
  ]), [["A", 1], ["B", 1], ["A", 2], ["B", 2]])
})

test("nhãn ngày và nhãn timeline khớp trạng thái thực đơn", () => {
  const messages = {
    NO_MENU: "Trường chưa lên thực đơn",
    PARTIAL_MENU: "Trường chưa lên đủ thực đơn cho toàn trường (đã duyệt 1/2 khối)",
    DATA_INCOMPLETE: "Dữ liệu thực đơn của trường chưa đầy đủ",
    MEAL_PAUSED: "Nghỉ bán trú",
    OUT_OF_CONTRACT: "Ngoài thời hạn hợp đồng",
    OK: "Không có nguyên liệu do bạn cung cấp",
  }
  for (const [menuStatus, expected] of Object.entries(messages)) {
    assert.equal(getEmptyCellLabel({ menuStatus, approvedGrades: 1, totalGrades: 2 }, "NONE"), expected)
  }
  assert.equal(getEmptyCellLabel({ menuStatus: "OK" }, null), NO_DATA_TEXT)
  assert.equal(TIMELINE_MENU_LABELS.NO_MENU, "Chưa lên thực đơn")
  assert.equal(TIMELINE_MENU_LABELS.PARTIAL_MENU, "Chưa đủ thực đơn")
  assert.equal(TIMELINE_MENU_LABELS.MEAL_PAUSED, "Nghỉ bán trú cả tuần")
  assert.equal(DEFAULT_WEEK_LABELS.NONE, "Trường chưa có tuần nào có thực đơn đã duyệt")
})

test("giữ ô đã đặt khi thiếu thực đơn hoặc tạm dừng, chỉ hiện dự trù khi đủ dữ liệu", () => {
  assert.equal(getVisibleBatchStatus("NO_MENU", "ORDERED", true), "ORDERED")
  assert.equal(getVisibleBatchStatus("PARTIAL_MENU", "FORECAST", false), "NONE")
  assert.equal(getVisibleBatchStatus("OK", "FORECAST", true), "NONE")
  assert.equal(getVisibleBatchStatus("OK", "FORECAST", false), "FORECAST")
  // Đã giao (trường đã kiểm tra xong) hiện như đơn đã đặt, kể cả khi tạm dừng dự trù.
  assert.equal(getVisibleBatchStatus("OK", "DELIVERED", false), "DELIVERED")
  assert.equal(getVisibleBatchStatus("NO_MENU", "DELIVERED", true), "DELIVERED")
})

test("ô chưa đặt hiển thị nhãn tạm dừng và giữ nhãn ngày ngoại lệ", () => {
  const pausedLabel = "Đang tạm dừng — không hiển thị dự trù"
  assert.equal(getEmptyCellLabel({ menuStatus: "OK" }, "NONE", true), pausedLabel)
  assert.equal(getEmptyCellLabel({ menuStatus: "OK" }, "FORECAST", true), pausedLabel)
  assert.equal(getEmptyCellLabel({ menuStatus: "NO_MENU" }, "NONE", true), pausedLabel)
  assert.equal(getEmptyCellLabel({ menuStatus: "MEAL_PAUSED" }, "NONE", true), "Nghỉ bán trú")
  assert.equal(getEmptyCellLabel({ menuStatus: "OUT_OF_CONTRACT" }, "NONE", true), "Ngoài thời hạn hợp đồng")
})

test("hiển thị lượng kiểu vi-VN và giữ số 0 từ API", () => {
  assert.equal(formatQuantity(12345.6789), "12.345,679")
  assert.equal(formatQuantity(0), "0")
  assert.equal(formatQuantity(null), NO_DATA_TEXT)
  assert.equal(formatQuantity(undefined), NO_DATA_TEXT)
})
