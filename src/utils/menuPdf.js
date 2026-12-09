// Xuất thực đơn tuần ra PDF cho Ban Giám hiệu: dựng biên bản A4 dọc (mỗi thực đơn / khối một trang, nội dung dạng bảng, chữ ký ở cuối trang cuối)
// rồi mở hộp thoại in của trình duyệt (chọn "Lưu dưới dạng PDF"). Chữ trong PDF là văn bản thật,
// hiển thị đúng tiếng Việt, không cần thư viện tạo PDF.

import { mealLabel, orderMealCodes } from "./schoolMeals.js"

const escapeHtml = (value) =>
  String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;")

const WEEKDAYS = ["Chủ nhật", "Thứ Hai", "Thứ Ba", "Thứ Tư", "Thứ Năm", "Thứ Sáu", "Thứ Bảy"]

// Đọc ngày ở các dạng API trả về: "2026-11-23" (ISO), "23/11/2026" và "14:30 20/11/26" (vi-VN) → [năm, tháng, ngày]
export const dateParts = (value) => {
  const text = String(value || "")
  const iso = /(\d{4})-(\d{1,2})-(\d{1,2})/.exec(text)
  if (iso) return [Number(iso[1]), Number(iso[2]), Number(iso[3])]
  const vn = /(\d{1,2})\/(\d{1,2})\/(\d{2,4})/.exec(text)
  if (vn) {
    const year = Number(vn[3])
    return [year < 100 ? 2000 + year : year, Number(vn[2]), Number(vn[1])]
  }
  return [0, 0, 0]
}

/** "2026-11-23" → "23/11/2026" */
export const formatPdfDate = (iso) => {
  const [year, month, day] = dateParts(iso)
  if (!year) return ""
  return `${String(day).padStart(2, "0")}/${String(month).padStart(2, "0")}/${year}`
}

/** "2026-11-23" → { weekday: "Thứ Hai", date: "23/11" } (không phụ thuộc múi giờ máy) */
export const pdfDayLabel = (iso) => {
  const [year, month, day] = dateParts(iso)
  if (!year) return { weekday: "", date: "" }
  return {
    weekday: WEEKDAYS[new Date(Date.UTC(year, month - 1, day)).getUTCDay()],
    date: `${String(day).padStart(2, "0")}/${String(month).padStart(2, "0")}`,
  }
}

const scopeLabel = (menu) =>
  menu.isSchoolWide || !menu.grades?.length ? "Toàn trường" : menu.grades.map((grade) => grade.name).join(", ")

// Chữ viết tắt khi trường chưa có logo: bỏ các từ chung ("Trường Tiểu học", "THCS"...),
// một từ viết hoa kiểu "FoodPrint" lấy các chữ hoa → "FP"; còn lại lấy chữ đầu của 2 từ cuối.
const COMMON_WORDS = new Set(["trường", "tiểu", "học", "trung", "cơ", "sở", "phổ", "thông", "mầm", "non", "thcs", "thpt", "liên", "cấp"])
export const schoolInitials = (name) => {
  const words = String(name || "").split(/\s+/).filter((word) => word && !COMMON_WORDS.has(word.toLowerCase()))
  if (!words.length) return "FP"
  if (words.length === 1) {
    const capitals = words[0].replace(/[^A-ZÀ-Ỹ]/g, "")
    return (capitals.length >= 2 ? capitals : words[0]).slice(0, 2).toUpperCase()
  }
  return words.slice(-2).map((word) => word[0]).join("").toUpperCase()
}
const initials = schoolInitials

function dayMealsForPdf(day, schoolMeals = []) {
  if (Array.isArray(day?.meals)) {
    const ordered = orderMealCodes(day.meals.map((m) => m?.mealType), schoolMeals)
    return ordered.map((code) => {
      const entry = day.meals.find((m) => m?.mealType === code) || {}
      return {
        mealType: code,
        label: mealLabel(code, schoolMeals, entry.mealName),
        dishes: entry.dishes || [],
      }
    })
  }
  return []
}

/** "2026-11-23" → "ngày 23 tháng 11 năm 2026" (dùng trong lời văn của biên bản) */
export const formatPdfLongDate = (iso) => {
  const [year, month, day] = dateParts(iso)
  return year ? `ngày ${day} tháng ${month} năm ${year}` : ""
}

const dishCell = (dishes) =>
  dishes?.length
    ? `<ul class="dishes">${dishes.map((dish) => `<li>${escapeHtml(dish.name)}</li>`).join("")}</ul>`
    : `<span class="empty">—</span>`

