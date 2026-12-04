import { hasMealWindow, mealByTime, mealWindowBlock } from "src/utils/mealWindow";
import { formatLargeQuantity } from "src/utils/quantity"
import useConfirmAction from "./component/useConfirmAction";
import { batchDisplayName } from "./batchLabel";
import InlineError from "src/components/InlineError"
import { formatSmallQuantity } from "src/utils/quantity"
import CookingProgressPreview from "../CreateBatch/CookingProgressPreview";
import React, { useState, useEffect, useCallback, useRef } from "react";
import { useNavigate } from "react-router-dom";
import FoodPrintLoading from "src/components/FoodPrintLoading";
import notice from "src/components/Notice";
import ROUTER from "src/router/ROUTER";
import MenuService from "src/services/MenuService";
import KitchenService from "src/services/KitchenService";
import useSchoolMeals from "src/hooks/useSchoolMeals";
import { mealLabel, orderMealCodes } from "src/utils/schoolMeals";
import { adaptBatchDetail, batchMenuDayIds } from "src/services/KitchenService/adapter";
import CreateBatchHeader from "./component/CreateBatchHeader";
import CreateBatchKanban from "./component/CreateBatchKanban";
import CreateBatchDetailModal from "./component/CreateBatchDetailModal";
import { splitRoundBatches, mergePendingByDish } from "./roundBatches";
import RetainedSampleModal from "../BatchDetail/component/RetainedSampleModal";
import styles from "./index.module.scss";

/**
 * CreateBatch - Bảng Tiến độ Chế biến Món ăn (Nhân viên Bếp)
 * Kết nối 100% API thực tế, không dùng Mock Data fallback
 */
