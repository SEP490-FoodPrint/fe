// Từ vựng kiểm chứng blockchain dùng chung cho mọi màn đọc bằng chứng
// (be/specs/blockchain-verification). Để ở tầng service vì cả màn truy xuất
// theo bữa và màn truy xuất ngược đều đọc cùng một bộ giá trị của backend;
// hai bảng nhãn song song sẽ trôi khỏi nhau và nói khác nhau về cùng một dữ liệu.

/**
 * Trạng thái một bằng chứng. Câu chữ không quy kết: "không khớp" chứ không
 * phải "gian lận". Thứ tự trong RECORD_SEVERITY quyết định huy hiệu của cả
 * chặng (nặng nhất thắng).
 */
export const RECORD_STATES = {
  MISMATCH: { tone: "error", label: "Dữ liệu không khớp Blockchain" },
  INVALID_PROOF: { tone: "error", label: "Bằng chứng Blockchain không hợp lệ" },
  MISSING: { tone: "warning", label: "Thiếu bằng chứng Blockchain" },
  UNVERIFIABLE: { tone: "warning", label: "Chưa thể kiểm chứng" },
  PENDING: { tone: "info", label: "Đang ghi nhận bằng chứng" },
  // Màn hình tự kiểm chứng ngay khi mở; trong vài giây chờ kết quả thì nói đúng
  // là đang kiểm, không để người xem tưởng phải tự bấm gì đó.
  CHECKING: { tone: "info", label: "Đang kiểm chứng…" },
  UNCHECKED: { tone: "neutral", label: "Chưa kiểm chứng" },
  VERIFIED: { tone: "success", label: "Đã xác thực Blockchain" },
}

/**
 * Công đoạn đã niêm phong mà không có bằng chứng, kèm lý do backend suy ra từ
 * chính sách blockchain của trường (be/specs/blockchain-policy-coverage). Trường
 * tắt ghi là lựa chọn có chủ đích nên giọng trung tính, không tô màu cảnh báo.
 */
export const GAP_STATES = {
  POLICY_OFF: { tone: "neutral", label: "Không ghi blockchain" },
  MISSING: { tone: "warning", label: "Thiếu bằng chứng Blockchain" },
  UNKNOWN: { tone: "neutral", label: "Chưa xác định" },
}

const RECORD_SEVERITY = [
  "MISMATCH",
  "INVALID_PROOF",
  "MISSING",
  "UNVERIFIABLE",
  "PENDING",
  "CHECKING",
  "UNCHECKED",
  "VERIFIED",
]

/**
 * Câu kết luận cho một bằng chứng, viết cho người không biết blockchain (phụ
 * huynh): nói dữ liệu còn nguyên hay đã đổi, không nói mã băm hay hợp đồng.
 */
export const PROOF_VERDICTS = {
  VERIFIED: {
    title: "Thông tin còn nguyên như lúc niêm phong",
    text: "Dữ liệu đang hiển thị trùng khớp với bản đã khoá trên blockchain, không ai sửa sau đó.",
  },
  MISMATCH: {
    title: "Thông tin đã bị thay đổi sau khi niêm phong",
    text: "Dữ liệu đang hiển thị khác với bản đã khoá trên blockchain. Nhà trường cần kiểm tra lại.",
  },
  INVALID_PROOF: {
    title: "Không tìm thấy bản niêm phong trên blockchain",
    text: "Hệ thống ghi là đã niêm phong nhưng blockchain không giữ bản tương ứng. Nhà trường cần kiểm tra lại.",
  },
  UNVERIFIABLE: {
    title: "Lúc này chưa đối chiếu được",
    text: "Không kết nối được blockchain để đối chiếu. Đây không phải dấu hiệu dữ liệu bị sửa.",
  },
  PENDING: {
    title: "Đang chờ niêm phong",
    text: "Thông tin đã được chốt và đang được ghi lên blockchain, thường mất dưới một phút.",
  },
  MISSING: {
    title: "Bước này chưa được niêm phong",
    text: "Chưa có bản khoá trên blockchain để đối chiếu cho bước này.",
  },
  CHECKING: {
    title: "Đang đối chiếu với blockchain…",
    text: "Hệ thống đang so thông tin đang hiển thị với bản đã niêm phong.",
  },
  UNCHECKED: {
    title: "Chưa đối chiếu với blockchain",
    text: "Kết quả đối chiếu sẽ hiện ở đây.",
  },
}

const CHANGE_KINDS = ["CHANGED", "ADDED", "REMOVED"]
const plain = value => (typeof value === "string" && value ? value : null)

