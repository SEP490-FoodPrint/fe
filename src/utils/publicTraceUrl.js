const PUBLIC_DELIVERY_ITEM_PATH_PREFIX = "/api/public/delivery-items/";
const LOOPBACK_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]", "::1"]);

export function isLoopbackHostname(hostname) {
  return LOOPBACK_HOSTS.has(String(hostname || "").toLowerCase());
}

function defaultBrowserOrigin() {
  return typeof window !== "undefined" && window.location?.origin
    ? window.location.origin
    : "";
}

/**
 * Chuẩn hóa link truy xuất nhãn bao bì QR theo cổng FE đang chạy khi ở môi trường local/loopback.
 * Giữ nguyên URL tên miền thật ở production; chỉ thay origin nếu URL cũ/trước đó trỏ localhost/127.0.0.1.
 */
export function resolvePublicTraceUrl(
  rawUrl,
  token = "",
  currentOrigin = defaultBrowserOrigin(),
) {
  const origin = String(currentOrigin || "").trim().replace(/\/+$/, "");
  const raw = String(rawUrl || "").trim();

  if (!raw) {
    if (!token) return "";
    return origin
      ? `${origin}${PUBLIC_DELIVERY_ITEM_PATH_PREFIX}${token}`
      : `${PUBLIC_DELIVERY_ITEM_PATH_PREFIX}${token}`;
  }

  if (raw.startsWith("/") && !raw.startsWith("//")) {
    return origin ? `${origin}${raw}` : raw;
  }

  try {
    const parsed = new URL(raw);
    if (
      origin &&
      isLoopbackHostname(parsed.hostname) &&
      parsed.pathname.startsWith(PUBLIC_DELIVERY_ITEM_PATH_PREFIX)
    ) {
      return `${origin}${parsed.pathname}${parsed.search}${parsed.hash}`;
    }
    return parsed.toString();
  } catch {
    return raw;
  }
}

/**
 * Chọn ảnh QR hiển thị: dùng qrImageDataUrl từ BE nếu traceUrl chưa bị đổi cổng;
 * nếu traceUrl đã đổi sang cổng FE hiện tại thì vẽ mã QR khớp URL mới.
 */
export function resolveLabelQrImageSrc(label, resolvedTraceUrl = label?.traceUrl) {
  const rawUrl = String(label?.rawTraceUrl || label?.traceUrl || "").trim();
  const nextUrl = String(resolvedTraceUrl || "").trim();
  const matchesOriginalUrl = !rawUrl || !nextUrl || rawUrl === nextUrl;

  if (matchesOriginalUrl && label?.qrImageDataUrl) {
    return label.qrImageDataUrl;
  }

  const payload = nextUrl || label?.qrToken || label?.ingredientName || "";
  if (!payload) return "";
  return `https://api.qrserver.com/v1/create-qr-code/?size=220x220&margin=4&data=${encodeURIComponent(payload)}`;
}
