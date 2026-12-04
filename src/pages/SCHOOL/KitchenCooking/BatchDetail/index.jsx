import MealOverdueBanner from "src/components/MealOverdueBanner";
import React, { useState, useEffect, useCallback, useContext } from "react";
import { useParams, useNavigate } from "react-router-dom";
import FoodPrintLoading from "src/components/FoodPrintLoading";
import { Alert, Button } from "@mui/material";
import {
  ArrowLeft,
  CheckCircle2,
  CookingPot,
  FlaskConical,
  Check,
} from "lucide-react";
import ROUTER from "src/router/ROUTER";
import { StoreContext } from "src/contexts";
import BlockchainProofCard from "src/components/BlockchainProof/BlockchainProofCard";
import notice from "src/components/Notice";
import KitchenService from "src/services/KitchenService";
import useSchoolMeals from "src/hooks/useSchoolMeals";
import { isSealedError } from "src/services/BlockchainProofService/seal";
import { adaptBatchDetail, canRecordBatchSample, isCookingStarted } from "src/services/KitchenService/adapter";
import BatchDetailHeader from "./component/BatchDetailHeader";
import BatchDishesCard from "./component/BatchDishesCard";
import BatchAdditionalInfo from "./component/BatchAdditionalInfo";
import ConfirmBatchModal from "./component/ConfirmBatchModal";
import RetainedSampleModal from "./component/RetainedSampleModal";
import styles from "./index.module.scss";
import { isVietnamWeekend, WEEKEND_LOCK_MESSAGE } from "src/utils/weekend";
import { mealWindowBlock } from "src/utils/mealWindow";

