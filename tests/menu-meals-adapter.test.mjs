import assert from "node:assert/strict";
import test from "node:test";
import {
  adaptBackendMenuDetailToView,
  adaptWeeklyMenuToCardList,
  menuDayWrite,
  menuWeekMeals,
} from "../src/services/MenuService/adapter.js";

const twoMealsConfig = [
  { id: "m1", code: "LUNCH", name: "Bữa trưa", sortOrder: 1, isActive: true },
  { id: "m2", code: "AFTERNOON", name: "Bữa xế", sortOrder: 2, isActive: true },
];

const threeMealsConfig = [
  { id: "m3", code: "MEAL_3", name: "Bữa phụ sáng", sortOrder: 1, isActive: true },
  { id: "m1", code: "LUNCH", name: "Bữa trưa", sortOrder: 2, isActive: true },
  { id: "m2", code: "AFTERNOON", name: "Bữa xế", sortOrder: 3, isActive: true },
];

const twoMealWeeklyMenu = {
  id: "wm-1",
  title: "Thực đơn tuần 10",
  status: "DRAFT",
  isSchoolWide: true,
  weekStartDate: "2026-11-23T00:00:00.000Z",
  menuDays: [
    {
      id: "day-1",
      menuDate: "2026-11-23T00:00:00.000Z",
      approvalStatus: "DRAFT",
      note: "Ghi chú ngày",
      menuDayDishes: [
        {
          dishId: "d-lunch",
          mealType: "LUNCH",
          Dish: { name: "Cơm gà", category: "MAIN_DISH", categoryLabel: "Món mặn" },
          ingredients: [{ ingredientId: "ing-1", quantityPerPortion: "100", unit: "g", ingredient: { name: "Gà" } }],
        },
        {
          dishId: "d-after",
          mealType: "AFTERNOON",
          Dish: { name: "Sữa chua", category: "DESSERT", categoryLabel: "Tráng miệng" },
          ingredients: [{ ingredientId: "ing-2", quantityPerPortion: "80", unit: "g", ingredient: { name: "Sữa" } }],
        },
      ],
      mealSeasonings: [
        {
          mealType: "LUNCH",
          ingredientEntryId: "entry-salt",
          quantityPerPortion: "2",
          unit: "g",
          ingredientEntry: { ingredientId: "ing-salt", Ingredient: { name: "Muối" } },
        },
      ],
      portionGroups: [],
      meals: [
        {
          mealType: "LUNCH",
          mealName: "Bữa trưa",
          dishes: [
            {
              dishId: "d-lunch",
              mealType: "LUNCH",
              Dish: { name: "Cơm gà", category: "MAIN_DISH", categoryLabel: "Món mặn" },
              ingredients: [{ ingredientId: "ing-1", quantityPerPortion: "100", unit: "g", ingredient: { name: "Gà" } }],
            },
          ],
          seasonings: [
            {
              mealType: "LUNCH",
              ingredientEntryId: "entry-salt",
              quantityPerPortion: "2",
              unit: "g",
              ingredientEntry: { ingredientId: "ing-salt", Ingredient: { name: "Muối" } },
            },
          ],
          portionGroups: [],
        },
        {
          mealType: "AFTERNOON",
          mealName: "Bữa xế",
          dishes: [
            {
              dishId: "d-after",
              mealType: "AFTERNOON",
              Dish: { name: "Sữa chua", category: "DESSERT", categoryLabel: "Tráng miệng" },
              ingredients: [{ ingredientId: "ing-2", quantityPerPortion: "80", unit: "g", ingredient: { name: "Sữa" } }],
            },
          ],
          seasonings: [],
          portionGroups: [],
        },
      ],
    },
  ],
};

test("TC19-32: dữ liệu 2 bữa LUNCH/AFTERNOON giữ nguyên cấu trúc và nhãn DB", () => {
  const cards = adaptWeeklyMenuToCardList(twoMealWeeklyMenu, twoMealsConfig);
  assert.equal(cards.length, 2);
  assert.equal(cards[0].dishes.length, 1);
  assert.equal(cards[1].dishes.length, 1);
  assert.deepEqual(
    cards.map((c) => ({ mealType: c.mealType, label: c.mealTypeLabel, dishes: c.dishes.map((d) => d.name) })),
    [
      { mealType: "LUNCH", label: "Bữa trưa", dishes: ["Cơm gà"] },
      { mealType: "AFTERNOON", label: "Bữa xế", dishes: ["Sữa chua"] },
    ],
  );
  assert.deepEqual(cards[0].seasonings, ["Muối"]);

  const weekDays = menuWeekMeals(twoMealWeeklyMenu, twoMealsConfig);
  assert.equal(weekDays.length, 1);
  assert.equal(weekDays[0].meals.LUNCH.dishes.length, 1);
  assert.equal(weekDays[0].meals.AFTERNOON.dishes.length, 1);
  assert.equal(weekDays[0].meals.LUNCH.dishes[0].name, "Cơm gà");
  assert.equal(weekDays[0].meals.AFTERNOON.dishes[0].name, "Sữa chua");
});

