import { formatSourceFacilityLabel } from "src/services/SupplierDeliveryService"

/**
 * Đánh giá khả năng chọn cơ sở nguồn cung theo:
 * - GĐ3 (D16): Nguồn cung đang bị ATTP đình chỉ (`suspended === true`)
 * - GĐ4 (D20, D21): Nguồn cung chưa được nhà trường duyệt trong hợp đồng cho nguyên liệu đó
 *
 * Nếu backend trả `approvedSourceIds` / `approvedSources` trên dòng nguyên liệu hoặc `approved === false` trên cơ sở,
 * hàm sẽ vô hiệu hóa lựa chọn kèm thông điệp giải thích rõ ràng.
 */
export function evaluateSourceFacilityOption(facility, approvedSourceIdSet = null) {
  if (!facility) {
    return { disabled: true, reason: "Cơ sở không hợp lệ", label: "—" }
  }
  const baseLabel = formatSourceFacilityLabel(facility)
  const isSuspended = Boolean(facility.suspended || facility.isSuspended)
  if (isSuspended) {
    return {
      disabled: true,
      reason: "Nguồn cung đang bị cơ quan ATTP đình chỉ toàn hệ thống",
      label: `${baseLabel} — Đang bị đình chỉ`,
    }
  }

  if (facility.approved === false) {
    return {
      disabled: true,
      reason: "Nguồn cung chưa được nhà trường phê duyệt trong hợp đồng",
      label: `${baseLabel} — Chưa duyệt trong HĐ`,
    }
  }

  if (approvedSourceIdSet instanceof Set && !approvedSourceIdSet.has(facility.id)) {
    return {
      disabled: true,
      reason: "Nguồn cung chưa được nhà trường phê duyệt cho nguyên liệu này trong hợp đồng",
      label: `${baseLabel} — Chưa duyệt trong HĐ`,
    }
  }

  return {
    disabled: false,
    reason: "",
    label: baseLabel,
  }
}

/** Rút Set các sourceFacilityId đã được duyệt từ một item (hoặc null nếu item không mang danh sách duyệt). */
export function extractApprovedSourceIdSet(item) {
  if (!item) return null
  if (Array.isArray(item.approvedSourceFacilityIds)) {
    return new Set(item.approvedSourceFacilityIds.filter(Boolean))
  }
  if (Array.isArray(item.approvedSources)) {
    return new Set(
      item.approvedSources
        .map(src => (typeof src === "string" ? src : src?.sourceFacilityId || src?.id))
        .filter(Boolean),
    )
  }
  return null
}

export function isItemMissingApprovedSources(item) {
  if (!item) return false
  if (item.missingApprovedSources === true) return true
  const set = extractApprovedSourceIdSet(item)
  return set !== null && set.size === 0
}
