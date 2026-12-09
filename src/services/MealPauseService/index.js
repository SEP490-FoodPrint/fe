import http from "../01_axios"
import { mealPauseUrls } from "./urls"

/** specs/meal-pause-on-urgent-termination (BE): tạm dừng bán trú khi BGH chấm dứt khẩn hợp đồng. */
const MealPauseService = {
  // Cảnh báo/đánh dấu thực đơn không làm phiền người dùng bằng thông báo lỗi chung
  list: signal => http.get(mealPauseUrls.list, { signal, notifyOnError: false }),
  sendNotice: id => http.post(mealPauseUrls.sendNotice(id)),
  sendResume: (id, resumeOn) =>
    http.post(mealPauseUrls.sendResume(id), { resumeOn }),
}

export default MealPauseService