// Bảng thực đơn: mỗi dòng một ngày, mỗi cột một bữa ăn (A4 dọc nên ngày xếp theo dòng).
function menuTable({ days, orderedMealCodes, mealColumns, schoolMeals }) {
  const mealWidth = Math.floor(70 / Math.max(orderedMealCodes.length, 1))
  const head = orderedMealCodes
    .map((code) => `<th>${escapeHtml(mealLabel(code, schoolMeals))}</th>`)
    .join("")
  const rows = days
    .map((day, dayIndex) => {
      const label = pdfDayLabel(day.date)
      const dayItems = mealColumns[dayIndex] || []
      const cells = orderedMealCodes
        .map((code) => `<td>${dishCell((dayItems.find((entry) => entry.mealType === code) || {}).dishes)}</td>`)
        .join("")
      return `<tr>
          <td class="day-cell"><strong>${escapeHtml(day.shortLabel || label.weekday)}</strong><br />${escapeHtml(label.date)}</td>
          ${cells}
          <td class="num">${(Number(day.portions) || 0).toLocaleString("vi-VN")}</td>
        </tr>`
    })
    .join("")
  return `<table class="menu-table">
      <colgroup><col style="width:15%" />${orderedMealCodes.map(() => `<col style="width:${mealWidth}%" />`).join("")}<col style="width:15%" /></colgroup>
      <thead><tr><th>Thứ, ngày</th>${head}<th>Số suất</th></tr></thead>
      <tbody>${rows}</tbody>
    </table>`
}

// Khối ký duy nhất của biên bản: chỉ đặt ở cuối trang cuối.
function signBlock(menu) {
  const reviewedAt = menu?.approval?.reviewedAt
  const dateText = reviewedAt
    ? `${escapeHtml(formatPdfLongDate(reviewedAt))}`
    : "ngày ...... tháng ...... năm ......"
  return `<footer class="signs">
      <div class="signs-box">
        <div class="sign-date">${dateText}</div>
        <div class="sign-role">Ban Giám hiệu</div>
        <div class="sign-hint">(Ký, ghi rõ họ tên)</div>
        <div class="sign-name">${escapeHtml(menu?.approval?.approver || "")}</div>
      </div>
    </footer>`
}

function menuPage({ menu, school, week, schoolMeals = [], isLast = false }) {
  const days = menu.days || []
  const mealColumns = days.map((day) => dayMealsForPdf(day, schoolMeals))
  const codesWithDishes = mealColumns.flatMap((items) =>
    items.filter((item) => item.dishes?.length).map((item) => item.mealType),
  )
  const fallbackCodes = mealColumns.flatMap((items) => items.map((item) => item.mealType))
  const orderedMealCodes = orderMealCodes(
    codesWithDishes.length ? codesWithDishes : fallbackCodes,
    schoolMeals,
  )
  const totalPortions = days.reduce((sum, day) => sum + (Number(day.portions) || 0), 0)
  const weekTitle = week.weekNumber ? `Tuần ${week.weekNumber}` : "Thực đơn tuần"
  const range = week.weekStartDate ? `${formatPdfDate(week.weekStartDate)} – ${formatPdfDate(week.weekEndDate)}` : ""
  const schoolName = school.name || "Trường học"
  const logo = school.logoUrl
    ? `<img class="logo" src="${escapeHtml(school.logoUrl)}" alt="" onerror="this.replaceWith(Object.assign(document.createElement('div'),{className:'logo logo-fallback',textContent:'${escapeHtml(initials(school.name))}'}))" />`
    : `<div class="logo logo-fallback">${escapeHtml(initials(school.name))}</div>`
  const contact = [school.address, school.phone && `ĐT: ${school.phone}`, school.email].filter(Boolean)

  return `
  <section class="page">
    <header class="head">
      <div class="head-left">
        ${logo}
        <div>
          <div class="school-name">${escapeHtml(schoolName)}</div>
          ${contact.length ? `<div class="school-contact">${contact.map(escapeHtml).join(" · ")}</div>` : ""}
        </div>
      </div>
      <div class="head-right">
        <div class="nation">CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM</div>
        <div class="motto">Độc lập – Tự do – Hạnh phúc</div>
      </div>
    </header>

    <div class="doc-title">
      <h1>BIÊN BẢN</h1>
      <div class="doc-subtitle">Phê duyệt thực đơn bán trú ${escapeHtml(weekTitle.toLowerCase())}${range ? ` (${escapeHtml(range)})` : ""}</div>
      ${menu.title ? `<div class="doc-menu-title">${escapeHtml(menu.title)}</div>` : ""}
    </div>

    <p class="lead">Căn cứ thực đơn bán trú do nhà trường lập, Ban Giám hiệu ${escapeHtml(schoolName)} xem xét thực đơn ${escapeHtml(weekTitle.toLowerCase())} với nội dung như sau:</p>

    <h2>I. Thông tin chung</h2>
    <table class="info-table">
      <tr><th>Đối tượng áp dụng</th><td>${escapeHtml(scopeLabel(menu))}</td></tr>
      <tr><th>Thời gian phục vụ</th><td>${escapeHtml(menu.summary?.servingPeriod || range)}</td></tr>
      <tr><th>Tổng số suất</th><td>${totalPortions.toLocaleString("vi-VN")} suất</td></tr>
    </table>

    <h2>II. Nội dung thực đơn</h2>
    ${menuTable({ days, orderedMealCodes, mealColumns, schoolMeals })}
    ${isLast ? signBlock(menu) : ""}
  </section>`
}

