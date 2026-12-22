import React, {
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { useSearchParams } from "react-router-dom";
import { AlertCircle, Check, UtensilsCrossed } from "lucide-react";
import { StoreContext } from "src/contexts";
import STORAGE, { getStorage } from "src/lib/storage";
import FoodPrintLoading from "src/components/FoodPrintLoading";
import useSchoolMeals from "src/hooks/useSchoolMeals";
import useAutoVerification from "src/hooks/useAutoVerification";
import SchoolService from "src/services/SchoolService";
import SchoolGradeService from "src/services/SchoolGradeService";
import TraceabilityService from "src/services/TraceabilityService";
import {
  getPublicMealData,
  isPublicMealError,
  pickDefaultGradeId,
} from "src/utils/publicMeal";
import { vietnamTodayISO } from "src/utils/menuDays";
import TraceabilityHero from "src/pages/SCHOOL/MealTraceability/component/TraceabilityHero";
import TraceabilityBlockchainCard from "src/pages/SCHOOL/MealTraceability/component/TraceabilityBlockchainCard";
import TraceabilityVerificationSummary from "src/pages/SCHOOL/MealTraceability/component/TraceabilityVerificationSummary";
import {
  buildBlockchainSteps,
  buildVerificationSummary,
} from "src/pages/SCHOOL/MealTraceability/component/traceabilityBlockchainAdapter";
import TraceabilityMenuDishes from "src/pages/SCHOOL/MealTraceability/component/TraceabilityMenuDishes";
import TraceabilityFilterBar from "./component/TraceabilityFilterBar";
import { firstDishOfMenu, formatDMY, menuHasDish } from "./dailyMenuMeals";
import styles from "./index.module.scss";

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

// Ngày, khối, bữa, món đang xem được nhớ trong phiên để quay lại từ trang khác (vd. Truy xuất ngược)
// không bị nhảy về ngày hôm nay.
const MEMORY_KEY = "traceability-selection";

function readMemory() {
  try {
    const value = JSON.parse(sessionStorage.getItem(MEMORY_KEY) || "null");
    return value && DATE_PATTERN.test(value.date || "") ? value : {};
  } catch {
    return {};
  }
}

function writeMemory(value) {
  try {
    sessionStorage.setItem(MEMORY_KEY, JSON.stringify(value));
  } catch {
    // Trình duyệt chặn lưu trữ: bỏ qua, chỉ mất việc nhớ lựa chọn.
  }
}

// Cache trong phiên làm việc để chuyển món / đổi ngày / quay lại tab không phải gọi lại API trùng
const schoolCodeCache = new Map();
const gradesCache = new Map();
const dailyMenuCache = new Map();
const traceDataCache = new Map();
const traceInFlightCache = new Map();

function fetchGradeTraceCached({ schoolCode, gradeId, date, mealType }) {
  const key = `${schoolCode}:${gradeId}:${date}:${mealType}`;
  if (traceDataCache.has(key)) {
    return Promise.resolve(traceDataCache.get(key));
  }
  if (traceInFlightCache.has(key)) {
    return traceInFlightCache.get(key);
  }
  const req = TraceabilityService.getGradeMealTraceability({
    schoolCode,
    gradeId,
    date,
    mealType,
  })
    .then((data) => {
      if (data) traceDataCache.set(key, data);
      return data;
    })
    .finally(() => {
      traceInFlightCache.delete(key);
    });
  traceInFlightCache.set(key, req);
  return req;
}

/**
 * Màn truy xuất nguồn gốc dành cho Ban Giám Hiệu:
 * - Thanh lọc ngang: ngày/tháng/năm, khối, bữa
 * - Lưới món của bữa đang chọn, bên dưới là hành trình truy xuất nguồn gốc của món đó
 */
export default function Traceability() {
  const { userStore } = useContext(StoreContext) || {};
  const storedUser = getStorage(STORAGE.USER_INFO);
  const schoolId =
    userStore?.user?.schoolId ||
    userStore?.user?.orgId ||
    storedUser?.schoolId ||
    storedUser?.orgId ||
    "";

  const todayIso = useMemo(() => vietnamTodayISO(), []);
  const [searchParams, setSearchParams] = useSearchParams();
  // Mở từ menu (không có ?date=) thì dùng lựa chọn đã nhớ; có ?date= trên URL thì URL thắng.
  const [remembered] = useState(readMemory);
  const source = searchParams.has("date")
    ? searchParams
    : new URLSearchParams(remembered);
  const paramDate = source.get("date");
  const date = DATE_PATTERN.test(paramDate || "") ? paramDate : todayIso;
  const paramGradeId = source.get("gradeId") || "";
  const paramMealType = source.get("mealType") || "";
  const paramDishId = source.get("dishId") || "";

  const [schoolCode, setSchoolCode] = useState(
    () => schoolCodeCache.get(schoolId) || "",
  );
  const [schoolError, setSchoolError] = useState("");
  const [grades, setGrades] = useState([]);
  const [selectedGradeId, setSelectedGradeId] = useState(paramGradeId);

  const [dailyMenu, setDailyMenu] = useState(null);
  const [loadingMenu, setLoadingMenu] = useState(true);
  const [menuError, setMenuError] = useState(false);

  const [selection, setSelection] = useState({
    mealType: paramMealType,
    dishId: paramDishId,
  });
  const selectedMealType = selection.mealType;
  const selectedDishId = selection.dishId;

  const [loadingTrace, setLoadingTrace] = useState(false);
  const [traceData, setTraceData] = useState(null);
  const [traceError, setTraceError] = useState(null);
  const [toastMsg, setToastMsg] = useState("");
  const { meals: schoolMeals } = useSchoolMeals();

  const showToast = useCallback((msg) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(""), 3000);
  }, []);

  const syncUrlParams = useCallback(
    (next) => {
      setSearchParams(
        (prev) => {
          const params = new URLSearchParams(prev);
          Object.entries(next).forEach(([key, val]) => {
            if (val) params.set(key, val);
            else params.delete(key);
          });
          return params;
        },
        { replace: true },
      );
    },
    [setSearchParams],
  );

  // Đưa lựa chọn đã nhớ lên URL để chia sẻ được và các bước sau đọc từ một nguồn.
  useEffect(() => {
    if (!searchParams.has("date") && remembered.date) {
      setSearchParams(new URLSearchParams(remembered), { replace: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    writeMemory({
      date,
      gradeId: selectedGradeId || "",
      mealType: selectedMealType || "",
      dishId: selectedDishId || "",
    });
  }, [date, selectedGradeId, selectedMealType, selectedDishId]);

  // 1. Tải song song mã trường & danh sách khối ngay khi mở trang (có cache)
  useEffect(() => {
    let active = true;
    if (!schoolId) {
      setSchoolCode("");
      setSchoolError("Không xác định được thông tin trường của tài khoản.");
      setLoadingMenu(false);
      return undefined;
    }

    setSchoolError("");
    const cachedCode = schoolCodeCache.get(schoolId);
    const cachedGrades = gradesCache.get(schoolId);

    if (cachedCode && cachedGrades) {
      setSchoolCode(cachedCode);
      setGrades(cachedGrades);
      setSelectedGradeId((prev) =>
        prev && cachedGrades.some((g) => g.id === prev)
          ? prev
          : pickDefaultGradeId(cachedGrades),
      );
      return undefined;
    }

    const codePromise = cachedCode
      ? Promise.resolve(cachedCode)
      : SchoolService.getSchoolDetailById(schoolId).then((res) => {
          const payload = res?.data?.data || res?.data || res;
          return payload?.code || "";
        });

    const gradesPromise = cachedGrades
      ? Promise.resolve(cachedGrades)
      : SchoolGradeService.list(undefined, {
          skipAuthRedirect: true,
          notifyOnError: false,
        }).then((res) => {
          const raw = res?.data?.data || res?.data || [];
          return Array.isArray(raw) ? raw : [];
        });

    Promise.allSettled([codePromise, gradesPromise]).then(
      ([codeRes, gradesRes]) => {
        if (!active) return;
        const code = codeRes.status === "fulfilled" ? codeRes.value : "";
        const gradeList =
          gradesRes.status === "fulfilled" ? gradesRes.value : [];

        if (!code) {
          setSchoolError("Không tải được mã trường.");
          setLoadingMenu(false);
        } else {
          schoolCodeCache.set(schoolId, code);
          setSchoolCode(code);
        }

        if (gradeList.length > 0) {
          gradesCache.set(schoolId, gradeList);
          setGrades(gradeList);
          setSelectedGradeId((prev) =>
            prev && gradeList.some((g) => g.id === prev)
              ? prev
              : pickDefaultGradeId(gradeList),
          );
        } else if (code) {
          // Fallback lấy danh sách khối công khai nếu API nội bộ trống
          SchoolService.getSchoolGrades(code, date).then((res) => {
            if (!active) return;
            const raw = res?.data?.data || res?.data || [];
            const fallbackList = Array.isArray(raw) ? raw : [];
            if (fallbackList.length > 0) {
              gradesCache.set(schoolId, fallbackList);
            }
            setGrades(fallbackList);
            setSelectedGradeId((prev) =>
              prev && fallbackList.some((g) => g.id === prev)
                ? prev
                : pickDefaultGradeId(fallbackList),
            );
          });
        }
      },
    );

    return () => {
      active = false;
    };
  }, [schoolId, date]);

  // 2. Tải thực đơn trong ngày + prefetch song song truy xuất bữa trưa nếu chưa chọn món
  useEffect(() => {
    if (!schoolCode || !selectedGradeId) return undefined;
    let active = true;
    const menuKey = `${schoolCode}:${date}:${selectedGradeId}`;
    const cachedMenuEntry = dailyMenuCache.get(menuKey);

    if (cachedMenuEntry) {
      setMenuError(cachedMenuEntry.error);
      setDailyMenu(cachedMenuEntry.menu);
      setLoadingMenu(false);
      setSelection((prev) =>
        menuHasDish(cachedMenuEntry.menu, prev.mealType, prev.dishId)
          ? prev
          : firstDishOfMenu(cachedMenuEntry.menu, schoolMeals),
      );
      return undefined;
    }

    setLoadingMenu(true);
    setMenuError(false);

    // Chỉ tải trước khi đã biết bữa đang chọn: đoán bữa đầu của trường sẽ gọi bữa không có trong ngày (404).
    const prefetchMealType = selectedMealType;
    if (prefetchMealType) {
      fetchGradeTraceCached({
        schoolCode,
        gradeId: selectedGradeId,
        date,
        mealType: prefetchMealType,
      }).catch(() => {});
    }

    SchoolService.getDailyMealMenu(schoolCode, date, selectedGradeId)
      .then((res) => {
        if (!active) return;
        const err = isPublicMealError(res);
        const menu = getPublicMealData(res);
        if (!err) {
          dailyMenuCache.set(menuKey, { menu, error: false });
        }
        setMenuError(err);
        setDailyMenu(menu);

        setSelection((prev) =>
          menuHasDish(menu, prev.mealType, prev.dishId)
            ? prev
            : firstDishOfMenu(menu, schoolMeals),
        );
      })
      .catch(() => {
        if (!active) return;
        setMenuError(true);
        setDailyMenu(null);
        setSelection({ mealType: "", dishId: "" });
      })
      .finally(() => {
        if (active) setLoadingMenu(false);
      });

    return () => {
      active = false;
    };
  }, [schoolCode, date, selectedGradeId]);

  // 3. Tải dữ liệu truy xuất 5 chặng cho (khối, ngày, bữa) đang chọn (dùng cache + in-flight dedup)
  useEffect(() => {
    if (!schoolCode || !selectedGradeId || !date || !selectedMealType) {
      setTraceData(null);
      setTraceError(null);
      setLoadingTrace(false);
      return undefined;
    }

    const traceKey = `${schoolCode}:${selectedGradeId}:${date}:${selectedMealType}`;
    const cached = traceDataCache.get(traceKey);
    if (cached) {
      if (!cached.isNotFound) {
        setTraceData(cached);
        setTraceError(null);
      } else {
        setTraceData(null);
        setTraceError({
          title: "Chưa có thông tin truy xuất",
          message:
            cached.message ||
            "Khối chưa có dữ liệu phục vụ bữa ăn cho món và ngày đã chọn.",
        });
      }
      setLoadingTrace(false);
      return undefined;
    }

    let active = true;
    setLoadingTrace(true);
    setTraceError(null);

    fetchGradeTraceCached({
      schoolCode,
      gradeId: selectedGradeId,
      date,
      mealType: selectedMealType,
    })
      .then((data) => {
        if (!active) return;
        if (data && !data.isNotFound) {
          setTraceData(data);
        } else {
          setTraceData(null);
          setTraceError({
            title: "Chưa có thông tin truy xuất",
            message:
              data?.message ||
              "Khối chưa có dữ liệu phục vụ bữa ăn cho món và ngày đã chọn.",
          });
        }
      })
      .catch((err) => {
        if (!active || err?.name === "CanceledError") return;
        setTraceData(null);
        setTraceError({
          title: "Không thể tải dữ liệu truy xuất",
          message:
            err.response?.data?.message ||
            err.message ||
            "Không kết nối được máy chủ truy xuất nguồn gốc.",
        });
      })
      .finally(() => {
        if (active) setLoadingTrace(false);
      });

    return () => {
      active = false;
    };
  }, [schoolCode, selectedGradeId, date, selectedMealType]);

  const handleDateChange = (nextDate) => {
    setSelection({ mealType: "", dishId: "" });
    syncUrlParams({ date: nextDate, mealType: "", dishId: "" });
  };

  const handleGradeChange = (nextGradeId) => {
    setSelectedGradeId(nextGradeId);
    setSelection({ mealType: "", dishId: "" });
    syncUrlParams({ gradeId: nextGradeId, mealType: "", dishId: "" });
  };

  const handleSelectDish = (mealType, dishId) => {
    setSelection({ mealType, dishId });
    syncUrlParams({
      date,
      gradeId: selectedGradeId,
      mealType,
      dishId,
    });
  };

  // Tự kiểm chứng bữa đang xem ngay khi có dữ liệu, như trang công khai: Ban Giám
  // hiệu không phải bấm thêm nút mới biết dữ liệu còn nguyên hay đã bị sửa.
  const verifyParams = useMemo(
    () =>
      traceData && !loadingTrace && schoolCode && selectedGradeId && selectedMealType
        ? { schoolCode, gradeId: selectedGradeId, date, mealType: selectedMealType }
        : null,
    [traceData, loadingTrace, schoolCode, selectedGradeId, date, selectedMealType],
  );
  const {
    data: viewData,
    state: verifyState,
    verifiedAt,
    retry: retryVerify,
  } = useAutoVerification(verifyParams, verifyParams ? traceData : null);

  const dishes = useMemo(
    () => (Array.isArray(viewData?.dishes) ? viewData.dishes : []),
    [viewData],
  );

  const activeDish = useMemo(
    () => dishes.find((d) => d.dishId === selectedDishId) || dishes[0] || null,
    [dishes, selectedDishId],
  );

  const blockchainSteps = useMemo(
    () =>
      buildBlockchainSteps(viewData, activeDish, schoolMeals, {
        checked: verifyState === "done",
        checking: verifyState === "running",
      }),
    [viewData, activeDish, schoolMeals, verifyState],
  );

  const verificationSummary = useMemo(
    () =>
      buildVerificationSummary(viewData, {
        checked: verifyState === "done",
        checking: verifyState === "running",
        failed: verifyState === "failed",
        verifiedAt,
        dish: activeDish,
        dishes,
      }),
    [viewData, verifyState, verifiedAt, activeDish, dishes],
  );

  const hasSelectedDish = Boolean(selectedMealType && selectedDishId);
  const isInitialLoading = !schoolError && (loadingMenu || loadingTrace);

  return (
    <div className={styles.page}>
      {toastMsg && (
        <div className={styles.toastNotice}>
          <Check size={18} color="var(--green-300)" />
          <span>{toastMsg}</span>
        </div>
      )}

      <div className={styles.layout}>
        <TraceabilityFilterBar
          date={date}
          todayDate={todayIso}
          onDateChange={handleDateChange}
          grades={grades}
          selectedGradeId={selectedGradeId}
          onGradeChange={handleGradeChange}
          dailyMenu={dailyMenu}
          schoolMeals={schoolMeals}
          loadingMenu={loadingMenu}
          menuError={menuError}
          selectedMealType={selectedMealType}
          onSelectDish={handleSelectDish}
        />

        <section className={styles.mainTrace} aria-live="polite">
          {schoolError && (
            <div className={styles.stateCard}>
              <AlertCircle size={36} className={styles.warnIcon} />
              <h3>Không thể tải thông tin trường</h3>
              <p>{schoolError}</p>
            </div>
          )}

          {isInitialLoading && (
            <div className={styles.stateCard}>
              <FoodPrintLoading />
              <p>Đang tải thực đơn và thông tin truy xuất nguồn gốc...</p>
            </div>
          )}

          {!schoolError && !isInitialLoading && !hasSelectedDish && (
            <div className={styles.stateCard}>
              <UtensilsCrossed size={36} className={styles.mutedIcon} />
              <h3>Chưa có món ăn để truy xuất</h3>
              <p>
                Ngày {formatDMY(date)} chưa có thực đơn cho khối đã chọn. Hãy
                chọn ngày/tháng/năm hoặc khối khác ở thanh lọc phía trên.
              </p>
            </div>
          )}

          {!schoolError &&
            !isInitialLoading &&
            hasSelectedDish &&
            (traceError || !traceData) && (
              <div className={styles.stateCard}>
                <AlertCircle size={36} className={styles.warnIcon} />
                <h3>{traceError?.title || "Chưa có thông tin truy xuất"}</h3>
                <p>
                  {traceError?.message ||
                    "Khối chưa có bữa ăn được phân bổ vào ngày và bữa đã chọn."}
                </p>
              </div>
            )}

          {!schoolError && !isInitialLoading && traceData && (
            <div className={styles.traceStack}>
              <TraceabilityMenuDishes
                dishes={dishes}
                activeDishId={activeDish?.dishId}
                onSelectDish={(dishId) =>
                  handleSelectDish(selectedMealType, dishId)
                }
              />
              <TraceabilityHero
                data={viewData}
                activeDish={activeDish}
                schoolMeals={schoolMeals}
                showMeta={false}
              />
              <TraceabilityVerificationSummary
                summary={verificationSummary}
                onRetry={retryVerify}
                onSelectDish={(dishId) =>
                  handleSelectDish(selectedMealType, dishId)
                }
              />
              <TraceabilityBlockchainCard
                steps={blockchainSteps}
                onNotify={showToast}
              />
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
