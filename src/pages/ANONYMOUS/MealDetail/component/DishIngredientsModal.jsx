import React from "react";
import PropTypes from "prop-types";
import {
  AlertCircle,
  Building2,
  RefreshCw,
  Scale,
  Tag,
  X,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogTitle,
  IconButton,
  Typography,
} from "@mui/material";
import logo from "src/assets/images/logo.png";
import styles from "./DishIngredientsModal.module.scss";

function IngredientsTable({ ingredients, variant = "standard" }) {
  if (!Array.isArray(ingredients) || ingredients.length === 0) {
    return (
      <div className={styles.emptyIngredients}>
        <span>Chưa có dữ liệu phân rã chi tiết cho món ăn này.</span>
      </div>
    );
  }

  return (
    <div
      className={`${styles.tableResponsive} ${variant === "alternative" ? styles.tableAlt : ""
        }`}
    >
      <table className={styles.ingredientTable}>
        <thead>
          <tr>
            <th>Nguyên liệu</th>
            <th>Định lượng / suất</th>
            <th>Nhóm thực phẩm</th>
            <th>Nhà cung cấp</th>
          </tr>
        </thead>
        <tbody>
          {ingredients.map((ing, idx) => (
            <tr key={ing.id || idx}>
              <td className={styles.tdName}>
                <span className={styles.ingName}>{ing.name}</span>
                {ing.note && (
                  <span className={styles.ingNote}>{ing.note}</span>
                )}
              </td>
              <td className={styles.tdPortion}>
                <span className={styles.portionPill}>{ing.portion || "-"}</span>
              </td>
              <td className={styles.tdCategory}>
                <span className={styles.categoryPill}>
                  {ing.category || "Chưa phân loại"}
                </span>
              </td>
              <td className={styles.tdSupplier}>
                <div className={styles.supplierBox}>
                  <Building2 size={14} className={styles.supplierIcon} />
                  <span>{ing.supplierName || "Chưa cập nhật"}</span>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

IngredientsTable.propTypes = {
  ingredients: PropTypes.array,
  variant: PropTypes.oneOf(["standard", "alternative"]),
};

function DishIngredientsModal({ open, onClose, dish, onTrace, traceLabel }) {
  if (!dish) return null;

  const isAlternative = Boolean(dish.allergyGroup);
  const ingredients = Array.isArray(dish.ingredients) ? dish.ingredients : [];
  const alt = dish.alternativeDish || null;
  const altIngredients = Array.isArray(alt?.ingredients) ? alt.ingredients : [];

  return (
    <Dialog
      open={open}
      onClose={onClose}
      maxWidth="md"
      fullWidth
      slotProps={{
        paper: { className: styles.dialogPaper },
      }}
    >
      {/* Header Popup */}
      <DialogTitle
        className={`${styles.dialogHeader} ${isAlternative ? styles.dialogHeaderAlt : ""
          }`}
      >
        <div className={styles.headerInfo}>
          <div className={styles.titleRow}>
            <Typography variant="h3" className={styles.dishTitle}>
              {dish.name}
            </Typography>
            {isAlternative && (
              <span className={styles.badgeAlternative}>
                Món thay thế dị ứng
              </span>
            )}
            {dish.portion && (
              <span className={styles.portionBadge}>
                <Scale size={13} />
                <span>{dish.portion}</span>
              </span>
            )}
            {dish.category && (
              <span className={styles.categoryBadge}>
                <Tag size={12} />
                <span>{dish.category}</span>
              </span>
            )}
          </div>
        </div>

        <div className={styles.headerActions}>
          <button
            type="button"
            className={styles.dishTraceAction}
            disabled={!onTrace}
            onClick={onTrace}
            title={traceLabel}
            aria-label={traceLabel}
          >
            <img src={logo} alt="" className={styles.traceLogo} width={18} height={18} />
            <span className={styles.traceText}>Truy xuất</span>
          </button>
          <IconButton
            aria-label="Đóng popup"
            onClick={onClose}
            className={styles.closeBtn}
            size="small"
          >
            <X size={18} />
          </IconButton>
        </div>
      </DialogTitle>

      <DialogContent className={styles.dialogContent}>
        {/* Nếu mở trực tiếp món thay thế dị ứng */}
        {isAlternative && (
          <div className={styles.allergyBanner}>
            <AlertCircle size={18} className={styles.allergyIcon} />
            <p className={styles.bannerTitle}>
              Suất ăn thay thế dành riêng cho nhóm:{" "}
              <strong>{dish.allergyGroup}</strong>
            </p>
          </div>
        )}

        {/* Bảng thành phần nguyên liệu của món đang xem */}
        <div className={styles.tableSection}>
          <div className={styles.sectionHeaderRow}>
            <Typography variant="subtitle2" className={styles.tableSectionTitle}>
              Thành phần nguyên liệu &amp; nguồn gốc
            </Typography>
            {ingredients.length > 0 && (
              <span className={styles.ingCountBadge}>
                {ingredients.length} nguyên liệu
              </span>
            )}
          </div>

          <IngredientsTable
            ingredients={ingredients}
            variant={isAlternative ? "alternative" : "standard"}
          />
        </div>

        {/* Nếu món chính có món thay thế dị ứng: hiển thị luôn ngay bên dưới */}
        {alt && (
          <section className={styles.altCard} aria-label="Thông tin món thay thế dị ứng">
            <div className={styles.altCardHeader}>
              <div className={styles.altTitleBlock}>
                <div className={styles.altKickerRow}>
                  <span className={styles.altKicker}>
                    <RefreshCw size={13} />
                    <span>Món thay thế dị ứng</span>
                  </span>
                  {alt.allergyGroup && (
                    <span className={styles.altGroupBadge}>
                      Nhóm: {alt.allergyGroup}
                    </span>
                  )}
                </div>
                <h4 className={styles.altDishName}>{alt.name}</h4>
              </div>

              <div className={styles.altMetaBadges}>
                {alt.portion && (
                  <span className={styles.altPortionBadge}>
                    <Scale size={13} />
                    <span>{alt.portion}</span>
                  </span>
                )}
                {alt.category && (
                  <span className={styles.altCategoryChip}>{alt.category}</span>
                )}
              </div>
            </div>

            <IngredientsTable
              ingredients={altIngredients}
              variant="alternative"
            />
          </section>
        )}
      </DialogContent>
    </Dialog>
  );
}

DishIngredientsModal.propTypes = {
  open: PropTypes.bool.isRequired,
  onClose: PropTypes.func.isRequired,
  onTrace: PropTypes.func,
  traceLabel: PropTypes.string.isRequired,
  dish: PropTypes.shape({
    id: PropTypes.string,
    name: PropTypes.string,
    portion: PropTypes.string,
    category: PropTypes.string,
    description: PropTypes.string,
    allergyGroup: PropTypes.string,
    ingredients: PropTypes.arrayOf(
      PropTypes.shape({
        id: PropTypes.string,
        name: PropTypes.string,
        portion: PropTypes.string,
        category: PropTypes.string,
        supplierName: PropTypes.string,
        note: PropTypes.string,
      }),
    ),
    alternativeDish: PropTypes.object,
  }),
};

DishIngredientsModal.defaultProps = {
  dish: null,
};

export default DishIngredientsModal;