/**
 * Những gì đã đổi kể từ lúc niêm phong (be/specs/verification-differences), chỉ có
 * khi bằng chứng không khớp.
 * - `null`: backend không nói gì (kết quả khác MISMATCH, hoặc máy chủ cũ).
 * - `unknown`: bản lưu lúc niêm phong cũng đã bị sửa, nên không biết giá trị gốc.
 * - `sealed`: bản lưu trong hệ thống đã bị sửa, giá trị gốc lấy từ bản chụp mã hoá trên
 *   blockchain (be/specs/blockchain-sealed-snapshot). Chỉ có ở API nội bộ.
 * Trang công khai cũng nhận giá trị `before`/`after` (be/specs/public-verification-values);
 * máy chủ cũ trả nhãn không có giá trị (`before`/`after` đều null).
 */
export function proofDifferences(verification) {
  if (!verification || verification.differences === undefined) return null
  if (verification.differences === null) return { items: [], unknown: true, truncated: false, sealed: false }
  const items = (Array.isArray(verification.differences) ? verification.differences : [])
    .filter(item => item && plain(item.label) && CHANGE_KINDS.includes(item.change))
    .map(item => ({
      subject: plain(item.subject),
      field: plain(item.field),
      label: item.label,
      change: item.change,
      before: plain(item.before),
      after: plain(item.after),
    }))
  return {
    items,
    unknown: false,
    truncated: verification.differencesTruncated === true,
    sealed: verification.differencesSource === "SEALED",
  }
}

/** Một dòng ngắn cho danh sách: các phần đã đổi, không lặp, tối đa `max` mục. */
export function differenceSummary(differences, max = 3) {
  if (!differences) return null
  if (differences.unknown) return "không xác định được phần đã đổi"
  const labels = [...new Set(differences.items.map(item => item.label))]
  if (!labels.length) return null
  const shown = labels.slice(0, max).join(", ")
  return labels.length > max ? `${shown} và ${labels.length - max} mục khác` : shown
}

/** Có ít nhất một dòng mang giá trị trước/sau, không chỉ nhãn. */
export const differencesHaveValues = differences =>
  Boolean(differences?.items.some(item => item.before !== null || item.after !== null))

/**
 * Bảy giá trị `verification.dataResult` của backend ánh xạ sang nhãn trên giao
 * diện. Cột `verificationStatus` chỉ có bốn giá trị nên không phân biệt được
 * "bằng chứng không hợp lệ" với "dữ liệu bị sửa" — hai việc khác nhau với
 * người đọc, nên ưu tiên `dataResult` khi backend trả về.
 */
const DATA_RESULT_STATES = {
  MATCH: "VERIFIED",
  MISMATCH: "MISMATCH",
  INVALID_PROOF: "INVALID_PROOF",
  UNVERIFIABLE: "UNVERIFIABLE",
  PENDING: "PENDING",
  MISSING_PROOF: "MISSING",
  NOT_ANCHORED: "PENDING",
}

/** Mã trạng thái của một nút bằng chứng; chỉ tin kết quả kiểm khi `checked`. */
export function recordStateCode(node, checked) {
  if (node.transactionStatus === "PREPARED" || node.transactionStatus === "SUBMITTED") return "PENDING"
  if (node.transactionStatus === "FAILED") return "MISSING"
  if (!checked) return "UNCHECKED"
  const fromCore = DATA_RESULT_STATES[node.verification?.dataResult]
  if (fromCore) return fromCore
  if (node.verificationStatus === "VERIFIED") return "VERIFIED"
  if (node.verificationStatus === "MISMATCH") return "MISMATCH"
  if (node.verificationStatus === "FAILED") return "UNVERIFIABLE"
  return "UNCHECKED"
}

/**
 * Dữ liệu còn nguyên nhưng bản sao hash lưu trong hệ thống đã bị sửa. Không hạ
 * trạng thái bản ghi — dữ liệu vẫn khớp blockchain — nhưng phải nói ra, vì đó
 * là dấu hiệu có người sửa cơ sở dữ liệu.
 */
export function storedHashNote(node, checked) {
  if (!checked || !node.verification?.storedHashDiverged) return null
  return "Dữ liệu khớp blockchain, nhưng bản sao mã băm lưu trong hệ thống đã bị sửa"
}

/** Huy hiệu chặng: trạng thái nặng nhất trong các bản ghi, không còn "có một cái tốt là tốt". */
export function worstStateCode(codes) {
  for (const code of RECORD_SEVERITY) {
    if (codes.includes(code)) return code
  }
  return null
}

