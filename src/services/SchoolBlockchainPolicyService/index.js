import http from "../01_axios"
import {
  apiSchoolBlockchainPolicy,
  apiSchoolBlockchainPolicyChange,
  apiSchoolBlockchainPolicyChanges,
} from "./urls"

/** Giữ mã HTTP để màn hình tự giải thích 403/409 bằng lời của mình. */
function wrap(error) {
  const wrapped = new Error(
    error?.response?.data?.message || error?.message || "Không thể kết nối máy chủ. Vui lòng thử lại.",
  )
  wrapped.status = error?.response?.status ?? null
  return wrapped
}

const payload = response => {
  if (response?.success === false) throw new Error(response.message || "Yêu cầu không thành công.")
  return response?.data
}

const call = async request => {
  try {
    return payload(await request())
  } catch (error) {
    throw wrap(error)
  }
}

const quiet = signal => ({ signal, notifyOnError: false })

const SchoolBlockchainPolicyService = {
  /** Trạng thái đang áp dụng, lịch đổi sắp tới và lịch sử của trường mình. */
  getMine: ({ signal } = {}) => call(() => http.get(apiSchoolBlockchainPolicy, quiet(signal))),

  /** Đặt lịch bật/tắt; có hiệu lực từ thứ Hai tuần sau. */
  requestChange: ({ enabled, reason }) =>
    call(() => http.post(apiSchoolBlockchainPolicyChanges, { enabled, reason }, quiet())),

  /** Huỷ lịch đổi chưa có hiệu lực. */
  cancelChange: id => call(() => http.delete(apiSchoolBlockchainPolicyChange(id), quiet())),
}

export default SchoolBlockchainPolicyService
