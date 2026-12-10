import assert from "node:assert/strict"
import { after, before, test } from "node:test"
import { createServer } from "vite"
import viteConfig from "../vite.config.js"

let server, React, render

before(async () => {
  server = await createServer({ ...viteConfig, configFile: false, plugins: [], server: { middlewareMode: true, hmr: false, ws: false }, optimizeDeps: { noDiscovery: true, entries: [] }, appType: "custom" })
  React = await import("react")
  render = (await import("react-dom/server")).renderToStaticMarkup
})

after(async () => {
  await server?.close()
})

test("TASK-30: bước 2 của NCC hiện đúng thông báo M1–M5, không nêu tên nhà cung cấp khác", async () => {
  const { SampleNotice, SAMPLE_NOTICES } = await server.ssrLoadModule("/src/pages/SUPPLIER/SupplyOrders/component/SampleSteps.jsx")
  const html = kind =>
    render(React.createElement(SampleNotice, {
      delivery: { sampleNotice: { kind, topUpLines: kind === "M1" ? [{ ingredientName: "Thịt heo", quantity: "0.5", unit: "kg" }] : [] } },
    }))
  assert.match(html("M1"), /Nhà trường cần thêm nguyên liệu để bổ sung lưu mẫu\./)
  assert.match(html("M1"), /Thịt heo: \+ 0,5 kg/)
  assert.match(html("M2"), /nhà cung cấp khác/)
  assert.match(html("M2"), /có thể cần thêm nguyên liệu để bổ sung lưu mẫu/)
  assert.match(html("M3"), /đang lập mẻ/)
  assert.match(html("M4"), /không cần thêm nguyên liệu/)
  assert.match(html("M5"), /tạm khoá/)
  assert.deepEqual(Object.keys(SAMPLE_NOTICES), ["M1", "M2", "M3", "M4", "M5"])
  assert.equal(render(React.createElement(SampleNotice, { delivery: { sampleNotice: null } })), "")
})

test("TASK-30: màn khai báo xe có bảng nguyên liệu: số đặt, thêm lưu mẫu, tổng giao", async () => {
  const { DispatchItemsTable } = await server.ssrLoadModule("/src/pages/SUPPLIER/SupplyOrders/component/SampleSteps.jsx")
  const html = render(React.createElement(DispatchItemsTable, {
    items: [
      { deliveryItemId: "a", ingredientName: "Thịt heo", sourceFacilityName: "Trại A", unit: "kg", orderedQuantity: "10", sampleTopUpQuantity: "0.5", totalQuantity: "10.5" },
      { deliveryItemId: "b", ingredientName: "Rau cải", sourceFacilityName: null, unit: "kg", orderedQuantity: "4", sampleTopUpQuantity: "0", totalQuantity: "4" },
    ],
  }))
  assert.match(html, /Thêm lưu mẫu/)
  assert.match(html, /\+ 0,5 kg/)
  assert.match(html, /10,5 kg/)
  assert.match(html, /Trại A/)
})

test("Bếp tự quản lý: thẻ lịch sử tỷ lệ hao hụt hiện người lưu, tỷ lệ cũ → mới và trạng thái áp dụng", async () => {
  const { default: Card } = await server.ssrLoadModule("/src/components/WasteRateRequest/WasteRateRequestCard.jsx")
  const { formatRatePercent } = await server.ssrLoadModule("/src/components/WasteRateRequest/wasteRateRequestFormat.js")
  assert.equal(formatRatePercent("0.1250"), "12,5%")
  const html = render(React.createElement(Card, {
    request: {
      status: "APPROVED",
      reason: "Rau mùa mưa hao nhiều",
      requestedAt: "2026-12-10T01:00:00.000Z",
      requestedBy: { fullName: "Bếp trưởng" },
      reviewedBy: null,
      reviewedAt: "2026-12-10T01:00:00.000Z",
      reviewNote: null,
      items: [
        { id: "1", ingredientName: "Rau cải", oldRate: "0.1000", newRate: "0.2500", applyStatus: "WAITING", appliedAt: null, note: null },
      ],
    },
  }))
  assert.match(html, /Bếp trưởng lưu lúc/)
  assert.doesNotMatch(html, /BGH|duyệt lúc|Ghi chú BGH/)
  assert.match(html, /Đã lưu/)
  assert.match(html, /10%/)
  assert.match(html, /25%/)
  assert.match(html, /Chờ bữa đang chạy phân bổ xong rồi tự áp dụng/)
})
