import assert from "node:assert/strict"
import test from "node:test"
import {
  standardQuantityIssue,
  standardThreshold,
  uniformRecipeUnit,
} from "../src/pages/SCHOOL/DishCatalog/component/dishStandardRules.js"
import { NO_DATA_TEXT } from "../src/constants/ui.js"
import {
  formatSampleQuantity,
  minimumSampleQuantity,
  sampleQuantityError,
  sampleUnitOptions,
  selectedSampleUnit,
} from "../src/utils/sampleRules.js"

const units = [
  { symbol: "g", group: "MASS", status: "ACTIVE", aliases: ["gam"] },
  { symbol: "kg", group: "MASS", status: "ACTIVE" },
  { symbol: "ml", group: "VOLUME", status: "ACTIVE" },
  { symbol: "cái", group: "COUNT", status: "ACTIVE", aliases: ["chiếc"] },
  { symbol: "quả", group: "COUNT", status: "ACTIVE", aliases: ["trái"] },
  { symbol: "hộp", group: "COUNT", status: "ACTIVE" },
  { symbol: "gói", group: "COUNT", status: "INACTIVE" },
]

const line = (requiredQuantity, unit) => ({ requiredQuantity, unit })

test("a count standard equals the sum of matching lines when present", () => {
  const bread = [line("1", "cái"), line("20", "g")]
  assert.equal(standardQuantityIssue(bread, "1", "cái", "COUNT", units), "")
  assert.match(standardQuantityIssue(bread, "2", "cái", "COUNT", units), /phải bằng 1 cái/)
  assert.equal(standardQuantityIssue(bread, "0.5", "hộp", "COUNT", units), "")
  const aliases = [line("0.1", "chiếc"), line("0.2", " CÁI "), bread[1]]
  assert.equal(standardQuantityIssue(aliases, "0.3", "cái", "COUNT", units), "")
  assert.deepEqual(standardThreshold([line("1", " Xét ")], "xét", "OTHER", units), {
    total: 1,
    comparison: "lớn hơn hoặc bằng",
  })
})

test("mass and volume keep the inclusive or strict threshold", () => {
  const grams = [line("50", "g"), line("20", "gam"), line("2", "g")]
  assert.deepEqual(standardThreshold(grams, "g", "MASS", units), {
    total: 72,
    comparison: "lớn hơn hoặc bằng",
  })
  assert.equal(standardQuantityIssue(grams, "72", "g", "MASS", units), "")
  assert.match(standardQuantityIssue(grams, "71.9", "g", "MASS", units), /hoặc bằng 72 g/)
  const mixed = [...grams, line("5", "ml"), line("1", "quả")]
  assert.match(standardQuantityIssue(mixed, "72", "g", "MASS", units), /lớn hơn 72 g/)
  assert.equal(standardQuantityIssue(mixed, "72.001", "g", "MASS", units), "")
  assert.equal(standardQuantityIssue(mixed, "5.5", "ml", "VOLUME", units), "")
  assert.equal(standardQuantityIssue(grams, "0.5", "kg", "MASS", units), "")
  assert.notEqual(standardQuantityIssue(grams, "0", "g", "MASS", units), "")
  assert.notEqual(standardQuantityIssue(grams, "100.0001", "g", "MASS", units), "")
})

test("only uniform catalog units can lock the standard", () => {
  const uniform = (...symbols) => uniformRecipeUnit(symbols.map(unit => ({ unit })), units)
  assert.equal(uniform("quả", "quả"), "quả")
  assert.equal(uniform("quả", "trái"), "quả")
  assert.equal(uniform("g", "kg"), "g")
  assert.equal(uniform("g", "quả"), null)
  assert.equal(uniform("?", "?"), null)
})

test("manual samples keep g/ml minimums and accept count decimals up to three places", () => {
  assert.match(sampleQuantityError("90", "g", "MASS"), /100 g \(QĐ 1246\/QĐ-BYT\)/)
  assert.equal(sampleQuantityError("150", "ml", "VOLUME"), "")
  assert.equal(minimumSampleQuantity("hộp"), 0)
  assert.equal(sampleQuantityError("0.5", "hộp", "COUNT"), "")
  assert.match(sampleQuantityError("0", "hộp", "COUNT"), /số dương/)
  assert.match(sampleQuantityError("0.1234", "hộp", "COUNT"), /tối đa 3/)
  assert.equal(sampleQuantityError("1", "kg", "MASS"), "Đơn vị mẫu lưu phải là g, ml hoặc đơn vị đếm.")
})

test("manual options use the active catalog", () => {
  const options = sampleUnitOptions(units)
  assert.deepEqual(options.map(unit => unit.symbol), ["g", "ml", "cái", "quả", "hộp"])
  assert.equal(selectedSampleUnit(options, "trái").symbol, "quả")
  assert.equal(selectedSampleUnit(options, "kg").symbol, "g")
})

test("sample display converts legacy mass and volume and preserves count units", () => {
  assert.equal(formatSampleQuantity("0.1", "kg"), "100 g")
  assert.equal(formatSampleQuantity("0.15", "l"), "150 ml")
  assert.equal(formatSampleQuantity("1.5", "hộp"), "1.5 hộp")
  assert.equal(formatSampleQuantity("0.5", "cái"), "0.5 cái")
  assert.equal(formatSampleQuantity(null, "g"), NO_DATA_TEXT)
  assert.equal(formatSampleQuantity("0.5", null), NO_DATA_TEXT)
})
