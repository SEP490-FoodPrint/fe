import React, { useEffect, useMemo, useState } from "react";
import {
  Link,
  useNavigate,
  useOutletContext,
  useParams,
  useSearchParams,
} from "react-router-dom";
import {
  CircularProgress,
  Typography,
} from "@mui/material";
import { CalendarOff, UtensilsCrossed } from "lucide-react";

import SchoolService from "src/services/SchoolService";
import { PAUSE_LABEL, pauseOn } from "src/lib/mealPause";
import {
  getDailyMenuMeals,
  getPublicMealData,
  isPublicMealError,
  pickDefaultGradeId,
} from "src/utils/publicMeal";

import MealDetailFilterBar from "./component/MealDetailFilterBar";
import MealDishesTable from "./component/MealDishesTable";
import DishIngredientsModal from "./component/DishIngredientsModal";
import { gradeTracePath } from "src/services/TraceabilityService";
import { formatWeekRange } from "src/utils/weeklyMenu";
import { dateForSelectedWeek, vietnamTodayISO } from "src/utils/menuDays";

import "./style.scss";

function MealDetail() {
  const { schoolCode } = useParams();
  const outletContext = useOutletContext() || {};
  const school = outletContext.school || null;
  const activeCode =
    outletContext.schoolCode ||
    school?.code ||
    schoolCode ||
    "";

  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const dateParam = searchParams.get("date") || "";
  const blockParam = searchParams.get("block") || searchParams.get("grade") || "";

  const [dailyMenu, setDailyMenu] = useState(null);
  const [weeklyMenu, setWeeklyMenu] = useState(null);
  const [menuError, setMenuError] = useState(false);
  const [schoolGrades, setSchoolGrades] = useState([]);
  const [gradesLoaded, setGradesLoaded] = useState(false);
  const [loading, setLoading] = useState(true);

  // Danh sách khối chỉ lấy từ danh mục khối gốc của trường (API /grades),
  // độc lập với thực đơn để vẫn hiển thị khi không có menu hoặc menu lỗi.
  // Không có lựa chọn "Toàn trường": thực đơn toàn trường hiển thị ở mọi khối.
  const gradeBlocks = useMemo(() => {
    const seen = new Set();
    return (schoolGrades || [])
      .filter((g) => {
        if (!g?.id || seen.has(g.id)) return false;
        seen.add(g.id);
        return true;
      })
      .map((g) => ({ id: g.id, name: g.name, hasMenu: Boolean(g.hasMenu) }));
  }, [schoolGrades]);

  // Khối hợp lệ trên URL; null khi chưa tải xong hoặc tham số không phải khối của trường
  const resolvedBlockId = useMemo(
    () => (gradeBlocks.some((b) => b.id === blockParam) ? blockParam : null),
    [gradeBlocks, blockParam],
  );
  const selectedBlockId = resolvedBlockId || "";

  // Khi đã tải xong danh mục khối mà URL không có khối hợp lệ (trống, "all"
  // hoặc id nhóm suất ăn cũ), chuyển sang khối đầu tiên có thực đơn.
  useEffect(() => {
    if (!gradesLoaded || resolvedBlockId) return;
    const defaultBlockId = pickDefaultGradeId(gradeBlocks);
    if (!defaultBlockId && !blockParam) return;
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        next.delete("grade");
        if (defaultBlockId) next.set("block", defaultBlockId);
        else next.delete("block");
        return next;
      },
      { replace: true },
    );
  }, [gradesLoaded, resolvedBlockId, gradeBlocks, blockParam, setSearchParams]);

  const selectedBlockObj = useMemo(
    () => gradeBlocks.find((b) => b.id === selectedBlockId) || null,
    [gradeBlocks, selectedBlockId],
  );

  const selectedBlockName = selectedBlockObj?.name || "";

  // Quản lý Popup Modal xem chi tiết nguyên liệu món ăn
  const [modalDish, setModalDish] = useState(null);

  // Danh mục khối gốc của trường: tải riêng, không phụ thuộc thực đơn
  useEffect(() => {
    let isMounted = true;
    setGradesLoaded(false);
    if (!activeCode) return undefined;
    // hasMenu theo tuần của ngày đang xem khi mở trang, dùng để chọn khối mặc định
    SchoolService.getSchoolGrades(activeCode, dateParam || undefined)
      .then((res) => {
        if (!isMounted) return;
        const gradesData = res?.data?.data || res?.data || [];
        setSchoolGrades(Array.isArray(gradesData) ? gradesData : []);
      })
      .catch((err) => {
        console.error("Lỗi khi tải danh sách khối:", err);
        if (isMounted) setSchoolGrades([]);
      })
      .finally(() => {
        if (isMounted) setGradesLoaded(true);
      });
    return () => {
      isMounted = false;
    };
    // Chỉ tải lại khi đổi trường; đổi ngày không cần đổi khối mặc định
  }, [activeCode]);

  // Luồng tải thực đơn ngày và tuần theo mã trường, ngày và khối đã chọn
  useEffect(() => {
    let isMounted = true;
    const fetchData = async () => {
      if (!activeCode || !gradesLoaded) return;
      // Chờ URL được chuẩn hóa sang khối hợp lệ trước khi tải thực đơn
      if (!resolvedBlockId && gradeBlocks.length > 0) return;
      setLoading(true);
      try {
        const gradeQuery = resolvedBlockId || undefined;
        const [dailyResult, weeklyResult] = await Promise.allSettled([
          SchoolService.getDailyMealMenu(activeCode, dateParam, gradeQuery),
          SchoolService.getWeeklyMenu(activeCode, dateParam, gradeQuery),
        ]);

        if (isMounted) {
          const dailyRes = dailyResult.status === "fulfilled" ? dailyResult.value : null;
          const weeklyRes = weeklyResult.status === "fulfilled" ? weeklyResult.value : null;

          setDailyMenu(getPublicMealData(dailyRes));
          setWeeklyMenu(getPublicMealData(weeklyRes));
          setMenuError(
            dailyResult.status === "rejected" || isPublicMealError(dailyRes),
          );
        }
      } catch (err) {
        console.error("Lỗi khi tải dữ liệu thực đơn:", err);
        if (isMounted) {
          setDailyMenu(null);
          setMenuError(true);
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    };

    fetchData();
    return () => {
      isMounted = false;
    };
  }, [activeCode, dateParam, gradesLoaded, resolvedBlockId, gradeBlocks.length]);

  // Chọn tuần hoặc ngày sẽ đổi ?date=, giữ nguyên tham số khối.
  const handleSelectWeek = (newWeekStart) => {
    if (newWeekStart) {
      setSearchParams((prev) => {
        const next = new URLSearchParams(prev);
        // Chọn tuần đang diễn ra thì mở hôm nay, tuần khác mở Thứ Hai.
        next.set("date", dateForSelectedWeek(newWeekStart));
        return next;
      });
    }
  };

  const handleSelectDate = (newDate) => {
    if (newDate) {
      setSearchParams((prev) => {
        const next = new URLSearchParams(prev);
        next.set("date", newDate);
        return next;
      });
    }
  };

  const handleSelectBlock = (newBlockId) => {
    if (newBlockId) {
      setSearchParams((prev) => {
        const next = new URLSearchParams(prev);
        next.set("block", newBlockId);
        return next;
      });
    }
  };

  // Dữ liệu cho tiêu đề và bộ lọc tuần/ngày.
  // Ưu tiên ngày API trả về, sau đó dùng ngày trên URL hoặc ngày hiện tại.
  const activeDateIso = useMemo(() => {
    if (dailyMenu?.date) return dailyMenu.date;
    if (dateParam && /^\d{4}-\d{2}-\d{2}$/.test(dateParam)) return dateParam;
    // Ngày hôm nay theo giờ Việt Nam (toISOString là UTC, trước 7h sáng sẽ lùi một ngày).
    return vietnamTodayISO();
  }, [dailyMenu?.date, dateParam]);

  const activeDateObj = useMemo(
    () => parseIsoDate(activeDateIso),
    [activeDateIso],
  );

  const dayOfWeekName = useMemo(
    () => getDayOfWeekName(activeDateObj),
    [activeDateObj],
  );

  const formattedActiveDate = useMemo(
    () => formatDateDMY(activeDateObj),
    [activeDateObj],
  );

  // Xác định ngày Thứ 2 đầu tuần đang xem
  const weekStartDateIso = useMemo(() => {
    if (dailyMenu?.weekStartDate) return dailyMenu.weekStartDate;
    if (weeklyMenu?.weekStartDate) return weeklyMenu.weekStartDate;
    const day = activeDateObj.getUTCDay();
    const diff = (day === 0 ? -6 : 1) - day;
    const monday = new Date(activeDateObj);
    monday.setUTCDate(activeDateObj.getUTCDate() + diff);
    return monday.toISOString().slice(0, 10);
  }, [dailyMenu?.weekStartDate, weeklyMenu?.weekStartDate, activeDateObj]);

  const weekStartDateObj = useMemo(
    () => parseIsoDate(weekStartDateIso),
    [weekStartDateIso],
  );

  // Danh sách các tuần thực tế từ Backend
  const availableWeeks = useMemo(() => {
    const list = weeklyMenu?.availableWeeks || weeklyMenu?.available_weeks || [];
    if (Array.isArray(list) && list.length > 0) {
      return [...list].sort((a, b) =>
        (a.weekStartDate || "").localeCompare(b.weekStartDate || ""),
      );
    }

    if (weekStartDateIso) {
      // Không có số tuần thật: hiện khoảng ngày thay vì bịa "Tuần 1".
      return [
        {
          id: weekStartDateIso,
          weekStartDate: weekStartDateIso,
          weekRange: weeklyMenu?.weekRange || "",
          title: weekRangeLabel(weekStartDateIso, weeklyMenu?.weekRange),
          weekNumber: null,
        },
      ];
    }
    return [];
  }, [weeklyMenu, weekStartDateIso]);

  // Danh sách các ngày trong tuần đang chọn (Thứ 2 - Thứ 6)
  const daysInWeek = useMemo(() => {
    const dayNames = [
      "Thứ Hai",
      "Thứ Ba",
      "Thứ Tư",
      "Thứ Năm",
      "Thứ Sáu",
    ];

    const availableDaysMap = new Set();
    if (weeklyMenu?.days) {
      for (const d of weeklyMenu.days) {
        if (d.dateIso && !d.isPaused) availableDaysMap.add(d.dateIso);
      }
    }
    const holidayMap = new Map(
      (weeklyMenu?.holidays || []).map((h) => [h.date, h]),
    );

    const result = [];
    for (let i = 0; i < 5; i++) {
      const cur = new Date(weekStartDateObj);
      cur.setUTCDate(weekStartDateObj.getUTCDate() + i);
      const iso = cur.toISOString().slice(0, 10);
      const dd = String(cur.getUTCDate()).padStart(2, "0");
      const mm = String(cur.getUTCMonth() + 1).padStart(2, "0");
      const pause = pauseOn(weeklyMenu?.pauses, iso);
      const holiday = holidayMap.get(iso) || null;
      const dayRow = weeklyMenu?.days?.find((d) => d.dateIso === iso) || null;
      const offReason =
        pause?.reason || holiday?.reason || dayRow?.pauseReason || null;
      const isPaused = Boolean(pause || holiday || dayRow?.isPaused);
      const hasMenu = !isPaused && availableDaysMap.has(iso);

      result.push({
        date: iso,
        dayOfWeek: dayNames[i],
        dayOfMonth: `${dd}/${mm}`,
        hasMenu,
        isPaused,
        pauseReason: offReason,
        isWeekend: false,
      });
    }

    return result;
  }, [weekStartDateObj, weeklyMenu?.days, weeklyMenu?.pauses, weeklyMenu?.holidays]);

  // Chuẩn bị món theo từng bữa (ưu tiên `dailyMenu.meals` theo thứ tự BE trả).
  const mealSections = useMemo(
    () => getDailyMenuMeals(dailyMenu, normalizePublicDish),
    [dailyMenu],
  );

  const handleOpenDishModal = (dish, mealType, traceDish) => {
    if (!dish) return;
    setModalDish({ dish, mealType, traceDish });
  };

  const handleCloseDishModal = () => {
    setModalDish(null);
  };

  // Truy xuất chung theo khối đang xem; dishId chọn sẵn món được bấm theo đúng bữa.
  const canTrace = Boolean(selectedBlockId && activeCode);
  const canTraceModalDish = canTrace && Boolean(modalDish);
  const handleTraceDish = (dish, mealType) => {
    if (!canTrace) return;
    navigate(
      gradeTracePath({
        schoolCode: activeCode,
        gradeId: selectedBlockId,
        date: activeDateIso,
        mealType,
        dishId: dish?.id,
      }),
    );
  };

  const hasMenuContent = useMemo(
    () => mealSections.some((meal) => meal.dishes.length > 0),
    [mealSections],
  );
  const activeWeekDay = useMemo(
    () => daysInWeek.find((d) => d.date === activeDateIso) || null,
    [daysInWeek, activeDateIso],
  );
  const isPausedDay = useMemo(() => {
    if (dailyMenu?.isPaused || activeWeekDay?.isPaused) return true;
    return Boolean(
      pauseOn(weeklyMenu?.pauses, activeDateIso) ||
        (weeklyMenu?.holidays || []).some((h) => h.date === activeDateIso),
    );
  }, [dailyMenu?.isPaused, activeWeekDay?.isPaused, weeklyMenu?.pauses, weeklyMenu?.holidays, activeDateIso]);
  const pauseReason = useMemo(() => {
    if (dailyMenu?.pauseReason) return dailyMenu.pauseReason;
    if (activeWeekDay?.pauseReason) return activeWeekDay.pauseReason;
    return (
      pauseOn(weeklyMenu?.pauses, activeDateIso)?.reason ||
      (weeklyMenu?.holidays || []).find((h) => h.date === activeDateIso)?.reason ||
      ""
    );
  }, [dailyMenu?.pauseReason, activeWeekDay?.pauseReason, weeklyMenu?.pauses, weeklyMenu?.holidays, activeDateIso]);
  const selectedWeekObj = useMemo(
    () =>
      availableWeeks.find((w) => w.weekStartDate === weekStartDateIso) || null,
    [availableWeeks, weekStartDateIso],
  );
  const rawWeekTitle =
    dailyMenu?.menuTitle ||
    weeklyMenu?.title ||
    selectedWeekObj?.title ||
    "";
  const activeWeekNumber =
    weeklyMenu?.weekNumber ?? selectedWeekObj?.weekNumber ?? null;
  const menuTitle =
    rawWeekTitle && !/^Thực đơn\s+Tuần\s+\d+$/i.test(rawWeekTitle)
      ? rawWeekTitle
      : activeWeekNumber
        ? `Thực đơn dinh dưỡng tuần ${activeWeekNumber}`
        : rawWeekTitle || "Thực đơn bữa ăn học đường";

  return (
    <div className="mealDetailPage">
      <div className="mainContent">
        {loading ? (
          <div className="loadingWrapper">
            <CircularProgress
              size={36}
              sx={{ color: "var(--color-primary)" }}
            />
            <span>Đang tải thông tin chi tiết thực đơn...</span>
          </div>
        ) : (
          <>
            {/* 1. Tiêu đề thực đơn + Thanh bộ lọc cỡ lớn: Tuần, Ngày, Khối */}
            <MealDetailFilterBar
              menuTitle={menuTitle}
              availableWeeks={availableWeeks}
              selectedWeekStartDate={weekStartDateIso}
              onSelectWeek={handleSelectWeek}
              daysInWeek={daysInWeek}
              selectedDate={activeDateIso}
              onSelectDate={handleSelectDate}
              gradeBlocks={gradeBlocks}
              selectedBlockId={selectedBlockId}
              onSelectBlock={handleSelectBlock}
            />

            {/* 2. Thực đơn bữa ăn học đường */}
            <section className="mealDishesSection">
              <div className="contentContainer">
                {isPausedDay || !hasMenuContent ? (
                  <div className="emptyStateCard">
                    <div className="emptyIconBox">
                      {isPausedDay ? (
                        <CalendarOff size={32} />
                      ) : (
                        <UtensilsCrossed size={32} />
                      )}
                    </div>
                    <Typography variant="h2" className="emptyTitle">
                      {isPausedDay
                        ? `${PAUSE_LABEL} — ${dayOfWeekName} (${formattedActiveDate})`
                        : menuError
                          ? `Không tải được thực đơn cho ${dayOfWeekName} (${formattedActiveDate})${selectedBlockName ? ` (${selectedBlockName})` : ""}`
                          : `Chưa có thực đơn cho ${dayOfWeekName} (${formattedActiveDate})${selectedBlockName ? ` (${selectedBlockName})` : ""}`}
                    </Typography>
                    {isPausedDay ? (
                      <p className="emptyDesc">
                        Nghỉ: {pauseReason || "Nhà trường tạm dừng bán trú để đảm bảo an toàn thực phẩm."}
                      </p>
                    ) : menuError ? (
                      <p className="emptyDesc">
                        Đã xảy ra lỗi khi tải thực đơn. Vui lòng thử lại sau hoặc
                        chọn ngày, khối khác trong bộ lọc bên trên.
                      </p>
                    ) : (
                      <p className="emptyDesc">
                        Nhà trường chưa cập nhật thực đơn hoặc chưa có lịch phục
                        vụ bán trú vào ngày này
                        {selectedBlockName
                          ? ` cho ${selectedBlockName}`
                          : ""}
                        . Phụ huynh vui lòng chọn ngày hoặc khối khác
                        trong danh sách thả xuống ở bộ lọc bên trên.
                      </p>
                    )}
                    {activeCode && (
                      <Link
                        to={`/school/${activeCode}#thuc-don-tuan`}
                        style={{
                          marginTop: 12,
                          padding: "8px 16px",
                          borderRadius: "var(--radius-md)",
                          backgroundColor: "var(--color-primary)",
                          color: "var(--text-on-primary)",
                          fontWeight: 600,
                          fontSize: "var(--text-sm)",
                          textDecoration: "none",
                        }}
                      >
                        Xem thực đơn toàn tuần của trường
                      </Link>
                    )}
                  </div>
                ) : (
                  <div className="tableLayoutWrapper">
                    <MealDishesTable
                      meals={mealSections}
                      onOpenDishModal={handleOpenDishModal}
                    />
                  </div>
                )}
              </div>
            </section>
          </>
        )}
      </div>

      {/* Chi tiết nguyên liệu của món đang chọn */}
      <DishIngredientsModal
        open={Boolean(modalDish)}
        onClose={handleCloseDishModal}
        dish={modalDish?.dish}
        onTrace={
          canTraceModalDish
            ? () => handleTraceDish(modalDish.traceDish, modalDish.mealType)
            : null
        }
        traceLabel={
          canTraceModalDish
            ? `Truy xuất nguồn gốc món ${modalDish.traceDish.name}`
            : "Chọn khối để truy xuất nguồn gốc món"
        }
      />
    </div>
  );
}

export default MealDetail;

// Hàm phụ định dạng ngày hiển thị và định lượng từng món.
function parseIsoDate(isoStr) {
  if (!isoStr) return new Date();
  const parts = isoStr.split("-").map(Number);
  if (parts.length === 3) {
    return new Date(Date.UTC(parts[0], parts[1] - 1, parts[2]));
  }
  return new Date(isoStr);
}

function getDayOfWeekName(date) {
  const day = date.getUTCDay();
  const names = [
    "Chủ Nhật",
    "Thứ Hai",
    "Thứ Ba",
    "Thứ Tư",
    "Thứ Năm",
    "Thứ Sáu",
    "Thứ Bảy",
  ];
  return names[day];
}

/** Nhãn tuần khi BE không có số tuần: "dd/mm - dd/mm" (thứ Hai – thứ Sáu). */
function weekRangeLabel(mondayIso, weekRange) {
  if (weekRange) return formatWeekRange(weekRange);
  if (!mondayIso) return "";
  const monday = parseIsoDate(mondayIso);
  const friday = new Date(monday);
  friday.setUTCDate(monday.getUTCDate() + 4);
  const dm = (date) =>
    `${String(date.getUTCDate()).padStart(2, "0")}/${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
  return `${dm(monday)} - ${dm(friday)}`;
}

function formatDateDMY(date) {
  const dd = String(date.getUTCDate()).padStart(2, "0");
  const mm = String(date.getUTCMonth() + 1).padStart(2, "0");
  const yyyy = date.getUTCFullYear();
  return `${dd}/${mm}/${yyyy}`;
}

// Chuẩn hóa định lượng trên 1 suất ăn học sinh (loại bỏ số đếm tổng học sinh "450 suất" và hậu tố "/suất")
function formatPerServingPortion(portionStr, defaultPortion) {
  if (!portionStr) return defaultPortion;
  const trimmed = String(portionStr).trim();
  // Nếu chỉ là số đếm tổng suất (ví dụ: "450 suất", "500 suất", "1 suất") -> dùng định lượng khẩu phần chuẩn
  if (/^\d+\s*suất$/i.test(trimmed)) {
    return defaultPortion;
  }
  return trimmed.replace(/\s*\/\s*suất$/i, "");
}

function normalizePublicDish(dish) {
  const ingredients = Array.isArray(dish.ingredients) ? dish.ingredients : [];
  const alternativeDish = dish.alternativeDish
    ? {
        ...dish.alternativeDish,
        portion: formatPerServingPortion(
          dish.alternativeDish.portion,
          dish.alternativeDish.portion || ""
        ),
      }
    : null;
  return {
    ...dish,
    portion: formatPerServingPortion(dish.portion, "Chưa có định lượng"),
    ingredients,
    mainIngredientsText:
      dish.mainIngredientsText ||
      ingredients.map((i) => i.name).filter(Boolean).join(", "),
    alternativeDish,
  };
}
