import assert from "node:assert/strict"
import { after, before, test } from "node:test"
import { createServer } from "vite"

let server
let lotExpiry

before(async () => {
  server = await createServer({
    cacheDir: "/tmp/foodprint-lot-expiry-tests-vite",
    server: { middlewareMode: true, hmr: false, ws: false },
    optimizeDeps: { noDiscovery: true, entries: [] },
    appType: "custom",
  })
  lotExpiry = await server.ssrLoadModule("/src/utils/lotExpiry.js")
})

after(async () => {
  await server?.close()
})

test("nearestLotExpiry chỉ tính lô Khả dụng hoặc Sắp hết hạn (bỏ qua EXPIRED, BLOCKED, DEPLETED, DISPOSED và lô quá hạn)", () => {
  const today = "2026-12-18"
  const result = lotExpiry.nearestLotExpiry(
    [
      { status: "EXPIRED", availableQuantity: 5, expiryDate: "2026-12-10" },
      { status: "AVAILABLE", availableQuantity: 3, expiryDate: "2026-12-15" }, // quá hạn dù status AVAILABLE
      { status: "DEPLETED", availableQuantity: 0, expiryDate: "2026-12-19" },
      { status: "DISPOSED", availableQuantity: 4, expiryDate: "2026-12-19" },
      { status: "BLOCKED", availableQuantity: 10, expiryDate: "2026-12-19" },
      { status: "AVAILABLE", availableQuantity: 8, expiryDate: "2026-12-20" }, // Sắp hết hạn (còn 2 ngày)
      { status: "AVAILABLE", availableQuantity: 12, expiryDate: "2027-02-01" }, // Khả dụng
    ],
    today,
  )

  assert.equal(result.expiry, "2026-12-20")
  assert.equal(result.pendingExpiry, "2026-12-19")

  const noneLeft = lotExpiry.nearestLotExpiry(
    [
      { status: "EXPIRED", availableQuantity: 5, expiryDate: "2026-12-10" },
      { status: "DISPOSED", availableQuantity: 2, expiryDate: "2026-12-22" },
    ],
    today,
  )
  assert.deepEqual(noneLeft, { expiry: null, pendingExpiry: null })
})
