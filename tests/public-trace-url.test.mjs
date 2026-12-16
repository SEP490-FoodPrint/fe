import assert from "node:assert/strict";
import test from "node:test";
import {
  resolveLabelQrImageSrc,
  resolvePublicTraceUrl,
} from "../src/utils/publicTraceUrl.js";

void test("resolvePublicTraceUrl rewrites loopback trace URLs to running FE origin", () => {
  const token = "a".repeat(64);
  assert.equal(
    resolvePublicTraceUrl(
      `http://localhost:3002/api/public/delivery-items/${token}`,
      token,
      "http://localhost:3001",
    ),
    `http://localhost:3001/api/public/delivery-items/${token}`,
  );
  assert.equal(
    resolvePublicTraceUrl(
      `http://127.0.0.1:5000/api/public/delivery-items/${token}`,
      token,
      "http://localhost:3003/",
    ),
    `http://localhost:3003/api/public/delivery-items/${token}`,
  );
  assert.equal(
    resolvePublicTraceUrl("", token, "http://localhost:3001"),
    `http://localhost:3001/api/public/delivery-items/${token}`,
  );
});

void test("resolvePublicTraceUrl preserves non-loopback production trace URLs", () => {
  const prodUrl = "https://trace.foodprint.vn/api/public/delivery-items/abc";
  assert.equal(
    resolvePublicTraceUrl(prodUrl, "abc", "https://app.foodprint.vn"),
    prodUrl,
  );
});

void test("resolveLabelQrImageSrc uses BE dataUrl only when URL matches resolved origin", () => {
  const dataUrl = "data:image/png;base64,iVBORw0KGgo=";
  const same = {
    rawTraceUrl: "http://localhost:3001/api/public/delivery-items/abc",
    traceUrl: "http://localhost:3001/api/public/delivery-items/abc",
    qrImageDataUrl: dataUrl,
  };
  assert.equal(resolveLabelQrImageSrc(same), dataUrl);

  const stalePort = {
    rawTraceUrl: "http://localhost:3002/api/public/delivery-items/abc",
    traceUrl: "http://localhost:3001/api/public/delivery-items/abc",
    qrImageDataUrl: dataUrl,
  };
  const nextSrc = resolveLabelQrImageSrc(stalePort);
  assert.notEqual(nextSrc, dataUrl);
  assert.ok(nextSrc.includes(encodeURIComponent(stalePort.traceUrl)));
});