/** Nhãn liên kết nguồn theo đoạn cuối của tên trường trong payload. */
export function linkLabel(field, kind) {
  const tail = String(field || "").split(".").pop()
  if (tail === "declarationHash") return "Khai báo giao hàng của nhà cung cấp"
  if (tail === "deliveryInspectionHash") return "Biên bản kiểm nhận nguyên liệu"
  if (tail === "cookingCompletedHash") return "Bằng chứng mẻ nấu"
  if (tail === "previousHash")
    return kind === "meal-distributions" ? "Lần phân bổ suất trước đó" : "Lần lưu mẫu trước đó"
  return tail || field
}

/** Mười giá trị `link.result`; `status` cũ chỉ có ba nên không đủ để đọc. */
export const LINK_STATUS_LABELS = {
  MATCH: { tone: "success", label: "Khớp" },
  MISMATCH: { tone: "error", label: "Không khớp" },
  NOT_LINKED: { tone: "neutral", label: "Chưa liên kết" },
  WRONG_SOURCE: { tone: "error", label: "Trỏ sai nguồn" },
  MISSING_LINK: { tone: "error", label: "Thiếu trong bằng chứng" },
  EXTRA_LINK: { tone: "error", label: "Dư trong bằng chứng" },
  SOURCE_MISSING: { tone: "warning", label: "Không còn nguồn" },
  SOURCE_PENDING: { tone: "info", label: "Nguồn đang ghi nhận" },
  UNVERIFIABLE: { tone: "warning", label: "Chưa kiểm được" },
  // Khâu nguồn không được ghi vì trường tắt blockchain (BC-08): lựa chọn có chủ đích,
  // nên trung tính như "Chưa liên kết", không tô màu cảnh báo.
  SOURCE_POLICY_OFF: { tone: "neutral", label: "Nguồn không ghi blockchain" },
  // Không phải kết quả của backend: xem `linkStateCode`.
  UNCHECKED: { tone: "neutral", label: "Chưa kiểm chứng" },
}

/** Câu giải thích cho các kết quả liên kết mà nhãn ngắn chưa nói đủ. */
export const LINK_RESULT_NOTES = {
  WRONG_SOURCE: "Tham chiếu trỏ tới bằng chứng của một bản ghi khác",
  MISSING_LINK: "Có trong dữ liệu hiện tại nhưng không có trong bằng chứng đã niêm phong",
  EXTRA_LINK: "Có trong bằng chứng đã niêm phong nhưng không còn trong dữ liệu hiện tại",
  UNVERIFIABLE: "Chưa đối chiếu được liên kết này với blockchain",
  SOURCE_POLICY_OFF: "Công đoạn nguồn không ghi blockchain theo chính sách của trường",
}

export const LINK_SOURCE_NOTES = {
  CONFIRMED: null,
  PENDING: "Bằng chứng nguồn đang chờ ghi lên blockchain",
  FAILED: "Bằng chứng nguồn ghi lên blockchain chưa thành công",
  MISSING: "Không còn tìm thấy bằng chứng nguồn",
  NOT_LINKED: null,
}

/** Kết quả nên đọc của một `link`; `status` chỉ là trường cũ giữ cho tương thích. */
export const linkResultCode = link => (LINK_STATUS_LABELS[link?.result] ? link.result : link?.status || "NOT_LINKED")

/**
 * Trạng thái nên hiển thị của một liên kết. Khi backend chưa đối chiếu liên kết với
 * blockchain trong lượt xem này (`live` khác true), nó chỉ so hai bản lưu trong hệ
 * thống với nhau: kết quả xấu vẫn là phát hiện thật, nhưng "Khớp" lúc đó chưa chứng
 * minh được gì, nên đọc là "Chưa kiểm chứng" như chính bản ghi.
 */
export function linkStateCode(link) {
  const code = linkResultCode(link)
  return code === "MATCH" && link?.live !== true ? "UNCHECKED" : code
}

/**
 * Tên một phiên bản bằng chứng bằng lời thường. Phiên bản 1 là bản niêm phong
 * đầu tiên; mỗi điều chỉnh có Ban Giám hiệu duyệt thêm một phiên bản, nên phiên
 * bản N là lần điều chỉnh thứ N − 1. Không hiện "v2", "v3": người đọc không
 * chuyên không hiểu ký hiệu đó, và số của nó lệch một so với số lần điều chỉnh.
 */
export function versionLabel(version) {
  if (!Number.isInteger(version) || version < 1) return null
  return version === 1 ? "Bản gốc" : `Điều chỉnh lần ${version - 1}`
}

/** Số lần đã điều chỉnh khi phiên bản mới nhất là `version`. */
export function correctionCount(version) {
  return Number.isInteger(version) && version > 1 ? version - 1 : 0
}

const lowerFirst = (value) => value.charAt(0).toLowerCase() + value.slice(1)

