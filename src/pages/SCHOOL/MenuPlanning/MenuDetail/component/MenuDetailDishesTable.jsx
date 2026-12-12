import { formatSmallQuantity } from "src/utils/quantity"
import React from "react"
import { CornerDownRight, ShieldAlert, UtensilsCrossed } from "lucide-react"
import styles from "./MenuDetailDishesTable.module.scss"
import DishTraceButton from "src/components/Traceability/DishTraceButton"

/**
 * Kiểm tra xem một nguyên liệu có thuộc nhóm gia vị / phụ gia nêm nếm hay không.
 */
function isSeasoningItem(ing, mealSeasonings = []) {
  if (ing.ingredientRole === "SEASONING") return true
  if (ing.ingredientRole === "MAIN") return false

  const cat = (ing.category || "").toLowerCase()
  if (cat.includes("gia vị") || cat.includes("phụ gia")) return true

  const name = (ing.name || "").trim().toLowerCase()
  if (
    Array.isArray(mealSeasonings) &&
    mealSeasonings.some((s) => (s.name || "").trim().toLowerCase() === name)
  ) {
    return true
  }

  const seasoningKeywords = [
    "gia vị", "nước mắm", "muối", "hạt nêm", "mì chính", "bột ngọt", "đường kính", "đường trắng",
    "dầu ăn", "dầu thực vật", "hành khô", "tỏi xay", "hành tỏi", "tiêu xay", "hạt tiêu", "tiêu đen",
    "xì dầu", "nước tương", "giấm", "gừng", "sả", "ớt", "bột canh", "ngũ vị hương", "mắm tôm",
    "dầu hào", "bơ thực vật", "mỡ lợn",
  ]
  return seasoningKeywords.some((kw) => name.includes(kw))
}

function getDishIngredientsList(dish) {
  if (Array.isArray(dish.ingredientDetails) && dish.ingredientDetails.length > 0) {
    return dish.ingredientDetails
  }
  if (Array.isArray(dish.ingredientStandards) && dish.ingredientStandards.length > 0) {
    return dish.ingredientStandards
  }
  return (dish.ingredients || []).map((name) => (typeof name === "string" ? { name } : name))
}

function splitIngredients(ingredientsList, mealSeasonings) {
  const mainIngredients = []
  const seasonings = []

  ;(ingredientsList || []).forEach((ing) => {
    if (isSeasoningItem(ing, mealSeasonings)) {
      seasonings.push(ing)
    } else {
      mainIngredients.push(ing)
    }
  })

  return { mainIngredients, seasonings }
}

function resolveSubstitutes(dish, substituteDish) {
  const dishKey = dish.dishId || dish.id
  if (dish.substituteDishes?.length) return dish.substituteDishes
  if (dish.substituteDish) return [dish.substituteDish]
  if (substituteDish?.substituteForDishId === dishKey) return [substituteDish]
  return []
}

function IngredientChips({ items, tone = "main", emptyText = "—" }) {
  if (!items || items.length === 0) {
    return <span className={styles.emptyNote}>{emptyText}</span>
  }
  const chipClass = tone === "seasoning" ? styles.seasoningChip : styles.mainIngChip
  const qtyClass = tone === "seasoning" ? styles.seasoningQty : styles.mainIngQty
  return (
    <div className={styles.chipsWrapper}>
      {items.map((ing, idx) => {
        const hasQty = ing.quantityPerPortion != null && ing.quantityPerPortion !== ""
        return (
          <span key={ing.id || idx} className={chipClass}>
            <span className={styles.chipName}>{ing.name}</span>
            {hasQty && (
              <span className={qtyClass}>
                {formatSmallQuantity(ing.quantityPerPortion, ing.unit || "g")}
              </span>
            )}
          </span>
        )
      })}
    </div>
  )
}

