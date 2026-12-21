import { isVietnamWeekend, WEEKEND_LOCK_MESSAGE } from "src/utils/weekend";
import { NO_DATA_TEXT } from "src/constants/ui";
import { formatAllocationDecimal as fmt, sumAllocationPortions as sumPortions, compareAllocationPortions as compare } from "src/utils/allocationDecimal";
import React, { useContext, useState } from "react";
import {
  Accordion, AccordionDetails, AccordionSummary, Alert, Button,
  Dialog, DialogActions, DialogContent, DialogTitle, ToggleButton, ToggleButtonGroup,
} from "@mui/material";
import { BarChart3, CheckCircle2, ChevronDown, Edit3, GraduationCap, Info } from "lucide-react";
import { StoreContext } from "src/contexts";
import SealBadge from "src/components/SealBadge";
import { isWithinCorrectionWindow } from "src/utils/correctionWindow";
import { mealLabel as resolveMealLabel, mealTone, orderMealCodes } from "src/utils/schoolMeals";
import ClassAllocationDetailModal from "./ClassAllocationDetailModal";
import DistributionCorrectionModal from "./DistributionCorrectionModal";
import lt from "src/components/ListToolbar/ListToolbar.module.scss";
import styles from "./AllocationDetails.module.scss";

export function distributionBlockMessage(mealDistribution, meals = []) {
  if (!mealDistribution) return "";
  if (
    mealDistribution.blockedByMealCode ||
    mealDistribution.blockedByMealName ||
    mealDistribution.blockedByLunch
  ) {
    if (mealDistribution.message) return mealDistribution.message;
    const blockerName = mealDistribution.blockedByMealCode
      ? resolveMealLabel(
          mealDistribution.blockedByMealCode,
          meals,
          mealDistribution.blockedByMealName || "",
        )
      : mealDistribution.blockedByMealName || "bữa trước";
    return `Cần xác nhận giao ${blockerName} trước.`;
  }
  return "";
}

function AllocationRow({ title, summary, icon, badge, expanded, onChange, children }) {
  return (
    <Accordion disableGutters elevation={0} className={styles.row} expanded={expanded} onChange={onChange}>
      <AccordionSummary expandIcon={<ChevronDown size={16} />}>
        {icon && <span className={styles.rowIcon}>{icon}</span>}
        <span className={styles.rowCopy}>
          <span className={styles.rowHeading}>
            <strong>{title}</strong>
            {summary && <span className={styles.summary}>{summary}</span>}
          </span>
        </span>
        {badge}
      </AccordionSummary>
      <AccordionDetails>{children}</AccordionDetails>
    </Accordion>
  );
}

