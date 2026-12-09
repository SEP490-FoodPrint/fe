import assert from "node:assert/strict"
import { test } from "node:test"
import { preferredScope } from "../src/services/MenuService/scopePreference.js"

const menu = { dishes: [] }
const grade = (key, withData = true) => ({ key, gradeIds: [key], menu: withData ? menu : null })
const school = (withData = true) => ({ key: "school:1", gradeIds: [], menu: withData ? menu : null })

test("đúng một khối có dữ liệu: chọn khối đó, không chọn toàn trường", () => {
  assert.equal(preferredScope([school(), grade("k13"), grade("k45", false)]).key, "k13")
  assert.equal(preferredScope([school(), grade("k13", false), grade("k45")]).key, "k45")
  // Không có thực đơn toàn trường thì vẫn chọn khối có dữ liệu
  assert.equal(preferredScope([grade("k13"), grade("k45", false)]).key, "k13")
})

test("chưa khối nào có dữ liệu: chọn toàn trường", () => {
  assert.equal(preferredScope([school(), grade("k13", false), grade("k45", false)]).key, "school:1")
  assert.equal(preferredScope([school()]).key, "school:1")
})

test("từ hai khối có dữ liệu: chọn toàn trường", () => {
  assert.equal(preferredScope([school(), grade("k13"), grade("k45")]).key, "school:1")
})

test("không có phương án phù hợp thì trả null để giữ cách chọn cũ", () => {
  assert.equal(preferredScope([grade("k13"), grade("k45")]), null)
  assert.equal(preferredScope([grade("k13", false), grade("k45", false)]), null)
  assert.equal(preferredScope([school(false), grade("k13", false)]), null)
  assert.equal(preferredScope([]), null)
  assert.equal(preferredScope(undefined), null)
})
