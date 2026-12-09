// Tài xế của chuyến giao để hiện cạnh biển số xe (BE trả driverName, driverPhone; thiếu thì theo yêu cầu tuần).

const PLACEHOLDER_NAME = /^(Chưa phân công|Lái xe \(|Tài xế NCC$)/

/** 0912345678 → 0912 345 678; giá trị khác giữ nguyên. */
export const formatDriverPhone = value => {
  const phone = String(value ?? "").trim()
  return /^\d{10}$/.test(phone) ? `${phone.slice(0, 4)} ${phone.slice(4, 7)} ${phone.slice(7)}` : phone
}

/** "Nguyễn Văn An · 0912 345 678"; bỏ tên giữ chỗ ("Chưa phân công…", "Lái xe (biển số)") và SĐT "--". Không có gì thì "". */
export const driverText = (name, phone) => {
  const cleanName = String(name ?? "").trim()
  const cleanPhone = String(phone ?? "").trim()
  return [
    cleanName && !PLACEHOLDER_NAME.test(cleanName) ? cleanName : "",
    cleanPhone && cleanPhone !== "--" ? formatDriverPhone(cleanPhone) : "",
  ]
    .filter(Boolean)
    .join(" · ")
}
