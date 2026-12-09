// Số lượng đặt đã gồm phần lưu mẫu: đặt = cần dùng + phần lấy thêm cho lưu mẫu (BE: purchased = requested + sample_top_up).
// Màn hình chỉ hiện một số lượng, kèm dòng nhỏ "gồm N lưu mẫu".

const round3 = value => Math.round(value * 1000) / 1000
const positive = value => {
  const number = Number(value)
  return Number.isFinite(number) && number > 0 ? number : 0
}

/** Số lượng đặt/giao sau khi cộng phần lưu mẫu lấy thêm; thiếu hoặc không hợp lệ coi là 0. */
export const quantityWithSample = (base, topUp) => round3(positive(base) + positive(topUp))

/** Phần dành cho lưu mẫu = phần lấy thêm + phần bù lưu mẫu đã nằm sẵn trong số lượng đặt; 0 nếu không có. */
export const sampleShare = (topUp, compensation = 0) => round3(positive(topUp) + positive(compensation))

/** Dòng nhỏ dưới số lượng: "gồm 0,3 kg lưu mẫu"; rỗng khi không có phần lưu mẫu. */
export const sampleLine = (share, unit = "", format = value => String(value).replace(".", ",")) =>
  share > 0 ? `gồm ${format(share)}${unit ? ` ${unit}` : ""} lưu mẫu` : ""
