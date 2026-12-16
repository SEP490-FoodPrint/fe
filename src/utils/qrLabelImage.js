/**
 * Vẽ ảnh PNG của một nhãn QR bao bì: mã QR ở trên, bên dưới là các thông tin nhãn
 * (mã chuyển giao, nhà cung cấp, nguyên liệu, cơ sở nguồn cung, mã lô) để người nhận đối chiếu.
 */
const WIDTH = 720
const PADDING = 36
const QR_SIZE = 380
const LABEL_FONT = "600 22px Arial, sans-serif"
const VALUE_FONT = "22px Arial, sans-serif"
const LINE_HEIGHT = 32

export function labelInfoRows(label, fallbackDeliveryNo = "") {
  const facility = label.sourceFacility
  const facilityText = facility
    ? [facility.name, facility.facilityCode ? `(${facility.facilityCode})` : ""].filter(Boolean).join(" ")
    : ""
  return [
    ["Mã chuyển giao", label.deliveryNo || fallbackDeliveryNo || "—"],
    ["Nhà cung cấp", label.supplierName || "—"],
    ["Nguyên liệu", label.ingredientName || "—"],
    ["Cơ sở nguồn cung", facilityText || "—"],
    ["Mã lô", Array.isArray(label.lotCodes) && label.lotCodes.length ? label.lotCodes.join(", ") : "Chưa khai lô"],
  ]
}

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const image = new Image()
    if (!String(src || "").startsWith("data:")) {
      image.crossOrigin = "anonymous"
    }
    image.onload = () => resolve(image)
    image.onerror = () => reject(new Error("Không đọc được ảnh mã QR."))
    image.src = src
  })
}

/** Ngắt dòng theo độ rộng thực tế của canvas. */
function wrapText(context, text, maxWidth) {
  const words = String(text).split(/\s+/).filter(Boolean)
  const lines = []
  let current = ""
  for (const word of words) {
    const next = current ? `${current} ${word}` : word
    if (current && context.measureText(next).width > maxWidth) {
      lines.push(current)
      current = word
    } else current = next
  }
  if (current) lines.push(current)
  return lines.length ? lines : [""]
}

import { resolveLabelQrImageSrc } from "src/utils/publicTraceUrl"

export async function renderLabelBlob(label, fallbackDeliveryNo = "") {
  const qrSrc = resolveLabelQrImageSrc(label)
  if (!qrSrc) throw new Error("Nhãn chưa có ảnh mã QR.")
  const qr = await loadImage(qrSrc)
  const rows = labelInfoRows(label, fallbackDeliveryNo)
  const measure = document.createElement("canvas").getContext("2d")
  const textWidth = WIDTH - PADDING * 2
  measure.font = VALUE_FONT
  const laidOut = rows.map(([name, value]) => ({
    name,
    lines: wrapText(measure, value, textWidth),
  }))
  const textHeight = laidOut.reduce((sum, row) => sum + LINE_HEIGHT * (1 + row.lines.length) + 8, 0)
  const height = PADDING + QR_SIZE + 24 + textHeight + PADDING

  const canvas = document.createElement("canvas")
  canvas.width = WIDTH
  canvas.height = height
  const context = canvas.getContext("2d")
  context.fillStyle = "#ffffff"
  context.fillRect(0, 0, WIDTH, height)
  context.imageSmoothingEnabled = false
  context.drawImage(qr, (WIDTH - QR_SIZE) / 2, PADDING, QR_SIZE, QR_SIZE)

  context.textBaseline = "top"
  let y = PADDING + QR_SIZE + 24
  for (const row of laidOut) {
    context.fillStyle = "#475569"
    context.font = LABEL_FONT
    context.fillText(`${row.name}:`, PADDING, y)
    y += LINE_HEIGHT
    context.fillStyle = "#0f172a"
    context.font = VALUE_FONT
    for (const line of row.lines) {
      context.fillText(line, PADDING, y)
      y += LINE_HEIGHT
    }
    y += 8
  }
  return new Promise((resolve, reject) =>
    canvas.toBlob(blob => (blob ? resolve(blob) : reject(new Error("Không tạo được ảnh nhãn."))), "image/png"),
  )
}

export function labelFileName(label, index, fallbackDeliveryNo = "") {
  const safe = value =>
    String(value || "")
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .replace(/đ/gi, "d")
      .replace(/[^a-zA-Z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
  const parts = [safe(label.deliveryNo || fallbackDeliveryNo) || "QR", safe(label.ingredientName), String(index + 1)]
  return `${parts.filter(Boolean).join("_")}.png`
}

export function saveBlob(blob, fileName) {
  const url = URL.createObjectURL(blob)
  const link = document.createElement("a")
  link.href = url
  link.download = fileName
  document.body.appendChild(link)
  link.click()
  link.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 2000)
}