export default function KitchenBatchDetail() {
  const weekendLocked = isVietnamWeekend();
  const { id } = useParams();
  const navigate = useNavigate();
  const { meals } = useSchoolMeals();
  const { userStore } = useContext(StoreContext) || {};
  const permissions = userStore?.user?.permissions || [];
  const canSeeProof = permissions.includes("traceability.view");
  const canAnchorProof = permissions.includes("traceability.verify");

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [batchData, setBatchData] = useState(null);
  const [sampleData, setSampleData] = useState(null);
  const [actionLoading, setActionLoading] = useState(false);

  // Modals
  const [isConfirmOpen, setIsConfirmOpen] = useState(false);
  const [isSampleOpen, setIsSampleOpen] = useState(false);

  const [scheduledMeals, setScheduledMeals] = useState([]);
  const [dayProgress, setDayProgress] = useState(null);
  const [clock, setClock] = useState(() => Date.now());
  useEffect(() => {
    const controller = new AbortController();
    KitchenService.getContext({ signal: controller.signal, forceRefresh: true })
      .then((context) => {
        if (!controller.signal.aborted && Array.isArray(context.meals)) setScheduledMeals(context.meals);
      })
      .catch(() => {});
    KitchenService.getDayProgress({ signal: controller.signal })
      .then((progress) => {
        if (!controller.signal.aborted) setDayProgress(progress);
      })
      .catch(() => {});
    const timer = setInterval(() => setClock(Date.now()), 60000);
    return () => {
      controller.abort();
      clearInterval(timer);
    };
  }, []);

  const fetchBatch = useCallback(
    async (signal) => {
      if (!id) return;
      setLoading(true);
      setError("");
      try {
        const rawBatch = await KitchenService.getBatchDetail(id, { signal });
        const adapted = adaptBatchDetail(rawBatch, meals);
        adapted.mealTypeCode = rawBatch?.mealType || "";
        adapted.serviceDate = rawBatch.MenuDay?.menuDate?.slice(0, 10);
        adapted.cookingStarted = isCookingStarted(rawBatch);
        setBatchData(adapted);

        // Tải thông tin mẫu lưu nếu mẻ đã hoàn thành
        if (adapted.status === "COMPLETED") {
          const samples = await KitchenService.getBatchSample(id, { signal });
          const sampleList = Array.isArray(samples)
            ? samples
            : samples
              ? [samples]
              : [];
          setSampleData(sampleList.length > 0 ? sampleList[0] : null);
          adapted.retainedFoodSamples = sampleList;
          setBatchData({ ...adapted });
          return { ...adapted };
        }
        setSampleData(null);
        return adapted;
      } catch (err) {
        if (!signal?.aborted) {
          setError(err.message || "Không thể tải thông tin lô chế biến.");
        }
      } finally {
        if (!signal?.aborted) {
          setLoading(false);
        }
      }
    },
    [id, meals],
  );

  useEffect(() => {
    const controller = new AbortController();
    fetchBatch(controller.signal);
    return () => controller.abort();
  }, [fetchBatch]);

  const getStartBlock = (now) => {
    if (!batchData) return "";
    const dayMealCodes = dayProgress && dayProgress.date === batchData.serviceDate
      ? dayProgress.menus.flatMap((menu) => menu.meals.map((meal) => meal.mealType))
      : [];
    return mealWindowBlock(batchData.mealTypeCode, scheduledMeals, now, dayMealCodes, batchData.serviceDate);
  };

  // Xác nhận và bắt đầu nấu mẻ chưa nấu.
  const handleConfirmBatch = async () => {
    const reason = getStartBlock(new Date());
    if (reason) {
      notice({ msg: reason, isSuccess: false });
      return;
    }
    setActionLoading(true);
    try {
      await KitchenService.confirmBatch(id);
      notice({
        msg: "Đã bắt đầu nấu",
        isSuccess: true,
      });
      setIsConfirmOpen(false);
      await fetchBatch();
    } catch (err) {
      notice({
        msg: err.message || "Không thể xác nhận nấu.",
        isSuccess: false,
      });
    } finally {
      setActionLoading(false);
    }
  };

  // Xử lý ghi nhận nấu xong (Chuyển sang COMPLETED)
  const handleCompleteBatch = async () => {
    setActionLoading(true);
    try {
      await KitchenService.completeBatch(id);
      notice({
        msg: "Đã nấu xong",
        isSuccess: true,
      });
      const completed = await fetchBatch();
      if (canRecordBatchSample(completed)) setIsSampleOpen(true);
    } catch (err) {
      notice({
        msg: err.message || "Không thể ghi nhận nấu xong.",
        isSuccess: false,
      });
    } finally {
      setActionLoading(false);
    }
  };

  // Xử lý lưu mẫu thực phẩm 24h
  const handleSaveSample = async (samplePayload) => {
    setActionLoading(true);
    try {
      const created = await KitchenService.createBatchSample(id, samplePayload);
      setSampleData(created);
      notice({
        msg: "Đã lưu mẫu 24 giờ",
        isSuccess: true,
      });
      setIsSampleOpen(false);
      const refreshed = await fetchBatch();
      if (canRecordBatchSample(refreshed)) setIsSampleOpen(true);
    } catch (err) {
      if (isSealedError(err)) {
        // Mẫu của món này đã được lưu (và niêm phong) trước đó: tải lại để thấy bản đã chốt.
        setIsSampleOpen(false);
        notice({ msg: err.message, type: "warning" });
        await fetchBatch();
        return;
      }
      notice({
        msg: err.message || "Không thể ghi nhận lưu mẫu thực phẩm.",
        isSuccess: false,
      });
    } finally {
      setActionLoading(false);
    }
  };

  if (loading) {
    return (
      <div className={styles.batchDetailPage} aria-busy="true">
        <div
          style={{
            padding: "96px 0",
            display: "flex",
            justifyContent: "center",
            alignItems: "center",
          }}
        >
          <FoodPrintLoading />
        </div>
      </div>
    );
  }

  if (error || !batchData) {
    return (
      <div className={styles.batchDetailPage}>
        <div
          style={{
            padding: "32px 0",
            display: "flex",
            flexDirection: "column",
            gap: 16,
          }}
        >
          <Alert
            severity="error"
            action={
              <Button color="inherit" onClick={() => fetchBatch()}>
                Tải lại
              </Button>
            }
          >
            {error || "Không tìm thấy thông tin lô chế biến này."}
          </Alert>
          <div>
            <Button
              variant="outlined"
              startIcon={<ArrowLeft size={16} />}
              onClick={() => navigate(ROUTER.SCHOOL_KITCHEN_BATCHES)}
            >
              Quay lại danh sách lô
            </Button>
          </div>
        </div>
      </div>
    );
  }

  const isDraft = batchData.status === "DRAFT" || batchData.status === "UNCONFIRMED";
  const isConfirmed = batchData.status === "CONFIRMED";
  const isCompleted = batchData.status === "COMPLETED";
  const canStart = isDraft || (isConfirmed && !batchData.cookingStarted);
  const canComplete = isConfirmed && batchData.cookingStarted;
  const mealBlock = canStart ? getStartBlock(new Date(clock)) : "";
  const actionTitle = weekendLocked ? WEEKEND_LOCK_MESSAGE : mealBlock || undefined;
  const totalDishes = batchData.dishes?.length || 1;
  const sampledCount = batchData.retainedFoodSamples?.length || (sampleData ? 1 : 0);
  const allSamplesDone = batchData.dishes?.length > 1
    ? (batchData.retainedFoodSamples?.length || 0) >= batchData.dishes.length
    : Boolean(sampleData);

  return (
    <div className={styles.batchDetailPage}>
      <div className={styles.container}>
        <MealOverdueBanner key={id} step={isCompleted ? 4 : 3} />
        {/* 1. Header Trang & Thao tác chính */}
        <BatchDetailHeader
          batchData={{
            ...batchData,
            servingTime: scheduledMeals.find((meal) => meal.code === batchData.mealTypeCode)?.servingStart ?? null,
          }}
          onOpenConfirmModal={() => setIsConfirmOpen(true)}
          onCompleteBatch={handleCompleteBatch}
          actionLoading={actionLoading}
          onOpenSampleModal={() => setIsSampleOpen(true)}
          hasSample={Boolean(sampleData)}
          allSamplesDone={allSamplesDone}
          sampledCount={sampledCount}
          totalDishes={totalDishes}
          mealBlock={mealBlock}
        />

        {mealBlock && !weekendLocked && (
          <Alert severity="info" className={styles.mealBlockAlert}>
            {mealBlock}
          </Alert>
        )}

        {/* UC 22-1: phần thừa Đợt 1 của cùng bữa – món */}
        {batchData.leftovers?.length > 0 && (
          <Alert severity={batchData.round2Status === "NOT_NEEDED" ? "success" : "info"}>
            {batchData.round2Status === "NOT_NEEDED"
              ? "Thừa từ Đợt 1 (Đợt 2 không cần, có thể linh động cho thêm vào món): "
              : "Phần dư Đợt 1 sẽ ghép vào mẻ Đợt 2: "}
            {batchData.leftovers
              .map(
                (row) =>
                  `${row.ingredientName} · ${row.source || row.lotCode} · ${Number(row.quantity).toLocaleString("vi-VN", { maximumFractionDigits: 3 })} ${row.unit}`,
              )
              .join("; ")}
          </Alert>
        )}

        {/* 2. Danh sách món ăn thuộc lô chế biến (sổ xuống xem nguyên liệu chính & gia vị) */}
        <BatchDishesCard batchData={batchData} />

        {/* 3. Thông tin bổ sung tinh gọn */}
        <BatchAdditionalInfo batchData={batchData} />

        {/* 4. Niêm phong blockchain: mẻ đã hoàn thành và từng mẫu lưu */}
        {isCompleted && canSeeProof && (
          <>
            <BlockchainProofCard
              kind="cooking-batches"
              recordId={batchData.id}
              title="Niêm phong mẻ nấu"
              canAnchor={canAnchorProof}
            />
            {(batchData.retainedFoodSamples || [])
              .filter((sample) => sample?.id)
              .map((sample) => {
                const dish = batchData.dishes?.find((d) => d.dishId === sample.dishId);
                return (
                  <BlockchainProofCard
                    key={sample.id}
                    kind="retained-samples"
                    recordId={sample.id}
                    title={`Niêm phong mẫu lưu${dish?.name ? ` – ${dish.name}` : ""}`}
                    canAnchor={canAnchorProof}
                    refreshKey={sample.disposedAt || sample.updatedAt || ""}
                  />
                );
              })}
          </>
        )}
      </div>

      {/* 4. Thanh thao tác nhanh cố định trên Mobile (< 768px) */}
      <div className={styles.mobileStickyBar}>
        <div className={styles.mobileBarInner}>
          {canStart && (
            <button
              type="button"
              className={styles.mobilePrimaryBtn}
              onClick={() => setIsConfirmOpen(true)}
              disabled={actionLoading || weekendLocked || Boolean(mealBlock)}
              title={actionTitle}
            >
              <CheckCircle2 size={18} />
              <span>Xác nhận nấu</span>
            </button>
          )}

          {canComplete && (
            <button
              type="button"
              className={styles.mobilePrimaryBtn}
              onClick={handleCompleteBatch}
              disabled={actionLoading || weekendLocked}
              title={weekendLocked ? WEEKEND_LOCK_MESSAGE : undefined}
            >
              <CookingPot size={18} />
              <span>{actionLoading ? "Đang ghi nhận…" : "Ghi nhận nấu xong"}</span>
            </button>
          )}

          {isCompleted && (
            <>
              {allSamplesDone ? (
                <div className={styles.mobileSampleDone}>
                  <Check size={18} />
                  <span>Đã lưu mẫu thực phẩm (24h)</span>
                </div>
              ) : (
                <button
                  type="button"
                  className={styles.mobilePrimaryBtn}
                  onClick={() => setIsSampleOpen(true)}
                  disabled={actionLoading || weekendLocked}
                  title={weekendLocked ? WEEKEND_LOCK_MESSAGE : undefined}
                >
                  <FlaskConical size={18} />
                  <span>
                    Ghi nhận mẫu lưu 24h
                    {totalDishes > 1 ? ` (${sampledCount}/${totalDishes})` : ""}
                  </span>
                </button>
              )}
            </>
          )}
        </div>
      </div>

      {/* 5. Modals */}
      <ConfirmBatchModal
        isOpen={isConfirmOpen}
        onClose={() => setIsConfirmOpen(false)}
        onConfirm={handleConfirmBatch}
        batchData={batchData}
        loading={actionLoading}
      />

      <RetainedSampleModal
        isOpen={isSampleOpen}
        onClose={() => setIsSampleOpen(false)}
        onConfirm={handleSaveSample}
        batchData={batchData}
        loading={actionLoading}
      />
    </div>
  );
}