// Lề giấy 0: trình duyệt không còn chỗ in đường dẫn, ngày giờ, tên file ở đầu / cuối trang
const PAGE_RULE = "@page { size: A4 portrait; margin: 0; }"

// Quy tắc viết như trang độc lập ("body", "*", ".page"...); khi in trong app được giới hạn trong
// khung .fp-menu-pdf để không ảnh hưởng giao diện app. Kiểu biên bản: chữ Times, bảng viền đen.
const RAW_STYLES = `
  * { box-sizing: border-box; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  body { margin: 0; color: #000; font-family: "Times New Roman", Times, serif; font-size: 13px; line-height: 1.45; background: #fff; }
  .page { display: flex; flex-direction: column; gap: 10px; min-height: 296mm; padding: 16mm 18mm 18mm; page-break-after: always; break-after: page; }
  .page:last-child { page-break-after: auto; break-after: auto; }
  .head { display: grid; grid-template-columns: 1fr 1fr; align-items: start; gap: 12px; }
  .head-left { display: flex; align-items: center; gap: 10px; min-width: 0; }
  .logo { width: 46px; height: 46px; border-radius: 50%; object-fit: cover; background: #fff; border: 1px solid #94a3b8; flex-shrink: 0; }
  .logo-fallback { display: flex; align-items: center; justify-content: center; color: #0f766e; font-weight: 700; font-size: 15px; }
  .school-name { font-size: 13px; font-weight: 700; text-transform: uppercase; }
  .school-contact { margin-top: 2px; font-size: 11px; color: #334155; }
  .head-right { text-align: center; }
  .nation { font-size: 12.5px; font-weight: 700; }
  .motto { margin-top: 2px; font-size: 13px; font-weight: 700; text-decoration: underline; text-underline-offset: 3px; }
  .doc-title { margin-top: 14px; text-align: center; }
  h1 { margin: 0; padding: 0; color: #000; font-family: inherit; font-size: 22px; line-height: 1.2; font-weight: 700; letter-spacing: 2px; }
  .doc-subtitle { margin-top: 4px; font-size: 14px; font-weight: 700; }
  .doc-menu-title { margin-top: 2px; font-size: 12.5px; font-style: italic; }
  .lead { margin: 6px 0 0; text-align: justify; }
  h2 { margin: 8px 0 2px; font-size: 13.5px; font-weight: 700; }
  table { width: 100%; border-collapse: collapse; }
  th, td { border: 1px solid #000; padding: 6px 8px; vertical-align: top; text-align: left; }
  th { background: #f1f5f9; font-weight: 700; text-align: center; }
  .info-table th { width: 32%; text-align: left; background: #f8fafc; }
  .menu-table { table-layout: fixed; }
  .menu-table thead th { vertical-align: middle; }
  .menu-table .day-cell { text-align: center; white-space: nowrap; }
  .menu-table .num { text-align: center; vertical-align: middle; }
  .menu-table tr { page-break-inside: avoid; break-inside: avoid; }
  .dishes { margin: 0; padding-left: 14px; }
  .dishes li { margin: 0 0 3px; }
  .empty { color: #64748b; }
  .signs { margin-top: 22px; display: flex; justify-content: flex-end; page-break-inside: avoid; break-inside: avoid; }
  .signs-box { width: 46%; text-align: center; }
  .sign-date { font-style: italic; margin-bottom: 4px; }
  .sign-role { font-weight: 700; text-transform: uppercase; }
  .sign-hint { margin-top: 2px; font-style: italic; font-size: 12px; }
  .sign-name { margin-top: 64px; font-weight: 700; }
`

