import http from "../01_axios";
import { mealLabel, orderMealCodes } from "../../utils/schoolMeals.js";

export const DISH_MEAL_TYPES = [
  { key: "LUNCH", label: "Bữa trưa" },
  { key: "AFTERNOON", label: "Bữa xế" },
  { key: "BOTH", label: "Cả hai bữa" },
];
export const dishMealTypeLabel = value => DISH_MEAL_TYPES.find(option => option.key === value)?.label || "Chưa phân loại";

export const dishSchoolMealCodes = (dish) => {
  if (Array.isArray(dish?.schoolMeals) && dish.schoolMeals.length) {
    return dish.schoolMeals.map((meal) => meal?.code).filter(Boolean);
  }
  if (dish?.mealType === "BOTH") return ["LUNCH", "AFTERNOON"];
  if (dish?.mealType) return [dish.mealType];
  return [];
};

export const dishMealLabel = (dish, schoolMeals = []) => {
  if (Array.isArray(dish?.schoolMeals) && dish.schoolMeals.length) {
    const byCode = new Map(dish.schoolMeals.map((meal) => [meal?.code, meal?.name]));
    const ordered = orderMealCodes([...byCode.keys()], schoolMeals);
    return ordered
      .map((code) => mealLabel(code, schoolMeals, byCode.get(code)))
      .join(", ");
  }
  return dishMealTypeLabel(dish?.mealType);
};

export const dishIngredientIds = dish => [...new Set([
  ...(dish?.ingredientIds || []),
  ...(dish?.ingredientStandards || []).map(line=>line.ingredientId),
  ...(dish?.lines || []).map(line=>line.ingredientId),
  ...(dish?.seasonings || []).map(line=>line.ingredientId),
].filter(Boolean))];

export const dishForGrades = (dish, gradeIds = []) => {
  if (!gradeIds.length) return dish;
  const profiles = gradeIds.map((id) => dish.gradeRecipes?.find((profile) => profile.gradeId === id));
  if (profiles.some((profile) => !profile?.lines?.length)) return { ...dish, gradeRecipeIssue: "Món chưa có khẩu phần cho đủ các khối đã chọn." };
  const lines = profiles[0].lines;
  const mains = lines.filter((line) => line.ingredientRole === "MAIN");
  return {
    ...dish, lines, gradeRecipeIssue: undefined,
    ingredientStandards: mains.map((line) => ({ ingredientId: line.ingredientId, quantityPerPortion: line.requiredQuantity, unit: line.unit })),
    ingredientIds: [...new Set(profiles.flatMap(profile => profile.lines.map(line => line.ingredientId)).filter(Boolean))],
    ingredients: mains.map((line) => ({ ...line, id: line.ingredientId, portionQty: line.requiredQuantity })),
    mainIngredient: mains.map((line) => line.name).join(", "),
    supplierName: [...new Set(mains.map((line) => line.supplierName).filter(Boolean))].join(", "),
    seasonings: lines.filter((line) => line.ingredientRole === "SEASONING").map((line) => ({ ...line, id: line.ingredientEntryId, portionQty: line.requiredQuantity })),
  };
};

export const loadDishCatalogData = async () => {
  const items = [];
  let categories = [];
  for (let page = 1; ; page++) {
    const response = await http.get("/dishes/catalog", { params: { page, limit: 100 }, notifyOnError: false });
    const rows = response?.data?.items;
    if (!Array.isArray(rows)) throw new Error("Không tải được danh mục món ăn.");
    if (page === 1) {
      categories = response.data.categories;
      if (!Array.isArray(categories) || categories.some(option => !option.key || !option.label)) {
        throw new Error("API chưa trả danh mục nhóm món ăn. Vui lòng cập nhật Backend.");
      }
    }
    items.push(...rows);
    if (rows.length < 100) return { categories, items: items.map(row => {
      if (!Array.isArray(row.lines)) throw new Error("Dữ liệu công thức món không hợp lệ.");
      const mains = row.lines.filter(l => l.ingredientRole === "MAIN");
      return {
        ...row, dishId: row.id,
        ingredientStandards: mains.map(l => ({ingredientId:l.ingredientId,quantityPerPortion:l.requiredQuantity,unit:l.unit})),
        ingredients: mains.map(l => ({...l,id:l.ingredientId,portionQty:l.requiredQuantity})),
        ingredientIds: [...new Set(row.lines.map(l => l.ingredientId).filter(Boolean))],
        ingredientNames: mains.map(l => l.name),
        mainIngredient: mains.map(l => l.name).join(", "),
        supplierId: mains[0]?.supplierId || "",
        supplierIds: [...new Set(mains.map(l => l.supplierId).filter(Boolean))],
        supplierName: [...new Set(mains.map(l => l.supplierName).filter(Boolean))].join(", "),
        seasonings: row.lines.filter(l => l.ingredientRole === "SEASONING").map(l => ({...l,id:l.ingredientEntryId,portionQty:l.requiredQuantity})),
        unclassifiedLines: row.lines.filter(l => !["MAIN","SEASONING"].includes(l.ingredientRole)),
      };
    }) };
  }
};
export const loadDishCatalog = async () => (await loadDishCatalogData()).items;
export const dishCategoryKey = dish => dish?.category || "UNCLASSIFIED";
export const groupDishesByCategory = dishes => {
  const groups = new Map();
  for (const dish of dishes) {
    const key = dishCategoryKey(dish);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(dish);
  }
  return [...groups.values()].flat();
};
export const loadRecipeOptions = async () => {
  const response = await http.get("/dishes/recipe-options", {notifyOnError: false});
  if (!Array.isArray(response?.data?.items)) throw new Error("Không tải được danh mục kho trường.");
  return response.data.items;
};
export const saveDishRecipe = async (id, input) => id
  ? http.put(`/dishes/${id}`, input, {notifyOnError: false})
  : http.post("/dishes", input, {notifyOnError: false});
export const deleteDishRecipe = async id => http.delete(`/dishes/${id}`, {notifyOnError:false});
export const createDishCategory = name => http.post('/dishes/categories', { name }, { notifyOnError: false });
export const updateDishCategory = (id, name) => http.put(`/dishes/categories/${id}`, { name }, { notifyOnError: false });
export const deleteDishCategory = id => http.delete(`/dishes/categories/${id}`, { notifyOnError: false });
export const previewMealRecipe = async (dishIds, gradeIds = []) => {
  if (!dishIds.length) return {dishes: [], seasonings: []};
  const response = await http.post("/dishes/recipe-preview", {dishIds, ...(gradeIds.length ? { gradeIds } : {})}, {notifyOnError: false});
  if (!response?.data) throw new Error("Không tổng hợp được công thức bữa ăn.");
  return response.data;
};
