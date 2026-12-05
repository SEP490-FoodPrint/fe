// Khối mặc định của bộ lọc "Khối áp dụng" ở chi tiết thực đơn. Thuần JS để test bằng node --test.
// `scopes`: kết quả loadGradeMenuDetails; khối có dữ liệu là scope có `menu` (bữa của ngày đã có món);
// scope toàn trường là scope không gắn khối nào (`gradeIds` rỗng).

const isSchoolScope = scope => !scope.gradeIds?.length

/**
 * Chọn khối mặc định khi mở chi tiết thực đơn:
 * - đúng một khối có dữ liệu: chọn khối đó, không lọc toàn trường;
 * - chưa khối nào có dữ liệu, hoặc từ hai khối trở lên có dữ liệu: chọn toàn trường;
 * - không có phương án phù hợp (ví dụ không có thực đơn toàn trường): trả null để giữ cách chọn cũ.
 */
export function preferredScope(scopes) {
  const list = Array.isArray(scopes) ? scopes : []
  const gradesWithData = list.filter(scope => scope.menu && !isSchoolScope(scope))
  if (gradesWithData.length === 1) return gradesWithData[0]
  return list.find(scope => scope.menu && isSchoolScope(scope)) || null
}