test("TC19-32: ngày có thêm MEAL_3 (mealName: 'Bữa phụ sáng') giữ đủ 3 bữa đúng thứ tự và tên", () => {
  const threeMealDishes = [
    {
      dishId: "d-lunch",
      mealType: "LUNCH",
      Dish: { name: "Cơm gà", category: "MAIN_DISH", categoryLabel: "Món mặn" },
      ingredients: [{ ingredientId: "ing-1", quantityPerPortion: "100", unit: "g", ingredient: { name: "Gà" } }],
    },
    {
      dishId: "d-after",
      mealType: "AFTERNOON",
      Dish: { name: "Sữa chua", category: "DESSERT", categoryLabel: "Tráng miệng" },
      ingredients: [{ ingredientId: "ing-2", quantityPerPortion: "80", unit: "g", ingredient: { name: "Sữa" } }],
    },
    {
      dishId: "d-morning",
      mealType: "MEAL_3",
      Dish: { name: "Cháo yến mạch", category: "SOUP", categoryLabel: "Cháo" },
      ingredients: [{ ingredientId: "ing-3", quantityPerPortion: "150", unit: "g", ingredient: { name: "Yến mạch" } }],
    },
  ];
  const threeMealWeeklyMenu = {
    ...twoMealWeeklyMenu,
    menuDays: [
      {
        id: "day-3",
        menuDate: "2026-11-24T00:00:00.000Z",
        approvalStatus: "DRAFT",
        menuDayDishes: threeMealDishes,
        mealSeasonings: [],
        portionGroups: [],
        meals: [
          {
            mealType: "LUNCH",
            mealName: "Bữa trưa",
            dishes: [threeMealDishes[0]],
            seasonings: [],
            portionGroups: [],
          },
          {
            mealType: "AFTERNOON",
            mealName: "Bữa xế",
            dishes: [threeMealDishes[1]],
            seasonings: [],
            portionGroups: [],
          },
          {
            mealType: "MEAL_3",
            mealName: "Bữa phụ sáng",
            dishes: [threeMealDishes[2]],
            seasonings: [],
            portionGroups: [],
          },
        ],
      },
    ],
  };

  const cards = adaptWeeklyMenuToCardList(threeMealWeeklyMenu, threeMealsConfig);
  assert.equal(cards.length, 3);
  assert.ok(cards.every((c) => c.dishes.length === 1));
  assert.deepEqual(
    cards.map((c) => ({ mealType: c.mealType, label: c.mealTypeLabel, dish: c.dishes[0]?.name })),
    [
      { mealType: "MEAL_3", label: "Bữa phụ sáng", dish: "Cháo yến mạch" },
      { mealType: "LUNCH", label: "Bữa trưa", dish: "Cơm gà" },
      { mealType: "AFTERNOON", label: "Bữa xế", dish: "Sữa chua" },
    ],
  );

  // Khi không truyền danh sách bữa trường, fallback vẫn lấy đúng mealName từ response
  const cardsFromMealName = adaptWeeklyMenuToCardList(threeMealWeeklyMenu);
  assert.equal(cardsFromMealName.find((c) => c.mealType === "MEAL_3")?.mealTypeLabel, "Bữa phụ sáng");

  const detail = adaptBackendMenuDetailToView(threeMealWeeklyMenu, "day-3", "MEAL_3");
  assert.equal(detail.mealType, "MEAL_3");
  assert.equal(detail.mealTypeLabel, "Bữa phụ sáng");

  const weekDays = menuWeekMeals(threeMealWeeklyMenu, threeMealsConfig);
  assert.deepEqual(weekDays[0].mealOrder, ["MEAL_3", "LUNCH", "AFTERNOON"]);
  assert.equal(weekDays[0].meals.MEAL_3.dishes[0].name, "Cháo yến mạch");
});

test("TC19-32: menuDayWrite không gửi khối bữa rỗng", () => {
  const payload = menuDayWrite(
    {
      dateISO: "2026-11-24",
      useDishRecipes: true,
      LUNCH: [{ dishId: "d-lunch" }],
      AFTERNOON: [],
      MEAL_3: [{ dishId: "d-morning" }],
    },
    ["MEAL_3", "LUNCH", "AFTERNOON"],
  );
  assert.deepEqual(
    payload.meals.map((m) => m.mealType),
    ["MEAL_3", "LUNCH"],
  );
});