/**
 * Bản ghi nguồn có phiên bản mới hơn phiên bản đã được pin. Liên kết vẫn hợp
 * lệ: pin một phiên bản cũ là đúng, và điều chỉnh không phải vi phạm.
 */
export function supersededNote(link) {
  const latest = versionLabel(link?.supersededBy?.version)
  if (!latest) return null
  const pinned = versionLabel(link?.sourceVersion)
  return pinned
    ? `Nguồn đã được điều chỉnh sau đó (nay là ${lowerFirst(latest)}); bước này giữ dấu của ${lowerFirst(pinned)}, liên kết vẫn hợp lệ`
    : `Nguồn đã được điều chỉnh sau đó (nay là ${lowerFirst(latest)}); liên kết vẫn hợp lệ`
}

/** Bốn giá trị `chainResult` của backend cho một phạm vi bằng chứng. */
export const CHAIN_RESULT_STATES = {
  INTEGRITY_VIOLATION: { tone: "error", label: "Phát hiện sai lệch" },
  UNVERIFIABLE: { tone: "warning", label: "Chưa thể kiểm chứng" },
  PARTIALLY_VERIFIED: { tone: "success", label: "Các bằng chứng đã kiểm đều khớp" },
  VERIFIED: { tone: "success", label: "Toàn bộ phạm vi khớp Blockchain" },
}

/**
 * Một câu kết luận cho cả phạm vi, dựng từ `ChainSummary` của backend. Một
 * danh sách từng bằng chứng không trả lời được câu hỏi của người đi điều tra
 * ("trong phạm vi này có gì bị sửa không"), nên phần tổng hợp phải nói trước.
 *
 * `broken > 0` mà dữ liệu từng chặng vẫn khớp là một câu chuyện khác với dữ
 * liệu bị sửa; nói đúng cái nào để người đọc biết đi tìm ở đâu.
 */
export function chainScopeNote(scope) {
  if (!scope?.chainResult) return null
  const state = CHAIN_RESULT_STATES[scope.chainResult]
  if (!state) return null
  const mismatched = (scope.dataIntegrity?.mismatch || 0) + (scope.dataIntegrity?.invalidProof || 0)
  if (scope.chainResult === "INTEGRITY_VIOLATION") {
    const reason = String(scope.reason || "").trim().replace(/\.+$/, "")
    return {
      tone: "error",
      label: mismatched === 0 && scope.linkIntegrity?.broken > 0 ? "Phát hiện sai lệch liên kết giữa các chặng" : state.label,
      text: reason ? `${reason}. Hãy báo quản trị viên trước khi kết luận.` : "Hãy báo quản trị viên trước khi kết luận.",
    }
  }
  return { tone: state.tone, label: state.label, text: scope.reason }
}

/**
 * Kết luận cho màn tra cứu một mã. Trường `verdict` của backend chỉ dựng từ ba
 * phép so các bản sao bên trong hệ thống, nên không phép nào trong đó phát hiện
 * được dữ liệu bị sửa sau khi neo (be/specs/blockchain-verification, T22). Khi
 * có `verification` — kết quả đọc trực tiếp từ hợp đồng — thì đọc bảng này.
 */
export const DATA_RESULT_VERDICTS = {
  MATCH: {
    tone: "success",
    title: "Khớp với blockchain",
    description: "Dữ liệu hiện tại dựng lại ra đúng mã băm mà hợp đồng đang giữ.",
  },
  MISMATCH: {
    tone: "error",
    title: "Không khớp với blockchain",
    description: "Dữ liệu hiện tại khác bản đã neo lên blockchain. Hãy báo cho quản trị viên.",
  },
  INVALID_PROOF: {
    tone: "error",
    title: "Bằng chứng trên blockchain không hợp lệ",
    description: "Bản ghi tự nói đã niêm phong nhưng hợp đồng không giữ bằng chứng tương ứng.",
  },
  UNVERIFIABLE: {
    tone: "warning",
    title: "Chưa kiểm chứng được",
    description: "Lúc này chưa đọc được blockchain. Đây không phải dấu hiệu dữ liệu bị sửa.",
  },
  PENDING: {
    tone: "info",
    title: "Đang chờ ghi lên blockchain",
    description: "Dữ liệu đã chốt trong hệ thống và đang trên đường lên blockchain.",
  },
  MISSING_PROOF: {
    tone: "warning",
    title: "Thiếu bằng chứng blockchain",
    description: "Công đoạn này không có bằng chứng trên blockchain để đối chiếu.",
  },
  NOT_ANCHORED: {
    tone: "info",
    title: "Chưa tới mốc niêm phong",
    description: "Công đoạn này chưa đến lúc được ghi lên blockchain.",
  },
}
