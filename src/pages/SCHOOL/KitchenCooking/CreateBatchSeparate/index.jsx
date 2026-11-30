import { hasMealWindow, mealByTime, mealWindowBlock } from "src/utils/mealWindow";
import useConfirmAction from "../CreateBatch/component/useConfirmAction";
import { batchDisplayName } from "../CreateBatch/batchLabel";
import InlineError from "src/components/InlineError"
import CookingProgressPreview from "../CreateBatch/CookingProgressPreview";
import React, { useState, useEffect, useCallback, useRef } from "react";
import { useNavigate } from "react-router-dom";
import FoodPrintLoading from "src/components/FoodPrintLoading";
import notice from "src/components/Notice";
import ROUTER from "src/router/ROUTER";
import KitchenService from "src/services/KitchenService";
import { adaptBatchDetail } from "src/services/KitchenService/adapter";
import CreateBatchSeparateHeader from "./component/CreateBatchSeparateHeader";
import CreateBatchKanban from "../CreateBatch/component/CreateBatchKanban";
import CreateBatchDetailModal from "../CreateBatch/component/CreateBatchDetailModal";
import { loadTodayKitchenData } from "../CreateBatch/todayKitchenData";
import RetainedSampleModal from "../BatchDetail/component/RetainedSampleModal";
import styles from "./index.module.scss";

/**
 * CreateBatchSeparate - Màn hình Tiến độ Chế biến Nấu riêng theo lô (Nhân viên Bếp)
 * Kết nối 100% API thực tế, không dùng Mock Data fallback
 */
function CreateBatchSeparatePage() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [pendingDishes, setPendingDishes] = useState([]);
  const [batches, setBatches] = useState([]);
  const [mealRequirements, setMealRequirements] = useState({});
  const [hasApprovedMenu, setHasApprovedMenu] = useState(false);
  const [selectedMeal, setSelectedMeal] = useState(() => mealByTime(null));
  const manualMealRef = useRef(false);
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
  useEffect(() => {
    const apply = () => {
      if (hasMealWindow(mealTimes) || !manualMealRef.current) setSelectedMeal(mealByTime(mealTimes));
    };
    apply();
    const timer = setInterval(apply, 60000);
    return () => clearInterval(timer);
  }, [mealTimes]);
  const mealLocked = hasMealWindow(mealTimes);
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

  // Tải danh sách món ăn từ thực đơn đã duyệt hôm nay (gộp toàn trường, không tách khối)
  const loadTodayData = useCallback(async (signal) => {
    setLoading(true);
    setLoadError("");
    try {
      const today = new Date();
      const pad = (n) => String(n).padStart(2, "0");
      const todayISO = `${today.getFullYear()}-${pad(today.getMonth() + 1)}-${pad(today.getDate())}`;

      const result = await loadTodayKitchenData(todayISO, signal);
      if (!result || signal?.aborted) return;

      setPendingDishes(result.pending);
      setMealRequirements(result.mealRequirements);
      setHasApprovedMenu(result.hasApprovedMenu);
      setBatches(result.batches);
      return { pending: result.pending };
    } catch (err) {
      console.warn("Lỗi tải tiến độ nấu riêng hôm nay:", err);
      if (!signal?.aborted) {
        setPendingDishes([]);
        setMealRequirements({});
        setHasApprovedMenu(false);
        setBatches([]);
        setLoadError(err.message || "Không thể tải tiến độ chế biến hôm nay.");
      }
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, []);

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
          const adapted = adaptBatchDetail(fullDetail);
          setSelectedItem((prev) =>
            prev?.id === item.id
              ? {
                  ...prev,
                  ...adapted,
                  retainedFoodSamples: fullDetail.retainedFoodSamples ?? prev.retainedFoodSamples,
                  completedAt: fullDetail.completedAt ?? prev.completedAt,
                  confirmedAt: fullDetail.confirmedAt ?? prev.confirmedAt,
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
        {/* Header Bar */}
        <CreateBatchSeparateHeader
          title="Tiến độ chế biến"
          subtitle="Theo dõi lô nấu riêng do hệ thống lập theo đợt giao: nấu xong và lưu mẫu"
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
            selectedMeal={selectedMeal}
            onSelectMeal={handleSelectMeal}
            mealLocked={mealLocked}
            onOpenDetail={handleOpenDetail}
            onStartCooking={askStartCooking}
            mealTimes={mealTimes}
            onNotify={(msg) => notice({ msg, isSuccess: false })}
            onOpenSampleModal={handleOpenSampleModal}
            onCompleteCooking={askCompleteCooking}
            onViewBatchDetail={handleViewFullPage}
            submittingId={submittingId}
            actionLoadingId={actionLoadingId}
          />
        )}

        {/* Modal chi tiết lô dạng Popup xem nhanh */}
        {confirmElement}

        <CreateBatchDetailModal
          open={isModalOpen}
          onClose={() => setIsModalOpen(false)}
          item={selectedItem}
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
  if (import.meta.env.DEV && new URLSearchParams(window.location.search).get("preview") === "1") return <CookingProgressPreview separate />;
  return <CreateBatchSeparatePage />;
}
