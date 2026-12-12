import { formatSmallQuantity } from "src/utils/quantity"
import { isMenuEditable } from "../menuEditable"
import { mealLabel } from "src/utils/schoolMeals"
import React, { useState } from "react"
import {
  AlertTriangle,
  ClipboardCheck,
  Info,
  Pencil,
  QrCode,
  ShieldCheck,
  Sparkles,
  UtensilsCrossed,
  X,
} from "lucide-react"
import styles from "./MenuDetailModal.module.scss"
import SelectGradeTraceModal from "../MenuDetail/component/SelectGradeTraceModal"

export default function MenuDetailModal({
  isOpen,
  onClose,
  menu,
  schoolMeals = [],
  onEditMenu
}) {
  const [isTraceModalOpen, setIsTraceModalOpen] = useState(false)
  if (!isOpen || !menu) return null

  const canEdit = (!menu?.weeklyStatus || isMenuEditable(menu.weeklyStatus)) && isMenuEditable(menu?.status)

  const getStatusBadge = (status) => {
    switch (status) {
      case "REVISION_REQUESTED":
        return <span className={`${styles.badge} ${styles.badgeRevision}`}>Yêu cầu chỉnh sửa</span>
      case "APPROVED":
        return <span className={`${styles.badge} ${styles.badgeApproved}`}>Đã phê duyệt</span>
      case "PENDING_APPROVAL":
        return <span className={`${styles.badge} ${styles.badgePending}`}>Chờ BGH duyệt</span>
      case "DRAFT":
      default:
        return <span className={`${styles.badge} ${styles.badgeDraft}`}>Bản nháp</span>
    }
  }

  return (
    <div className={styles.modalOverlay} onClick={onClose}>
      <div className={styles.modalContent} onClick={(e) => e.stopPropagation()}>
        {/* Header */}
        <div className={styles.modalHeader}>
          <div className={styles.headerLeft}>
            <div className={styles.codeRow}>
              <span className={styles.menuCode}>{menu.code}</span>
              {getStatusBadge(menu.status)}
            </div>
            <h2 className={styles.menuTitle}>{menu.name}</h2>
          </div>
          <button type="button" className={styles.closeBtn} onClick={onClose} aria-label="Đóng">
            <X size={18} />
          </button>
        </div>

        {/* Body */}
        <div className={styles.modalBody}>
          {/* Section: Feedback BGH (nếu có) */}
          {menu.feedback && (
            <div
              className={`${styles.feedbackCard} ${
                menu.status === "REVISION_REQUESTED"
                  ? styles.feedbackWarning
                  : styles.feedbackNormal
              }`}
            >
              <div className={styles.feedbackHeader}>
                {menu.status === "REVISION_REQUESTED" ? (
                  <AlertTriangle size={18} />
                ) : (
                  <ClipboardCheck size={18} />
                )}
                <span className={styles.feedbackTitle}>Ý kiến phản hồi từ Ban Giám Hiệu</span>
              </div>
              <p className={styles.feedbackContent}>{menu.feedback}</p>
            </div>
          )}

          {/* Key Metrics Grid */}
          <div className={styles.metricsGrid}>
            <div className={styles.metricItem}>
              <span className={styles.metricLabel}>Ngày áp dụng</span>
              <span className={styles.metricValue}>{menu.date}</span>
            </div>
            <div className={styles.metricItem}>
              <span className={styles.metricLabel}>Bữa ăn</span>
              <span className={styles.metricValue}>
                {mealLabel(menu.mealType, schoolMeals, menu.mealName || menu.mealTypeLabel)}
              </span>
            </div>
            <div className={styles.metricItem}>
              <span className={styles.metricLabel}>Khối lớp áp dụng</span>
              <span className={styles.metricValue}>{menu.targetScope || "Toàn trường"}</span>
            </div>
            <div className={styles.metricItem}>
              <span className={styles.metricLabel}>Tổng số suất</span>
              <span className={styles.metricValuePrimary}>{menu.portionCount == null ? "Chưa chốt" : `${menu.portionCount} suất`}</span>
            </div>
          </div>

          {/* Section: Danh sách món ăn */}
          <div className={styles.sectionBlock}>
            <div className={styles.sectionHeaderRow}>
              <h3 className={styles.sectionTitle}>
                <UtensilsCrossed size={17} className={styles.sectionIconPrimary} />
                <span>Cơ cấu món ăn trong thực đơn</span>
              </h3>
              <span className={styles.sectionCountBadge}>
                {menu.dishes?.length || 0} món
              </span>
            </div>
            <div className={styles.dishesList}>
              {menu.dishes?.map((dish, idx) => {
                const ingredientsList = dish.ingredientDetails && dish.ingredientDetails.length > 0
                  ? dish.ingredientDetails
                  : (dish.ingredients || []).map((name) => ({ name }))
                const dishKey = dish.dishId || dish.id
                const sub =
                  dish.substituteDish ||
                  (menu.substituteDish?.substituteForDishId === dishKey
                    ? menu.substituteDish
                    : null)
                const categoryText = dish.categoryLabel || dish.category

                return (
                  <div key={dishKey || idx} className={styles.dishCard}>
                    <div className={styles.dishHeader}>
                      <span className={styles.dishIndex}>{idx + 1}</span>
                      <div className={styles.dishTitleCol}>
                        <div className={styles.dishTitleTop}>
                          <span className={styles.dishName}>{dish.name}</span>
                          {categoryText && (
                            <span className={styles.dishCategoryChip}>{categoryText}</span>
                          )}
                        </div>
                        {sub && (
                          <span className={styles.substituteDishNote}>
                            Món thay thế dị ứng: {sub.name}
                          </span>
                        )}
                      </div>
                    </div>
                    {ingredientsList.length > 0 && (
                      <div className={styles.dishIngredients}>
                        <span className={styles.ingLabel}>Định lượng thành phẩm / suất:</span>
                        <div className={styles.ingTags}>
                          {ingredientsList.map((ing, iIdx) => (
                            <span key={ing.id || iIdx} className={styles.ingTag}>
                              <span>{ing.name}</span>
                              {ing.quantityPerPortion != null && (
                                <span className={styles.ingQtyPill}>
                                  {formatSmallQuantity(ing.quantityPerPortion, ing.unit || "g")}
                                </span>
                              )}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          </div>

          {/* Section: Suất ăn dị ứng riêng */}
          {menu.hasAllergyMenu && menu.substituteDish && (
            <div className={styles.sectionBlock}>
              <h3 className={styles.sectionTitle}>
                <ShieldCheck size={17} className={styles.sectionIconGreen} />
                <span>Bố trí suất ăn riêng &amp; Món thay thế cho học sinh dị ứng</span>
              </h3>
              <div className={styles.substituteCard}>
                <div className={styles.subHeader}>
                  <span className={styles.subTag}>Suất ăn riêng</span>
                  <span className={styles.subName}>{menu.substituteDish.name}</span>
                </div>
                <div className={styles.subDetails}>
                  <span className={styles.ingLabel}>Định lượng thành phẩm / suất:</span>
                  <div className={styles.ingTags}>
                    {(menu.substituteDish.ingredientDetails || (menu.substituteDish.ingredients || []).map(name => ({ name }))).map((ing, sIdx) => (
                      <span key={ing.id || sIdx} className={styles.ingTagSafe}>
                        <span>{ing.name}</span>
                        {ing.quantityPerPortion != null && (
                          <span className={styles.ingQtyPillSafe}>
                            {formatSmallQuantity(ing.quantityPerPortion, ing.unit || "g")}
                          </span>
                        )}
                      </span>
                    ))}
                  </div>
                </div>
                <div className={styles.subNote}>
                  <Info size={15} className={styles.infoIconBlue} />
                  <span>Gia vị chế biến món thay thế giữ nguyên theo thực đơn chung.</span>
                </div>
              </div>
            </div>
          )}

          {/* Section: Gia vị bữa ăn */}
          {menu.seasonings && menu.seasonings.length > 0 && (
            <div className={styles.sectionBlock}>
              <h3 className={styles.sectionTitle}>
                <Sparkles size={17} className={styles.sectionIconAmber} />
                <span>Gia vị học đường dùng chung</span>
              </h3>
              <div className={styles.seasoningTags}>
                {menu.seasonings.map((s, sIdx) => {
                  const sName = (typeof s === "string" ? s : s?.name || "")
                    .replace(/^(Bữa sáng|Bữa trưa|Bữa xế)\s*[·•-]\s*/i, "")
                    .trim()
                  return (
                    <span key={sIdx} className={styles.seasoningTag}>
                      {sName}
                    </span>
                  )
                })}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className={styles.modalFooter}>
          <button type="button" className={styles.cancelBtn} onClick={onClose}>
            Đóng
          </button>

          {/* Nút Truy xuất suất ăn */}
          <button
            type="button"
            className={styles.traceBtn}
            onClick={() => setIsTraceModalOpen(true)}
            title="Truy xuất nguồn gốc suất ăn theo lớp học"
          >
            <QrCode size={16} />
            <span>Truy xuất suất ăn</span>
          </button>

          {canEdit && (
            <button
              type="button"
              className={styles.editBtn}
              onClick={() => {
                onClose()
                onEditMenu(menu)
              }}
            >
              <Pencil size={15} />
              <span>Chỉnh sửa thực đơn này</span>
            </button>
          )}
        </div>
      </div>

      {/* Modal chọn Khối & Lớp để truy xuất */}
      <SelectGradeTraceModal
        isOpen={isTraceModalOpen}
        onClose={() => setIsTraceModalOpen(false)}
        menuDate={menu.rawDate || menu.date}
        mealType={menu.mealType}
        mealName={menu.mealName || menu.mealTypeLabel}
        schoolMeals={schoolMeals}
        gradeIds={menu.gradeIds}
      />
    </div>
  )
}

