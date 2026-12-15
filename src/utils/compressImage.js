/**
 * Nén ảnh chụp trước khi gửi: thu cạnh dài về tối đa `maxSide` px và lưu JPEG.
 * Ảnh camera điện thoại 3–5 MB còn khoảng 200–400 KB, upload nhanh hơn nhiều trên mạng di động.
 * Trình duyệt không nén được (hoặc ảnh đã nhỏ) thì trả lại file gốc.
 */
export async function compressImage(file, { maxSide = 1600, quality = 0.8, skipBelowBytes = 500 * 1024 } = {}) {
  if (!file || !["image/jpeg", "image/png"].includes(file.type)) return file
  if (typeof document === "undefined" || typeof createImageBitmap !== "function") return file
  try {
    const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" })
    const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height))
    if (scale === 1 && file.size <= skipBelowBytes) {
      bitmap.close?.()
      return file
    }
    const width = Math.max(1, Math.round(bitmap.width * scale))
    const height = Math.max(1, Math.round(bitmap.height * scale))
    const canvas = document.createElement("canvas")
    canvas.width = width
    canvas.height = height
    const context = canvas.getContext("2d")
    // Nền trắng để ảnh PNG trong suốt không thành nền đen khi lưu JPEG.
    context.fillStyle = "#ffffff"
    context.fillRect(0, 0, width, height)
    context.drawImage(bitmap, 0, 0, width, height)
    bitmap.close?.()
    const blob = await new Promise(resolve => canvas.toBlob(resolve, "image/jpeg", quality))
    if (!blob || blob.size >= file.size) return file
    const name = `${String(file.name || "anh").replace(/\.[^.]+$/, "")}.jpg`
    return new File([blob], name, { type: "image/jpeg", lastModified: file.lastModified })
  } catch {
    return file
  }
}