function CreateBatchPage() {
  const navigate = useNavigate();
  const { meals, activeMeals } = useSchoolMeals();
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [pendingDishes, setPendingDishes] = useState([]);
  const [batches, setBatches] = useState([]);
  const [mealRequirements, setMealRequirements] = useState({});
  const [hasApprovedMenu, setHasApprovedMenu] = useState(false);
  // Khối chưa có thực đơn được duyệt hôm nay (khi các khối khác đã có): báo riêng để bếp không tưởng mất dữ liệu.
  const [unapprovedGrades, setUnapprovedGrades] = useState([]);
  const [selectedMeal, setSelectedMeal] = useState(() => mealByTime(null).toUpperCase());
  const manualMealRef = useRef(false);
  const [menuOptions, setMenuOptions] = useState([]);
  // Tiến độ hôm nay của mọi khối để cảnh báo khối/bữa chưa nấu xong
  const [dayProgress, setDayProgress] = useState(null);
  // Tải lại tiến độ trong ngày sau mỗi lần đổi trạng thái lô, để cảnh báo tự cập nhật không cần F5.
  const refreshDayProgress = useCallback(() => {
    KitchenService.getDayProgress()
      .then((progress) => setDayProgress(progress))
      .catch(() => {});
  }, []);
  const [selectedItem, setSelectedItem] = useState(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [submittingId, setSubmittingId] = useState(null);
  const [actionLoadingId, setActionLoadingId] = useState(null);
  // Giờ phục vụ bữa trưa / bữa xế theo cấu hình BGH của trường
  const [mealTimes, setMealTimes] = useState(null);
  useEffect(() => {
    const controller = new AbortController();
    KitchenService.getContext({ signal: controller.signal })
      .then((context) => setMealTimes({ lunch: context.lunchTime || "", afternoon: context.afternoonMealTime || "" }))
      .catch(() => setMealTimes(null));
    return () => controller.abort();
  }, []);
  // Tự chọn bữa theo khung giờ, kiểm tra lại mỗi phút. Trường đã cấu hình giờ bữa trưa thì
  // chỉ hiện bữa đang trong khung giờ; chưa cấu hình thì người dùng được tự chọn bữa.
  const hasExtraMeals = activeMeals.some((m) => m.code !== "LUNCH" && m.code !== "AFTERNOON");
  const mealLocked = hasMealWindow(mealTimes) && !hasExtraMeals;
  useEffect(() => {
    const apply = () => {
      if (mealLocked || !manualMealRef.current) setSelectedMeal(mealByTime(mealTimes).toUpperCase());
    };
    apply();
    const timer = setInterval(apply, 60000);
    return () => clearInterval(timer);
  }, [mealTimes, mealLocked]);
  const handleSelectMeal = (value) => {
    if (mealLocked) return;
    manualMealRef.current = true;
    setSelectedMeal(value);
  };
  // Hỏi xác nhận ngắn trước khi Nấu / Nấu xong (bấm nút hoặc kéo thả)
  const { confirm: confirmAction, element: confirmElement } = useConfirmAction();
  // Chặn theo khung giờ bữa (BE cũng chặn): báo ngay thay vì gửi yêu cầu.
  const mealBlocked = (item) => {
    const reason = mealWindowBlock(item?.mealType, mealTimes);
    if (reason) notice({ msg: reason, isSuccess: false });
    return Boolean(reason);
  };
  const askStartCooking = (dish) =>
    !mealBlocked(dish) &&
    confirmAction({
      title: "Bắt đầu nấu?",
      message: `Chuyển "${dish.name}" sang Đang nấu.`,
      confirmText: "Nấu",
      onConfirm: () => handleStartCooking(dish),
    });
  const askCompleteCooking = (batch) =>
    !mealBlocked(batch) &&
    confirmAction({
      title: "Xác nhận nấu xong?",
      message: `"${batchDisplayName(batch)}" sẽ chuyển sang Đã nấu xong.`,
      confirmText: "Nấu xong",
      onConfirm: () => handleCompleteCooking(batch),
    });

  // State cho Popup Lưu mẫu thực phẩm 24h
  const [sampleBatch, setSampleBatch] = useState(null);
  const [isSampleModalOpen, setIsSampleModalOpen] = useState(false);
  const [sampleLoading, setSampleLoading] = useState(false);

  // Tải danh sách món ăn từ thực đơn đã duyệt hôm nay và các lô đã tạo
  const loadTodayData = useCallback(async (signal) => {
    setLoading(true);
    setLoadError("");
    try {
      const today = new Date();
      const pad = (n) => String(n).padStart(2, "0");
      const todayISO = `${today.getFullYear()}-${pad(today.getMonth() + 1)}-${pad(today.getDate())}`;

      const [scheduleRes, batchesRes] = await Promise.all([
        MenuService.getWeekSchedule(todayISO, {}),
        KitchenService.getAllBatches({ date: todayISO }),
      ]);

      if (signal?.aborted) return;
      const availableMenus = scheduleRes?.data?.availableMenus || [];
      setMenuOptions(availableMenus);
      KitchenService.getDayProgress({ signal })
        .then((progress) => { if (!signal?.aborted) setDayProgress(progress); })
        .catch(() => { if (!signal?.aborted) setDayProgress(null); });

      // Nhiều thực đơn (mỗi khối một thực đơn): tải từng thực đơn và hiện tất cả, mỗi món ghi rõ khối.
      const multiMenu = availableMenus.length > 1;
      const schedules = multiMenu
        ? await Promise.all(
            availableMenus.map(async (menu) => ({
              label: menu.isSchoolWide || !(menu.gradeNames || []).length ? "Toàn trường" : menu.gradeNames.join(", "),
              res: await MenuService.getWeekSchedule(todayISO, { menuId: menu.id }),
            })),
          )
        : [{ label: "", res: scheduleRes }];
      if (signal?.aborted) return;

      const todayDays = schedules
        .map(({ label, res }) => ({ label, day: res?.data?.days?.find((d) => d.date === todayISO) }))
        .filter(({ day }) => day);
      const dayIds = new Set(
        schedules.flatMap(({ res }) => (res?.data?.days || []).map((day) => day.menuDayId)).filter(Boolean),
      );
      const existingBatches = (batchesRes?.items || []).filter((batch) => dayIds.has(batch.menuDayId));
      const approvedDays = todayDays.filter(({ day }) => day.status === "APPROVED" && day.meals);
      const demandByMeal = {};
      const allTodayDishes = [];
      setHasApprovedMenu(approvedDays.length > 0);
      setUnapprovedGrades(
        multiMenu && approvedDays.length > 0
          ? schedules
              .filter(({ res }) => {
                const day = res?.data?.days?.find((d) => d.date === todayISO);
                return !(day?.status === "APPROVED" && day.meals);
              })
              .map(({ label }) => label)
          : [],
      );

      // Cộng nhu cầu suất của các khối theo bữa.
      const addDemand = (type, demand) => {
        if (!demand) return;
        const prev = demandByMeal[type];
        if (!prev) {
          demandByMeal[type] = { ...demand, dishPortions: { ...(demand.dishPortions || {}) }, unfinalizedClasses: [...(demand.unfinalizedClasses || [])] };
          return;
        }
        prev.portions = Number(prev.portions || 0) + Number(demand.portions || 0);
        Object.entries(demand.dishPortions || {}).forEach(([dishId, value]) => {
          prev.dishPortions[dishId] = Number(prev.dishPortions[dishId] || 0) + Number(value || 0);
        });
        prev.unfinalizedClasses = [...prev.unfinalizedClasses, ...(demand.unfinalizedClasses || [])];
      };

      for (const { day } of approvedDays) {
        const dayMealCodes = orderMealCodes(
          [...Object.keys(day.meals || {}), ...activeMeals.map((m) => m.code)],
          meals,
        );
        const demandOfDay = {};
        await Promise.all(
          dayMealCodes
            .filter((type) => (day.meals[type]?.allDishes || day.meals[type]?.dishes || []).length)
            .map(async (type) => {
              demandOfDay[type] = await MenuService.getMealRequirements(day.menuDayId, type);
            }),
        );
        Object.entries(demandOfDay).forEach(([type, demand]) => addDemand(type, demand));

        dayMealCodes.forEach((type) => {
          const mealName = mealLabel(type, meals);
          const dishes = day.meals[type]?.allDishes || day.meals[type]?.dishes || [];
          dishes.forEach((d, idx) => {
            allTodayDishes.push({
              id: `${day.menuDayId}-${d.id || d.dishId || `dish-${type}-${idx}`}`,
              dishId: d.dishId || d.id,
              menuDayId: day.menuDayId,
              mealType: type,
              mealName,
              name: d.name,
              portionStandard: demandOfDay[type]?.dishPortions?.[d.dishId || d.id] ?? 0,
              unfinalizedClasses: demandOfDay[type]?.unfinalizedClasses || [],
              ingredients: d.ingredients || [],
            });
          });
        });
      }

      // Xử lý các lô đã có trên backend
      // Hỗ trợ cả dishId (legacy) lẫn dishes[] (multi-dish model mới)
      const formattedBatches = existingBatches.map((b) => {
        // Lấy danh sách dishId từ dishes[] (authoritative) hoặc fallback sang b.dishId (legacy)
        const batchDishIds = Array.isArray(b.dishes) && b.dishes.length > 0
          ? b.dishes.map((d) => d.dishId).filter(Boolean)
          : b.dishId ? [b.dishId] : [];
        const dishes = Array.isArray(b.dishes) && b.dishes.length > 0
          ? b.dishes
          : b.dishId ? [{ dishId: b.dishId, name: b.Dish?.name || b.dishName, plannedPortions: b.plannedPortions }] : [];
        const primaryDishId = batchDishIds[0] || null;

        // Tên món: lấy từ dishes[] hoặc Dish (legacy)
        const dishName = (Array.isArray(b.dishes) && b.dishes.length > 0)
          ? b.dishes.map((d) => d.name).filter(Boolean).join(", ")
          : (b.Dish?.name || b.dishName || "");

        const mealType = String(b.mealType || "").trim().toUpperCase();
        const mealName = mealLabel(mealType, meals, b.mealName);
        const matchedDish = allTodayDishes.find(
          (d) => batchDishIds.some((id) => id === d.dishId || id === d.id) && d.mealType === mealType && batchMenuDayIds(b).includes(d.menuDayId)
        );

        // Tổng hợp cookingBatchLots từ cả batch-level và dish-level
        const allLots = [
          ...(b.cookingBatchLots || []),
          ...dishes.flatMap((d) => (d.cookingBatchLots || []).map((lot) => ({ ...lot, dishId: lot.dishId || d.dishId, dishName: d.name }))),
        ];
        // Preserve the same stock lot when it serves multiple dishes.
        const uniqueLots = [...new Map(allLots.map((lot) => [`${lot.dishId || ""}:${lot.ingredientLotId || lot.id}`, lot])).values()];

        return {
          id: b.id,
          menuDayId: b.menuDayId,
          menuDayIds: batchMenuDayIds(b),
          batchNumber: b.batchNumber ?? null,
          batchCode: b.batchCode || "",
          dishId: primaryDishId,
          batchDishIds,
          dishes,
          dishName,
          name: dishName,
          mealType,
          mealName,
          portionStandard: b.plannedPortions || matchedDish?.portionStandard || 0,
          plannedPortions: b.plannedPortions || 0,
          status: b.status || "UNCONFIRMED",
          confirmedAt: b.confirmedAt,
          cookingStartedAt: b.cookingStartedAt,
          completedAt: b.completedAt,
          cookingModeApplied: b.cookingModeApplied,
          retainedFoodSamples: b.retainedFoodSamples || b.RetainedFoodSample || [],
          ingredients: uniqueLots.length > 0
            ? uniqueLots.map((lot, idx) => ({
                id: lot.ingredientLotId || idx,
                name: lot.ingredientName ||
                  lot.IngredientLot?.DeliveryItem?.SupplyRequestItem?.IngredientEntry?.Ingredient?.name ||
                  lot.name || `Lô #${idx + 1}`,
                code: lot.lotCode || lot.IngredientLot?.lotCode || "",
                supplierName: lot.supplierName || "",
                amount: lot.quantityUsed ? formatLargeQuantity(lot.quantityUsed, lot.unit) : "",
                quantity: lot.quantityUsed,
                cookedQuantity: lot.cookedQuantity,
                unit: lot.unit || "kg",
                dishId: lot.dishId,
                dishName: lot.dishName,
              }))
            : (matchedDish?.ingredients || []),
        };
      });

      // Lô theo đợt giao: chỉ lô chính thức vào kanban, món chưa có lô chính thức ở lại cột chờ.
      const split = splitRoundBatches(formattedBatches, allTodayDishes);
      // Cùng một món ở nhiều khối gộp thành một thẻ, cộng suất.
      const pending = mergePendingByDish(split.pending);
      const kitchenBatches = split.batches;
      setPendingDishes(pending);
      setMealRequirements(demandByMeal);
      setBatches(kitchenBatches);
      return { pending };
    } catch (err) {
      console.warn("Lỗi tải tiến độ chế biến hôm nay:", err);
      if (!signal?.aborted) {
        setPendingDishes([]);
        setMealRequirements({});
        setHasApprovedMenu(false);
        setUnapprovedGrades([]);
        setBatches([]);
        setLoadError(err.message || "Không thể tải tiến độ chế biến hôm nay.");
      }
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, [meals, activeMeals]);

  useEffect(() => {
    const controller = new AbortController();
    loadTodayData(controller.signal);
    return () => controller.abort();
  }, [loadTodayData]);

  // Xử lý xác nhận bắt đầu nấu

  // Xử lý ghi nhận nấu xong
  const handleCompleteCooking = async (batch) => {
    if (!batch?.id) return;
    setActionLoadingId(batch.id);
    try {
      await KitchenService.completeBatch(batch.id);
      refreshDayProgress();
      const nowISO = new Date().toISOString();
      setBatches((prev) =>
        prev.map((b) => (b.id === batch.id ? { ...b, status: "COMPLETED", completedAt: nowISO } : b))
      );
      if (selectedItem?.id === batch.id) {
        setSelectedItem((prev) => ({ ...prev, status: "COMPLETED", completedAt: nowISO }));
      }
      notice({
        msg: `Đã nấu xong: ${batchDisplayName(batch)}`,
        isSuccess: true,
      });
    } catch (err) {
      notice({
        msg: err.message || "Không thể ghi nhận nấu xong.",
        isSuccess: false,
      });
    } finally {
      setActionLoadingId(null);
    }
  };

  // Nút "Nấu" / kéo món sang Đang nấu: lô do hệ thống lập sẵn theo đợt giao (không lập lô thủ công).
  // Tải lại tiến độ; món đã có lô chính thức sẽ nằm ở cột Đang nấu, chưa có thì báo lý do chờ.
  const handleStartCooking = async (dish) => {
    if (!dish || submittingId) return;
    if (dish.unfinalizedClasses?.length) {
      notice({ msg: "Các lớp chưa chốt suất ăn, chưa thể nấu.", isSuccess: false });
      return;
    }
    setSubmittingId(dish.id);
    try {
      // Mẻ chính thức chưa nấu: ghi giờ bắt đầu nấu rồi mới sang cột Đang nấu.
      for (const id of dish.readyBatchIds || []) {
        try {
          await KitchenService.confirmBatch(id);
        } catch (err) {
          notice({ msg: err.message || "Không thể bắt đầu nấu.", isSuccess: false });
          await loadTodayData();
          return;
        }
      }
      if (dish.readyBatchIds?.length) refreshDayProgress();
      const result = await loadTodayData();
      if (!result) return;
      const waiting = result.pending.find((item) => item.id === dish.id && item.mealType === dish.mealType);
      notice(
        waiting
          ? { msg: `"${dish.name}": ${waiting.waitReason}.`, isSuccess: false }
          : { msg: `Đã chuyển "${dish.name}" sang Đang nấu.`, isSuccess: true },
      );
    } finally {
      setSubmittingId(null);
    }
  };

  // Mở Popup lưu mẫu thực phẩm 24h
  const handleOpenSampleModal = (batch) => {
    setSampleBatch(batch);
    setIsSampleModalOpen(true);
  };

  // Xử lý lưu mẫu thực phẩm 24h
  const handleSaveSample = async (samplePayload) => {
    if (!sampleBatch?.id) return;
    setSampleLoading(true);
    try {
      const savedSample = await KitchenService.createBatchSample(sampleBatch.id, samplePayload);
      refreshDayProgress();
      setBatches((prev) =>
        prev.map((b) =>
          b.id === sampleBatch.id
            ? {
                ...b,
                retainedFoodSamples: [...(b.retainedFoodSamples || []), savedSample],
              }
            : b
        )
      );
      if (selectedItem?.id === sampleBatch.id) {
        setSelectedItem((prev) => ({
          ...prev,
          retainedFoodSamples: [...(prev?.retainedFoodSamples || []), savedSample],
        }));
      }
      notice({
        msg: `Đã lưu mẫu 24h: ${batchDisplayName(sampleBatch)}`,
        isSuccess: true,
      });
      setIsSampleModalOpen(false);
      setSampleBatch(null);
    } catch (err) {
      notice({
        msg: err.message || "Không thể lưu mẫu thực phẩm.",
        isSuccess: false,
      });
    } finally {
      setSampleLoading(false);
    }
  };

  // Mở popup xem chi tiết lô khi ấn icon con mắt hoặc thẻ
  const handleOpenDetail = async (item) => {
    setSelectedItem(item);
    setIsModalOpen(true);

    if (item?.id && item?.batchCode) {
      try {
        const fullDetail = await KitchenService.getBatchDetail(item.id);
        if (fullDetail) {
          const adapted = adaptBatchDetail(fullDetail, meals);
          setSelectedItem((prev) =>
            prev?.id === item.id
              ? {
                  ...prev,
                  ...adapted,
                  retainedFoodSamples: fullDetail.retainedFoodSamples ?? prev.retainedFoodSamples,
                  completedAt: fullDetail.completedAt ?? prev.completedAt,
                  confirmedAt: fullDetail.confirmedAt ?? prev.confirmedAt,
                  cookingStartedAt: fullDetail.cookingStartedAt !== undefined ? fullDetail.cookingStartedAt : prev.cookingStartedAt,
                  batchCode: adapted.code || prev.batchCode,
                  ingredients: adapted.ingredients?.length ? adapted.ingredients : prev.ingredients,
                }
              : prev
          );
        }
      } catch (err) {
        console.warn("Không thể tải chi tiết lô từ API:", err);
      }
    }
  };

  const handleViewFullPage = (item) => {
    const targetId = item?.batchId || item?.id;
    if (targetId) {
      navigate(ROUTER.SCHOOL_KITCHEN_BATCH_DETAIL.replace(":id", targetId));
    }
  };

  const hasAnyData = pendingDishes.length > 0 || batches.length > 0;

  return (
    <div className={styles.createBatchContainer}>
      <div className={styles.formContainer}>
        {/* Header Bar với tiêu đề Tiến độ chế biến */}
        <CreateBatchHeader
          title="Tiến độ chế biến"
          subtitle="Theo dõi lô do hệ thống lập theo đợt giao: nấu xong và lưu mẫu"
        />
        {loadError ? (
          <InlineError messages={[loadError]} />
        ) : loading ? (
          <div
            style={{
              padding: "80px 0",
              display: "flex",
              justifyContent: "center",
              alignItems: "center",
            }}
          >
            <FoodPrintLoading />
          </div>
        ) : (
          <CreateBatchKanban
            emptyState={!hasAnyData && hasApprovedMenu ? (
          <p role="status" className={styles.portionWarning}>Chưa có nhu cầu suất ăn cần chế biến. Vui lòng kiểm tra việc chốt suất của các lớp.</p>
        ) : !hasAnyData ? (
          <div className="p-8 my-6 text-center bg-white rounded-xl border border-slate-200 shadow-sm">
            <h3 className="text-slate-800 font-semibold text-lg mb-2">
              Chưa có thực đơn được duyệt cho ngày hôm nay
            </h3>
            <p className="text-slate-500 text-sm max-w-md mx-auto mb-6">
              Hệ thống không tìm thấy món ăn nào thuộc thực đơn đã duyệt hôm nay. Vui lòng kiểm tra lại thực đơn trường học hoặc quay lại sau.
            </p>
            <div style={{ display: "flex", justifyContent: "center", gap: 12 }}>
              <button
                type="button"
                className="px-5 py-2.5 bg-slate-100 text-slate-700 rounded-lg text-sm font-medium hover:bg-slate-200 transition cursor-pointer"
                onClick={() => navigate(ROUTER.SCHOOL_KITCHEN_BATCHES)}
              >
                Về danh sách lô chế biến
              </button>
            </div>
          </div>
        ) : null}
            pendingDishes={pendingDishes}
            batches={batches}
            mealRequirements={mealRequirements}
            meals={meals}
            activeMeals={activeMeals}
            selectedMeal={selectedMeal}
            onSelectMeal={handleSelectMeal}
            mealLocked={mealLocked}
            onOpenDetail={handleOpenDetail}
            onStartCooking={askStartCooking}
            mealTimes={mealTimes}
            dayProgress={dayProgress}
            unapprovedGrades={unapprovedGrades}
            onNotify={(msg) => notice({ msg, isSuccess: false })}
            onOpenSampleModal={handleOpenSampleModal}
            onCompleteCooking={askCompleteCooking}
            onViewBatchDetail={handleViewFullPage}
            submittingId={submittingId}
            actionLoadingId={actionLoadingId}
          />
        )}

        {/* Modal chi tiết lô dạng Popup xem nhanh với icon con mắt */}
        {confirmElement}

        <CreateBatchDetailModal
          open={isModalOpen}
          onClose={() => setIsModalOpen(false)}
          item={selectedItem}
          meals={meals}
          onConfirmCreate={askStartCooking}
          onCompleteCooking={askCompleteCooking}
          onOpenSampleModal={handleOpenSampleModal}
          submitting={Boolean(submittingId || actionLoadingId)}
          onViewBatchDetail={handleViewFullPage}
        />


        {/* Modal nhập lưu mẫu thực phẩm 24h ngay tại chỗ */}
        <RetainedSampleModal
          isOpen={isSampleModalOpen}
          onClose={() => {
            if (!sampleLoading) {
              setIsSampleModalOpen(false);
              setSampleBatch(null);
            }
          }}
          onConfirm={handleSaveSample}
          batchData={
            sampleBatch
              ? {
                  ...sampleBatch,
                  code: sampleBatch.batchCode || sampleBatch.code,
                  dishName: sampleBatch.name || sampleBatch.dishName,
                  dishes: sampleBatch.dishes?.length
                    ? sampleBatch.dishes
                    : [
                        {
                          dishId: sampleBatch.dishId,
                          name: sampleBatch.name || sampleBatch.dishName,
                        },
                      ],
                  retainedFoodSamples: sampleBatch.retainedFoodSamples || [],
                }
              : {}
          }
          loading={sampleLoading}
        />
      </div>
    </div>
  );
}


export default function CookingProgressRoute() {
  if (import.meta.env.DEV && new URLSearchParams(window.location.search).get("preview") === "1") return <CookingProgressPreview />;
  return <CreateBatchPage />;
}