export default function AllocationDetails({ data, meals = [], activeMeals = [], dirty, saving, onDiscard, onConfirm, meal, onMealChange, locked = isVietnamWeekend() }) {
  const { userStore } = useContext(StoreContext) || {};
  const permissions = userStore?.user?.permissions || [];
  const [groupBy, setGroupBy] = useState("batch");
  const [expandedBatches, setExpandedBatches] = useState(() => new Set());
  const [confirmMeal, setConfirmMeal] = useState(null);
  const [selectedClassDetail, setSelectedClassDetail] = useState(null);
  const [correctionOpen, setCorrectionOpen] = useState(false);

  const { distribution, grades } = data || {};
  const mealTypes = orderMealCodes(
    [
      ...(data?.mealDistribution || []).map((entry) => entry.mealType),
      ...(distribution?.demands || []).map((demand) => demand.mealType),
      ...(data?.batches || []).map((batch) => batch.mealType),
      ...activeMeals.map((item) => item.code),
    ],
    meals,
  );
  const labelOf = (code) => {
    const distName = data?.mealDistribution?.find((entry) => entry.mealType === code)?.mealName;
    return resolveMealLabel(code, meals, distName || "");
  };
  const lowerLabelOf = (code) => {
    const text = labelOf(code);
    return text && text !== code ? text.toLowerCase() : text;
  };
  const visibleMeals = meal ? [meal] : mealTypes;
  const visibleDemands = (distribution?.demands || []).filter((demand) => visibleMeals.includes(demand.mealType));

  const batchesById = new Map(
    (data?.batches || []).map((batch, index) => [
      batch.id,
      {
        ...batch,
        name:
          batch.batchNumber != null
            ? `Lô ${batch.batchNumber}`
            : batch.name || `Lô chế biến ${index + 1}`,
        recipients: [],
      },
    ]),
  );

  const classesById = new Map();
  for (const demand of visibleDemands) {
    const meals = classesById.get(demand.classId) ?? [];
    meals.push(demand);
    classesById.set(demand.classId, meals);
    for (const entry of (demand.batches || [])) {
      batchesById.get(entry.batchId)?.recipients?.push({ ...entry, demand });
    }
  }

  const visibleBatches = [...batchesById.values()].filter((batch) => visibleMeals.includes(batch.mealType));
  const isIncomplete = (demand) =>
    demand.requiredPortions > 0 &&
    (!demand.demandFinalized || compare(demand.allocatedPortions || 0, demand.requiredPortions) < 0);
  // Cảnh báo chỉ tính các bữa đang xem, không cộng dồn lớp của bữa khác.
  const incomplete = visibleDemands.filter(isIncomplete);
  const mealDistribution = data?.mealDistribution?.find((entry) => entry.mealType === meal);
  const delivered = mealDistribution?.status === "DISTRIBUTED";
  const canRequestDistributionCorrection =
    delivered &&
    permissions.includes("meal_allocation.update") &&
    isWithinCorrectionWindow(mealDistribution?.seal?.sealedAt || mealDistribution?.distributedAt);
  const ready = mealDistribution?.status === "READY";
  const canConfirm = ready && !saving && !dirty && !locked;
  const mealLabel = meal ? lowerLabelOf(meal) : NO_DATA_TEXT;
  const blockMessage = distributionBlockMessage(mealDistribution, meals);
  const allVisibleBatchKeys = grades && Array.isArray(grades) && grades.length > 0
    ? grades.flatMap((g) =>
        (g.dishes || [])
          .filter((d) => visibleMeals.includes(d.mealType))
          .flatMap((d) => (d.batches || []).map((b) => `${d.dishId}_${b.cookingBatchId}`)),
      )
    : visibleBatches.map((b) => b.id);

  const allVisibleExpanded =
    allVisibleBatchKeys.length > 0 && allVisibleBatchKeys.every((k) => expandedBatches.has(k));

  function toggleAllVisibleExpansion() {
    setExpandedBatches((current) => {
      const next = new Set(current);
      for (const k of allVisibleBatchKeys) {
        if (allVisibleExpanded) next.delete(k);
        else next.add(k);
      }
      return next;
    });
  }

  function getClassDishesDetail(demand) {
    if (!grades || !Array.isArray(grades) || grades.length === 0) {
      return (demand.batches || []).map((b) => ({
        dishName: "Món ăn trong bữa",
        allocatedPortions: b.allocatedPortions,
        batches: [
          {
            batchCode:
              b.batchNumber != null
                ? `Lô ${b.batchNumber}`
                : batchesById.get(b.batchId)?.name || "Lô chế biến",
            allocatedPortions: b.allocatedPortions,
          },
        ],
      }));
    }

    // Xác định khối chứa lớp hiện tại
    const myGrade = grades.find((g) =>
      (g.demands || []).some((d) => (d.id || d.dailyMealPortionId) === demand.id),
    );

    const targetDishes = myGrade
      ? (myGrade.dishes || []).filter((dish) => dish.mealType === demand.mealType)
      : grades.flatMap((g) => g.dishes || []).filter((dish) => dish.mealType === demand.mealType);

    const result = [];
    for (const dish of targetDishes) {
      const matchingBatches = [];
      let totalDishAllocated = 0;

      for (const batchSlot of dish.batches || []) {
        const entry = (batchSlot.entries || []).find(
          (e) => (e.dailyMealPortionId || e.id) === demand.id,
        );
        if (entry && (entry.allocatedPortions || entry.portions) > 0) {
          const count = entry.allocatedPortions || entry.portions;
          totalDishAllocated = sumPortions([totalDishAllocated,count]);
          matchingBatches.push({
            batchCode:
              batchSlot.batchNumber != null
                ? `Lô ${batchSlot.batchNumber}`
                : batchSlot.batchCode || "Lô chế biến",
            allocatedPortions: count,
          });
        }
      }

      // Luôn trả về tất cả các món ăn trong thực đơn của khối (kể cả món chưa phân lô)
      result.push({
        dishId: dish.dishId,
        dishName: dish.dishName,
        allocatedPortions: totalDishAllocated,
        requiredPortions: dish.classRequirements?.find((row) => row.demandId === demand.id)?.requiredPortions ?? demand.requiredPortions,
        batches: matchingBatches,
      });
    }
    return result;
  }

  return (
    <div className={styles.details}>
      <div className={styles.toolbar}>
        <ToggleButtonGroup
          size="small"
          exclusive
          value={meal}
          aria-label="Bữa ăn"
          disabled={saving}
          onChange={(_, value) => {
            if (value) {
              setConfirmMeal(null);
              onMealChange(value);
            }
          }}
        >
          {mealTypes.map((type) => (
            <ToggleButton key={type} value={type}>{labelOf(type)}</ToggleButton>
          ))}
        </ToggleButtonGroup>

        <div className={styles.viewSwitch}>
          <ToggleButtonGroup
            size="small"
            exclusive
            value={groupBy}
            aria-label="Cách xem phân bổ"
            onChange={(_, value) => value && setGroupBy(value)}
          >
            <ToggleButton value="batch">
              <BarChart3 size={15} /> Theo lô
            </ToggleButton>
            <ToggleButton value="class">
              <GraduationCap size={15} /> Theo lớp
            </ToggleButton>
          </ToggleButtonGroup>

          {groupBy === "batch" && (
            <Button
              variant="outlined"
              size="small"
              disabled={!allVisibleBatchKeys.length}
              onClick={toggleAllVisibleExpansion}
            >
              {allVisibleExpanded ? "Thu gọn tất cả" : "Mở tất cả"}
            </Button>
          )}
        </div>
      </div>

      {groupBy === "batch" && (
        <>
          {grades && Array.isArray(grades) && grades.length > 0 ? (
            grades.map((grade) => (
              <section key={grade.gradeId} className={styles.group}>
                <div className={styles.groupHeading}>
                  <h2>
                    <span aria-hidden="true" />
                    {grade.gradeName}
                  </h2>
                  <span className={styles.badge}>
                    {grade.demands?.length || 0} lớp ·{" "}
                    <strong>
                      {(grade.demands || []).reduce((sum, d) => sum + (d.totalPortions || 0), 0)} suất
                    </strong>
                  </span>
                </div>

                {(grade.dishes || [])
                  .filter((dish) => visibleMeals.includes(dish.mealType))
                  .map((dish) => (
                    <div key={dish.dishId} style={{ display: "grid", gap: "var(--space-2)" }}>
                      <p className={styles.kicker} style={{ marginTop: "var(--space-1)" }}>
                        Món: {dish.dishName} ({labelOf(dish.mealType)}) — {fmt(dish.totalRequiredPortions)} suất
                      </p>

                      {(dish.batches || []).map((batchSlot) => {
                        const entries = batchSlot.entries || [];
                        const allocated = sumPortions(entries.map(e=>e.allocatedPortions || e.portions || 0));
                        const isFull = batchSlot.plannedPortions > 0 && compare(allocated,batchSlot.plannedPortions)>=0;

                        const batchRowKey = `${dish.dishId}_${batchSlot.cookingBatchId}`;
                        return (
                          <AllocationRow
                            key={batchRowKey}
                            title={
                              batchSlot.batchNumber != null
                                ? `Lô ${batchSlot.batchNumber}`
                                : batchSlot.batchCode || `Lô chế biến`
                            }
                            expanded={expandedBatches.has(batchRowKey)}
                            onChange={(_, expanded) => {
                              setExpandedBatches((prev) => {
                                const next = new Set(prev);
                                if (expanded) next.add(batchRowKey);
                                else next.delete(batchRowKey);
                                return next;
                              });
                            }}
                            summary={`${fmt(allocated)}/${fmt(batchSlot.plannedPortions)} suất`}
                            badge={
                              <span className={styles.badge} data-complete={isFull}>
                                {isFull ? "Đã phân hết" : "Chưa phân hết"}
                              </span>
                            }
                          >
                            {entries.length ? (
                              <>
                                <p className={styles.kicker}>Các lớp tiếp nhận ({entries.length})</p>
                                <ul className={styles.tiles}>
                                  {entries.map((entry) => (
                                    <li key={entry.dailyMealPortionId || entry.id}>
                                      <strong>{entry.className || entry.name}</strong>
                                      <span className={styles.tileCount}>
                                        {fmt(entry.allocatedPortions || entry.portions)} suất
                                      </span>
                                    </li>
                                  ))}
                                </ul>
                              </>
                            ) : (
                              "Chưa phân bổ cho lớp nào."
                            )}
                          </AllocationRow>
                        );
                      })}
                    </div>
                  ))}
              </section>
            ))
          ) : (
            visibleMeals.map((type) => {
              const batches = visibleBatches.filter((batch) => batch.mealType === type);
              if (!batches.length) return null;
              const required = visibleDemands
                .filter((demand) => demand.mealType === type)
                .reduce((sum, demand) => sum + demand.requiredPortions, 0);

              return (
                <section key={type} className={styles.group} data-tone={mealTone(type, meals)}>
                  <div className={styles.groupHeading}>
                    <h2>
                      <span aria-hidden="true" />
                      {labelOf(type)}
                    </h2>
                    <span className={styles.badge}>
                      Nhu cầu <strong>{required} suất</strong>
                    </span>
                  </div>
                  {batches.map((batch) => {
                    const allocated = sumPortions(batch.recipients.map(entry=>entry.allocatedPortions));
                    const fullyAllocated = batch.plannedPortions > 0 && compare(allocated,batch.plannedPortions)===0;

                    return (
                      <AllocationRow
                        key={batch.id}
                        title={batch.name}
                        expanded={expandedBatches.has(batch.id)}
                        onChange={(_, expanded) => setBatchExpansion([batch], expanded)}
                        summary={batch.plannedPortions == null ? "Chưa có tổng suất" : `${fmt(batch.plannedPortions)} suất`}
                        badge={
                          <span className={styles.badge} data-complete={fullyAllocated}>
                            {fullyAllocated ? "Đã phân hết" : "Chưa phân hết"}
                          </span>
                        }
                      >
                        {batch.recipients.length ? (
                          <>
                            <p className={styles.kicker}>Lớp tiếp nhận ({batch.recipients.length})</p>
                            <ul className={styles.tiles}>
                              {batch.recipients.map(({ demand, allocatedPortions }) => (
                                <li key={demand.id}>
                                  <strong>{demand.className}</strong>
                                  <span className={styles.tileCount}>{fmt(allocatedPortions)} suất</span>
                                </li>
                              ))}
                            </ul>
                          </>
                        ) : (
                          "Chưa phân bổ cho lớp nào."
                        )}
                      </AllocationRow>
                    );
                  })}
                </section>
              );
            })
          )}
        </>
      )}

      {/* VIEW THEO LỚP: Dạng BẢNG (Table/Grid) */}
      {groupBy === "class" && (
        <div className={styles.classTableWrapper}>
          <table className={`${styles.classTable} ${lt.cardTable}`}>
            <thead>
              <tr>
                <th style={{ width: "25%" }}>Lớp học</th>
                <th style={{ width: "20%" }}>Nhu cầu suất ăn</th>
                <th style={{ width: "55%" }}>Lô món ăn tiếp nhận (nhấp để xem chi tiết)</th>
              </tr>
            </thead>
            <tbody>
              {visibleDemands.map((demand) => {
                const dishesDetail = getClassDishesDetail(demand);
                const summaryString = dishesDetail
                  .filter((d) => d.batches && d.batches.length > 0)
                  .map(
                    (d) =>
                      `${d.dishName}: ${d.batches.map((b) => `${b.batchCode} (${fmt(b.allocatedPortions)})`).join(", ")}`,
                  )
                  .join(" · ");

                // Suất ăn hoàn chỉnh của lớp là số suất nhận được tối thiểu qua tất cả các món trong bữa
                const classAllocatedPortions = dishesDetail.length > 0
                  ? Math.min(...dishesDetail.map((d) => Math.min(demand.requiredPortions, Number(d.allocatedPortions) + Math.max(0, demand.requiredPortions - d.requiredPortions))))
                  : (demand.allocatedPortions ?? 0);
                const isFullPortions = classAllocatedPortions >= demand.requiredPortions;

                return (
                  <tr key={demand.id}>
                    <td>
                      <strong>{demand.className}</strong>
                      <div style={{ fontSize: "var(--text-xs)", color: "var(--text-muted)" }}>
                        {labelOf(demand.mealType)}
                      </div>
                    </td>
                    <td data-label="Nhu cầu suất ăn">
                      <b style={{ color: isFullPortions ? "var(--color-success, #16a34a)" : "var(--color-warning, #d97706)" }}>
                        {classAllocatedPortions}
                      </b> / {demand.requiredPortions} suất
                    </td>
                    <td className={styles.batchSummaryCell} data-label="Lô món ăn tiếp nhận (nhấp để xem chi tiết)">
                      {summaryString ? (
                        <span
                          className={styles.batchSummaryText}
                          title="Nhấp vào để xem chi tiết các món ăn từ từng lô"
                          onClick={() =>
                            setSelectedClassDetail({
                              className: demand.className,
                              totalPortions: demand.requiredPortions,
                              mealLabel: labelOf(demand.mealType),
                              dishes: dishesDetail,
                            })
                          }
                        >
                          <strong>{summaryString}</strong>
                        </span>
                      ) : (
                        <span style={{ color: "var(--text-muted)", fontSize: "var(--text-xs)" }}>
                          Chưa phân bổ lô nào
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {(groupBy === "batch" ? !visibleBatches.length : !visibleDemands.length) && (
        <Alert severity="info">Chưa có dữ liệu phân bổ cho lựa chọn này.</Alert>
      )}

      {incomplete.length > 0 && (
        <Alert severity="warning">
          Còn {incomplete.length} lớp chưa chốt hoặc chưa được phân bổ đủ suất ăn{meal ? ` trong ${lowerLabelOf(meal)}` : ""}.
        </Alert>
      )}

      {dirty && (
        <Alert
          severity="warning"
          action={
            <Button color="inherit" size="small" onClick={onDiscard}>
              Bỏ thay đổi
            </Button>
          }
        >
          Bạn có thay đổi phân bổ chưa được áp dụng ở tab &quot;Phân bổ suất ăn&quot;.
        </Alert>
      )}

      <div className={styles.footer}>
        <div className={styles.footerNote}>
          <CheckCircle2 size={16} />
          <span>
            {delivered
              ? `Suất ăn ${mealLabel} đã được xác nhận bàn giao.`
              : ready
              ? `Đã sẵn sàng xác nhận giao ${mealLabel}.`
              : blockMessage || "Hoàn tất phân bổ đủ suất của bữa này trước khi xác nhận giao."}
          </span>
          <SealBadge seal={mealDistribution?.seal} fallback={delivered} />
        </div>

        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          {canRequestDistributionCorrection && (
            <Button
              variant="outlined"
              startIcon={<Edit3 size={15} />}
              onClick={() => setCorrectionOpen(true)}
            >
              Yêu cầu điều chỉnh phân bổ
            </Button>
          )}
          <Button
            variant="contained"
            disabled={!canConfirm}
            title={locked ? WEEKEND_LOCK_MESSAGE : undefined}
            onClick={() => setConfirmMeal(meal)}
          >
            {`${delivered ? "Đã giao" : "Xác nhận giao"} ${mealLabel}`}
          </Button>
        </div>
      </div>

      <DistributionCorrectionModal
        open={correctionOpen}
        data={data}
        meal={meal}
        mealTitle={labelOf(meal)}
        onClose={() => setCorrectionOpen(false)}
      />

      <Dialog open={Boolean(confirmMeal && confirmMeal === meal)} onClose={() => setConfirmMeal(null)} maxWidth="xs" fullWidth>
        <DialogTitle>Xác nhận giao {mealLabel}</DialogTitle>
        <DialogContent>
          <p>
            Xác nhận bàn giao toàn bộ suất ăn của {mealLabel}?
          </p>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setConfirmMeal(null)}>Hủy</Button>
          <Button
            variant="contained"
            disabled={!canConfirm}
            onClick={() => {
              setConfirmMeal(null);
              onConfirm(confirmMeal);
            }}
          >
            Đồng ý
          </Button>
        </DialogActions>
      </Dialog>

      <ClassAllocationDetailModal
        open={Boolean(selectedClassDetail)}
        onClose={() => setSelectedClassDetail(null)}
        classData={selectedClassDetail}
      />
    </div>
  );
}