const SCOPE = ".fp-menu-pdf"

/** Giới hạn CSS trong khung in: "body" → khung, "*" → khung và mọi phần tử con, còn lại thêm tiền tố. */
export const scopeStyles = (css, scope = SCOPE) =>
  css.replace(/\/\*[\s\S]*?\*\//g, "").replace(/([^{}]+)\{/g, (_, selectors) =>
    `${selectors
      .split(",")
      .map((selector) => {
        const item = selector.trim()
        if (item === "body") return scope
        if (item === "*") return `${scope}, ${scope} *`
        return `${scope} ${item}`
      })
      .join(", ")} {`,
  )

const STYLES = scopeStyles(RAW_STYLES)

/** Phần thân để in: các trang thực đơn trong khung .fp-menu-pdf. */
export function buildMenuPdfBody({ school = {}, week = {}, menus = [], schoolMeals = [] }) {
  return `<div class="fp-menu-pdf">${menus.map((menu, index) => menuPage({ menu, school, week, schoolMeals, isLast: index === menus.length - 1 })).join("")}</div>`
}

/** Tài liệu HTML hoàn chỉnh (xem thử / kiểm thử). */
export function buildMenuPdfHtml({ school = {}, week = {}, menus = [], schoolMeals = [] }) {
  const title = menuPdfTitle(week)
  return `<!doctype html><html lang="vi"><head><meta charset="utf-8" /><title>${escapeHtml(title)}</title><style>${PAGE_RULE}${STYLES}</style></head><body style="margin:0">${buildMenuPdfBody({ school, week, menus, schoolMeals })}</body></html>`
}

/** Tên file PDF gợi ý: "Thuc-don-tuan-12_23-11-2026" */
export function menuPdfTitle(week = {}) {
  const [year, month, day] = dateParts(week.weekStartDate)
  const date = year ? `_${String(day).padStart(2, "0")}-${String(month).padStart(2, "0")}-${year}` : ""
  return `Thuc-don-tuan${week.weekNumber ? `-${week.weekNumber}` : ""}${date}`
}

/**
 * In thực đơn ngay trên trang app (không dùng iframe): khi in chỉ hiện khung thực đơn, ẩn giao diện app,
 * lề giấy 0 để trình duyệt không in ngày giờ / tên file / đường dẫn. Tên tài liệu dùng làm tên file PDF.
 * Chờ ảnh logo tải tối đa 3 giây.
 */
export function printMenuPdf({ school = {}, week = {}, menus = [], schoolMeals = [] }) {
  const root = document.createElement("div")
  root.className = "fp-menu-pdf-root"
  root.setAttribute("aria-hidden", "true")
  root.innerHTML = buildMenuPdfBody({ school, week, menus, schoolMeals })
  const style = document.createElement("style")
  style.textContent = `
    ${PAGE_RULE}
    @media screen { .fp-menu-pdf-root { display: none !important; } }
    @media print {
      html, body { margin: 0 !important; padding: 0 !important; height: auto !important; overflow: visible !important; background: #fff !important; }
      body > *:not(.fp-menu-pdf-root) { display: none !important; }
      .fp-menu-pdf-root { display: block !important; }
    }
    ${STYLES}`
  document.head.appendChild(style)
  document.body.appendChild(root)
  const previousTitle = document.title
  let cleaned = false
  const cleanup = () => {
    if (cleaned) return
    cleaned = true
    document.title = previousTitle
    root.remove()
    style.remove()
  }
  const images = [...root.querySelectorAll("img")].filter((image) => !image.complete)
  const ready = Promise.race([
    Promise.all(images.map((image) => new Promise((resolve) => { image.onload = image.onerror = resolve }))),
    new Promise((resolve) => setTimeout(resolve, 3000)),
  ])
  return ready.then(() => {
    document.title = menuPdfTitle(week)
    window.addEventListener("afterprint", cleanup, { once: true })
    window.print()
    // Trình duyệt không phát afterprint (hoặc print() không chặn): dọn sau một lúc
    setTimeout(cleanup, 1000)
  })
}
