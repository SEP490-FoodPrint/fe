import http from "../01_axios"
import { apiMySchoolTimeWindows } from "./urls"

// Trang tự hiển thị lỗi (Alert khi tải, notice + lỗi tại ô khi lưu) nên tắt notice mặc định.
const getMine = () => http.get(apiMySchoolTimeWindows, { notifyOnError: false })
const updateMine = body => http.put(apiMySchoolTimeWindows, body, { notifyOnError: false })

const SchoolTimeWindowService = { getMine, updateMine }

export default SchoolTimeWindowService
