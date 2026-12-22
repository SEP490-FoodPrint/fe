/**
 * inspectionTierConfig.js
 * Cấu hình hằng số, nhãn và mô tả cho 3 nhóm duyệt kiểm nhận nguyên liệu.
 * Tuân thủ TASK-04: không chứa styling trực tiếp, chỉ chứa metadata và helper.
 */

export const TIER_KEYS = {
  PRIMARY: "PRIMARY",
  REQUIRED: "REQUIRED",
  OPTIONAL: "OPTIONAL",
}

export const TIER_CONFIG = {
  [TIER_KEYS.PRIMARY]: {
    shortLabel: "Duyệt chính",
    description: "Xác nhận xe đến và bắt buộc duyệt đạt.",
  },
  [TIER_KEYS.REQUIRED]: {
    shortLabel: "Bắt buộc",
    description: "Phải duyệt đạt để hoàn tất nhập kho.",
  },
  [TIER_KEYS.OPTIONAL]: {
    shortLabel: "Tùy chọn",
    description: "Không bắt buộc ký để hoàn tất; nhưng khi đã đánh giá Đạt hoặc Không đạt đều có hiệu lực chính thức.",
  },
}

export const ROLE_CODES = {
  CHEF: "SCHOOL_KITCHEN_STAFF",
  WAREHOUSE: "INGREDIENT_MANAGEMENT_DEPARTMENT",
  NUTRITION: "SCHOOL_NUTRITION_OFFICER",
  PARENTS: "PARENTS_COMMITTEE",
}

export const DEFAULT_TIER_CONFIG = [
  { roleCode: ROLE_CODES.CHEF, tier: TIER_KEYS.PRIMARY },
  { roleCode: ROLE_CODES.WAREHOUSE, tier: TIER_KEYS.REQUIRED },
  { roleCode: ROLE_CODES.NUTRITION, tier: TIER_KEYS.REQUIRED },
  { roleCode: ROLE_CODES.PARENTS, tier: TIER_KEYS.OPTIONAL },
]
