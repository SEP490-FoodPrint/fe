import assert from "node:assert/strict";
import test from "node:test";
import {
  formatAllocationDecimal,
  sumAllocationPortions,
  compareAllocationPortions,
} from "../src/utils/allocationDecimal.js";

test("decimal portions preserve exact hundredth totals", () => {
  assert.equal(sumAllocationPortions(["16.67", "33.33"]), "50.00");
  assert.equal(sumAllocationPortions(["0.10", "0.20"]), "0.30");
  assert.equal(compareAllocationPortions("50.00", 50), 0);
  assert.equal(formatAllocationDecimal("16.67"), "16,67");
  assert.equal(formatAllocationDecimal("33.33"), "33,33");
  assert.equal(formatAllocationDecimal("1000.000000000", 3), "1000");
  assert.throws(() => sumAllocationPortions(["16.677"]));
});

test("allocation display drops trailing zeros", () => {
  for (const value of ["30", "30.00", "30.004", 30]) assert.equal(formatAllocationDecimal(value), "30");
  assert.equal(formatAllocationDecimal("30.5"), "30,5");
  assert.equal(formatAllocationDecimal("30.50"), "30,5");
  assert.equal(formatAllocationDecimal(30.5), "30,5");
  assert.equal(formatAllocationDecimal("0.005"), "0,01");
  assert.equal(formatAllocationDecimal("0.995"), "1");
  assert.equal(formatAllocationDecimal("0"), "0");
  assert.equal(formatAllocationDecimal("1.250", 3), "1,25");
  assert.equal(formatAllocationDecimal("-1"), "—");
  assert.equal(formatAllocationDecimal("abc"), "—");
});