export default function MenuDetailDishesTable({
  dishes = [],
  substituteDish = null,
  mealSeasonings = [],
  onTraceDish,
}) {
  if (!dishes || dishes.length === 0) {
    return (
      <div className={styles.emptyCard}>
        <div className={styles.emptyIconBox}>
          <UtensilsCrossed size={20} />
        </div>
        <p className={styles.emptyTitle}>Chưa có món ăn nào trong thực đơn này.</p>
      </div>
    )
  }

  return (
    <div className={styles.tableCard}>
      <div className={styles.cardHeader}>
        <div className={styles.headerLeft}>
          <div className={styles.headerIconBox}>
            <UtensilsCrossed size={18} />
          </div>
          <div className={styles.headerTextBlock}>
            <div className={styles.titleWithBadge}>
              <h2 className={styles.cardTitle}>Danh sách món ăn</h2>
              <span className={styles.dishCountBadge}>{dishes.length} món</span>
            </div>
            <p className={styles.cardSubtitle}>
              Cơ cấu nguyên liệu chính và gia vị định lượng cho 1 suất ăn
            </p>
          </div>
        </div>
      </div>

      <div className={styles.tableResponsive}>
        <table className={styles.table} aria-label="Cơ cấu món ăn và định lượng nguyên liệu, gia vị trên suất">
          <thead>
            <tr>
              <th scope="col" className={styles.thIndex}>STT</th>
              <th scope="col" className={styles.thDish}>Tên món ăn</th>
              <th scope="col" className={styles.thMainIngredients}>Nguyên liệu chính</th>
              <th scope="col" className={styles.thSeasonings}>Gia vị</th>
            </tr>
          </thead>
          <tbody>
            {dishes.map((dish, idx) => {
              const ingredientsList = getDishIngredientsList(dish)
              const { mainIngredients, seasonings } = splitIngredients(ingredientsList, mealSeasonings)
              const dishKey = dish.dishId || dish.id
              const subs = resolveSubstitutes(dish, substituteDish)
              const categoryText = dish.categoryLabel || dish.category
              const rowClass = `${styles.tr} ${idx % 2 === 0 ? styles.rowEven : styles.rowOdd}`

              return (
                <React.Fragment key={dishKey || idx}>
                  <tr className={rowClass}>
                    <td className={styles.tdIndex}>
                      <span className={styles.indexBadge}>{idx + 1}</span>
                    </td>

                    <td className={styles.tdDish}>
                      <div className={styles.dishCellContent}>
                        <div className={styles.dishNameRow}>
                          {onTraceDish && (
                            <DishTraceButton dishName={dish.name} onClick={() => onTraceDish(dish)} />
                          )}
                          <span className={styles.dishName}>{dish.name}</span>
                        </div>
                        {categoryText && (
                          <span className={styles.dishCategoryChip}>{categoryText}</span>
                        )}
                      </div>
                    </td>

                    <td className={styles.tdMainIngredients}>
                      <IngredientChips items={mainIngredients} tone="main" emptyText="—" />
                    </td>

                    <td className={styles.tdSeasonings}>
                      <IngredientChips items={seasonings} tone="seasoning" emptyText="Không sử dụng" />
                    </td>
                  </tr>

                  {subs.map((sub, subIdx) => {
                    const subIngredientsList = getDishIngredientsList(sub)
                    const subSplit = splitIngredients(subIngredientsList, mealSeasonings)
                    const subCategory = sub.categoryLabel || sub.category

                    return (
                      <tr
                        key={`sub-${dishKey}-${sub.dishId || sub.id || subIdx}`}
                        className={`${styles.tr} ${styles.substituteRow}`}
                      >
                        <td className={`${styles.tdIndex} ${styles.tdSubIndex}`}>
                          <span className={styles.subArrowIcon} aria-hidden="true">
                            <CornerDownRight size={15} />
                          </span>
                        </td>
                        <td className={`${styles.tdDish} ${styles.tdSubDish}`}>
                          <div className={styles.subDishContainer}>
                            <div className={styles.subDishHeader}>
                              <span className={styles.subDishTag}>Món thay thế dị ứng</span>
                              {sub.allergyGroup && (
                                <span className={styles.subGroupTag}>{sub.allergyGroup}</span>
                              )}
                            </div>
                            <div className={styles.dishNameRow}>
                              {onTraceDish && (
                                <DishTraceButton size="sm" dishName={sub.name} onClick={() => onTraceDish(sub)} />
                              )}
                              <span className={styles.subDishName}>{sub.name}</span>
                            </div>
                            {subCategory && (
                              <span className={styles.dishCategoryChip}>{subCategory}</span>
                            )}
                          </div>
                        </td>
                        <td className={styles.tdMainIngredients}>
                          <IngredientChips items={subSplit.mainIngredients} tone="main" emptyText="—" />
                        </td>
                        <td className={styles.tdSeasonings}>
                          <IngredientChips
                            items={subSplit.seasonings}
                            tone="seasoning"
                            emptyText="Không sử dụng"
                          />
                        </td>
                      </tr>
                    )
                  })}

                  {dish.excludedInGroups?.length > 0 && (
                    <tr className={`${styles.tr} ${styles.excludedRow}`}>
                      <td className={`${styles.tdIndex} ${styles.tdSubIndex}`}>
                        <span className={styles.excludedIcon} aria-hidden="true">
                          <ShieldAlert size={15} />
                        </span>
                      </td>
                      <td className={`${styles.tdDish} ${styles.tdSubDish}`} colSpan={3}>
                        <div className={styles.excludedContainer}>
                          <span className={styles.excludedTag}>Suất kiêng dị ứng</span>
                          <span className={styles.excludedText}>
                            Không dùng món này cho nhóm: <strong>{dish.excludedInGroups.join(", ")}</strong> (chưa gán món thay thế)
                          </span>
                        </div>
                      </td>
                    </tr>
                  )}
                </React.Fragment>
              )
            })}
          </tbody>
        </table>
      </div>
    </div>
  )
}
