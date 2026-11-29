import assert from "node:assert/strict"
import { test } from "node:test"
import { storageEditBlock, storedSampleCount } from "../src/pages/SCHOOL/KitchenCooking/SampleStorage/storageEditLock.js"

test("tủ còn mẫu chưa hủy thì chặn sửa", () => {
  assert.equal(storageEditBlock({ storedSamples: 3 }), "Tủ còn 3 mẫu chưa hủy. Hủy hết mẫu rồi mới sửa tủ.")
  assert.equal(storageEditBlock({ retainedSamples: [{}, {}] }), "Tủ còn 2 mẫu chưa hủy. Hủy hết mẫu rồi mới sửa tủ.")
})

test("mọi mẫu đã hủy thì cho sửa", () => {
  for (const unit of [{ storedSamples: 0 }, { retainedSamples: [] }, {}, null])
    assert.equal(storageEditBlock(unit), "")
  assert.equal(storedSampleCount({ storedSamples: 0, retainedSamples: [{}] }), 0)
})
