import { shortList } from "src/utils/shortList";
import QuantityError from "src/components/QuantityError";
import { quantityError } from "src/utils/measurementUnits";
import React, { useState, useMemo, useEffect, useCallback } from "react";
import PropTypes from "prop-types";
import {
  Box,
  Typography,
  Chip,
  Button,
  TextField,
  MenuItem,
  Table,
  TableHead,
  TableRow,
  TableCell,
  TableBody,
  Paper,
  Checkbox,
  Tooltip,
  Alert,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Autocomplete,
  IconButton,
  TableContainer,
  CircularProgress,
  Collapse,
} from "@mui/material";
import {
  ArrowLeft,
  Sunrise,
  Users,
  Send,
  Package,
  Truck,
  Boxes,
  Flame,
  CheckCircle2,
  AlertTriangle,
  AlertCircle,
  Clock,
  Sparkles,
  CalendarCheck,
  Archive,
  Plus,
  Trash2,
  RotateCcw,
  Eye,
  X,
  ChevronDown,
  ChevronUp,

} from "lucide-react";
import IngredientOrderService from "src/services/IngredientOrderService";
import MenuService from "src/services/MenuService";
import useSchoolMeals from "src/hooks/useSchoolMeals";
import { mealLabel as resolveMealLabel, orderMealCodes } from "src/utils/schoolMeals";
import FoodPrintLoading from "src/components/FoodPrintLoading";
import notice from "src/components/Notice";
import {
  PageTitleBar,
  Section,
  listToolbarStyles as lt,
} from "src/components/ListToolbar"
import styles from "./CreateDeliveryView.module.scss";

/**
 * =========================================================================================
 * TÀI LIỆU HƯỚNG DẪN KIẾN TRÚC & LUỒNG NGHIỆP VỤ (DÀNH CHO NGƯỜI MỚI HỌC / DEVELOPER)
 * -----------------------------------------------------------------------------------------
 * Component: CreateDeliveryView
 * Phân hệ: Ban Quản Lý Nguyên Liệu Trường Học (INGREDIENT_MANAGEMENT_DEPARTMENT)
 *
 * MỤC ĐÍCH:
 * Màn hình tạo yêu cầu mua và giao nhận thực phẩm tươi sống chuyên biệt phục vụ bếp ăn bán trú.
 * Áp dụng mô hình giao 2 Đợt chuẩn nhằm hạn chế lãng phí và đảm bảo độ tươi ngon an toàn:
 *
 * 1. ĐỢT 1 (giao sớm, trong khung giờ nhận nguyên liệu của trường):
 *    - Nhập trước ≈50% số suất (nửa sĩ số đăng ký mỗi khối, làm tròn xuống) theo Thực đơn tuần đã được Ban Dinh Dưỡng duyệt.
 *    - Bếp sơ chế, chuẩn bị nước dùng và các món chính nấu sớm.
 *
 * 2. ĐỢT 2 (giao bổ sung sau khi GVCN chốt điểm danh):
 *    - Tự động lấy sĩ số thực tế do Giáo viên chủ nhiệm (GVCN) điểm danh báo về buổi sáng.
 *    - Số suất giao bù = (Sĩ số thực tế GVCN chốt của từng bữa) - (Số suất Đợt 1), tính riêng bữa trưa và bữa xế.
 *    - Giúp trường tiết kiệm chi phí nếu học sinh nghỉ ốm, đồng thời đủ suất ăn cho học sinh.
 *
 * CÁC QUY TẮC NGHIỆP VỤ QUAN TRỌNG (BUSINESS RULES):
 * - Ngày áp dụng (orderDate): Bắt buộc chọn từ hôm nay trở đi, KHÔNG chọn ngày quá khứ,
 *   KHÔNG chọn Thứ Bảy / Chủ Nhật (trường tiểu học không tổ chức ăn bán trú cuối tuần).
 * - Kiểm tra thực đơn tuần: Cần có đủ thực đơn cho các khối lớp của trường. Nếu thiếu khối nào,
 *   hệ thống cảnh báo và có nút gửi nhắc nhở sang Ban Dinh Dưỡng.
 * - Quy đổi đơn vị:
 *   + Đơn vị kg: Hiển thị gam/suất để dễ định lượng, tổng số lượng quy đổi ra kg (2 chữ số thập phân).
 *   + Đơn vị đếm được (trứng, quả, gói...): Tự động làm tròn lên (Math.ceil) để không giao lẻ nửa quả.
 * - Tự động gom hàng theo từng Nhà cung cấp (NCC) đối tác được phân công.
 * =========================================================================================
 */

// Helper format ngày theo chuẩn Việt Nam DD/MM/YYYY
export const formatDateVN = (dateInput) => {
  if (!dateInput) return "";
  const str = String(dateInput).trim();
  const match = str.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (match) {
    return `${match[3]}/${match[2]}/${match[1]}`;
  }
  return str;
};

// Thứ Hai của tuần chứa ngày ISO (yyyy-mm-dd), khớp chuẩn weekStartDate
export const mondayOfIsoDate = (iso) => {
  if (!iso) return "";
  const date = new Date(`${String(iso).slice(0, 10)}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return "";
  date.setUTCDate(date.getUTCDate() - ((date.getUTCDay() + 6) % 7));
  return date.toISOString().slice(0, 10);
};

// Thứ Sáu của tuần chứa ngày Thứ Hai
export const fridayOfIsoDate = (mondayIso) => {
  if (!mondayIso) return "";
  const date = new Date(`${String(mondayIso).slice(0, 10)}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return "";
  date.setUTCDate(date.getUTCDate() + 4);
  return date.toISOString().slice(0, 10);
};

export const getTodayStr = () =>
  new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Ho_Chi_Minh",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());

/**
 * Kiểm tra hợp lệ ngày áp dụng / ngày giao hàng:
 * 1. Không để trống
 * 2. Không được chọn ngày trong quá khứ (< hôm nay)
 * 3. Không chọn Thứ Bảy (6) hoặc Chủ Nhật (0) vì trường học không ăn bán trú cuối tuần
 */
export const validateOrderDate = (dateStr) => {
  if (!dateStr || !String(dateStr).trim()) {
    return "Vui lòng chọn ngày giao hàng.";
  }
  const todayStr = getTodayStr();
  const selected = String(dateStr).slice(0, 10);
  if (selected < todayStr) {
    return "Không thể chọn ngày trong quá khứ. Vui lòng chọn từ ngày hôm nay trở đi.";
  }
  const [y, m, d] = selected.split("-").map(Number);
  const dayOfWeek = new Date(y, m - 1, d).getDay();
  if (dayOfWeek === 0 || dayOfWeek === 6) {
    return "Trường học không tổ chức ăn bán trú vào Thứ Bảy và Chủ Nhật. Vui lòng chọn ngày trong tuần (Thứ Hai - Thứ Sáu).";
  }
  return null;
};

/**
 * Tính ngày đi học kế tiếp (bỏ qua Thứ Bảy và Chủ Nhật)
 * Phục vụ gợi ý chọn ngày tiếp theo khi ngày hiện tại đã hoàn tất cả 2 đợt giao
 */
export const getNextSchoolDay = (baseDateStr) => {
  const [y, m, d] = (baseDateStr || getTodayStr()).split("-").map(Number);
  const date = new Date(y, m - 1, d);
  date.setDate(date.getDate() + 1);
  if (date.getDay() === 6) {
    date.setDate(date.getDate() + 2);
  } else if (date.getDay() === 0) {
    date.setDate(date.getDate() + 1);
  }
  const nextY = date.getFullYear();
  const nextM = String(date.getMonth() + 1).padStart(2, "0");
  const nextD = String(date.getDate()).padStart(2, "0");
  return `${nextY}-${nextM}-${nextD}`;
};

/**
 * Lấy ngày mặc định khi mở form:
 * Nếu hôm nay rơi vào Thứ 7 hoặc Chủ Nhật thì tự động chuyển sang Thứ 2 tới
 */
export const getDefaultOrderDate = () => {
  const today = getTodayStr();
  const [y, m, d] = today.split("-").map(Number);
  const date = new Date(y, m - 1, d);
  if (date.getDay() === 6) {
    date.setDate(date.getDate() + 2);
  } else if (date.getDay() === 0) {
    date.setDate(date.getDate() + 1);
  }
  const nextY = date.getFullYear();
  const nextM = String(date.getMonth() + 1).padStart(2, "0");
  const nextD = String(date.getDate()).padStart(2, "0");
  return `${nextY}-${nextM}-${nextD}`;
};

/**
 * Kiểm tra đơn vị đếm được (nguyên quả, nguyên con, gói, chai...)
 * Nhóm đếm dùng để hiển thị đơn vị; lượng lẻ vẫn được giữ nguyên.
 */
export const isDiscreteUnit = (unit = "") => {
  if (!unit) return false;
  const u = String(unit).toLowerCase().trim();
  const discreteUnits = [
    "quả",
    "trứng",
    "hộp",
    "gói",
    "chai",
    "can",
    "lon",
    "hũ",
    "cái",
    "củ",
    "bắp",
    "ổ",
    "bó",
    "túi",
    "con",
    "miếng",
    "lát",
  ];
  return discreteUnits.includes(u);
};

export const isKgUnit = (unit) => {
  return ["kg", "kilogram", "kilogam"].includes(
    String(unit || "kg")
      .toLowerCase()
      .trim(),
  );
};

export const getPortionUnit = (unit) => {
  return isKgUnit(unit) ? "g" : unit || "";
};

export const formatPortionRate = (rate, unit) => {
  if (rate == null || isNaN(rate) || Number(rate) <= 0) return "";
  if (isKgUnit(unit)) {
    const grams = Number((Number(rate) * 1000).toFixed(2));
    return `${grams} g`;
  }
  return `${rate} ${unit}`;
};

/**
 * Tính số lượng đợt: giữ số lẻ theo độ chính xác lưu trữ, không làm tròn theo đơn vị đếm
 * Ví dụ: 431 * 0.5 = 215.5 quả, giữ nguyên 215.5.
 */
export const calcBatchQty = (qtyPerPortion, portions, unit = "") => {
  const raw = Number(qtyPerPortion) * Number(portions);
  if (isDiscreteUnit(unit)) {
    return Number(raw.toFixed(3));
  }
  return Number(raw.toFixed(3));
};

export const calcQtyPerPortion = (batchQty, portions) => {
  if (!portions || portions <= 0) return 0;
  return Number((Number(batchQty) / portions).toFixed(12));
};

export default function CreateDeliveryView({
  loading = false,
  menus = [],
  deliveries = [],
  initialDate,
  onBack,
  onOpenWeekly,
  batch1Mode = "WEEKLY_AUTO",
  onSubmitBatch1,
  onSubmitBatch2,
}) {
  const { meals } = useSchoolMeals();
  const effectiveMenus = useMemo(() => {
    return Array.isArray(menus) ? menus : [];
  }, [menus]);

  // 1. Ngày áp dụng / giao hàng: kiểm tra hợp lệ (không quá khứ, không cuối tuần)
  const [orderDate, setOrderDate] = useState(() => {
    if (initialDate) return String(initialDate).slice(0, 10);
    return getDefaultOrderDate();
  });

  // Lỗi ngày giao (nếu có: rỗng, quá khứ, Thứ 7/CN)
  const dateError = useMemo(() => validateOrderDate(orderDate), [orderDate]);
  const [selectedMenuId, setSelectedMenuId] = useState(
    () => effectiveMenus[0]?.id || "",
  );
  const [note, setNote] = useState(
    "Vận chuyển bằng xe lạnh chuyên dụng, kiểm tra niêm phong nhiệt độ.",
  );
  const [submitting, setSubmitting] = useState(false);

  // Đồng bộ ngày khi initialDate thay đổi (ví dụ bấm Thêm Đợt 2 từ bảng)
  useEffect(() => {
    if (initialDate) {
      setOrderDate(String(initialDate).slice(0, 10));
      setActualAttendance("");
    }
  }, [initialDate]);

  // Sĩ số GVCN báo cho Đợt 2 (tự động đồng bộ từ API tổng hợp sĩ số của trường)
  const [actualAttendance, setActualAttendance] = useState("");
  const [attendanceLoading, setAttendanceLoading] = useState(false);
  const [attendanceSummary, setAttendanceSummary] = useState(null);
  const [openClassDialog, setOpenClassDialog] = useState(false);

  const fetchAttendance = useCallback(
    async (targetDate) => {
      const d = targetDate || orderDate;
      if (!d) return;
      setAttendanceLoading(true);
      try {
        const summary = await IngredientOrderService.getDailyAttendanceSummary({
          date: d,
        });
        if (summary) {
          setAttendanceSummary(summary);
          if (summary.totalPortions > 0) {
            setActualAttendance(String(summary.totalPortions));
          }
        }
      } catch (err) {
        console.warn("Lỗi đồng bộ sĩ số GVCN:", err);
      } finally {
        setAttendanceLoading(false);
      }
    },
    [orderDate],
  );

  // =========================================================================
  // TỰ ĐỘNG NHẬN DIỆN CHẾ ĐỘ THEO NGÀY (VALIDATE THEO ORDER_DATE)
  // =========================================================================
  const { mode, batch1ForDate, batch2ForDate } = useMemo(() => {
    const target = String(orderDate || "").slice(0, 10);
    const forDate = deliveries.filter(
      (d) => String(d.deliveryDate || "").slice(0, 10) === target,
    );
    const b1 = forDate.find((d) => d.batchType === "BATCH_1");
    const b2 = forDate.find((d) => d.batchType === "BATCH_2");

    // Đợt 1 hỏng khi BE đã hủy (bị từ chối quá 2 lần thì hủy phần chưa nhận).
    // Đang "Bị từ chối / Giao lại" chưa phải hủy: máy chủ chặn Đợt 2 tới khi Đợt 1 nhận đủ và lập mẻ.
    const b1Failed = b1 && b1.status === "CANCELLED";

    let m = "BATCH_1";
    if (b1 && b2) {
      m = "COMPLETED";
    } else if (b1 && b1Failed) {
      m = "BATCH_1_CANCELLED";
    } else if (b1 && !b2) {
      m = "BATCH_2";
    } else {
      m = "BATCH_1";
    }

    return { mode: m, batch1ForDate: b1, batch2ForDate: b2 };
  }, [deliveries, orderDate]);

  // Tự động đồng bộ sĩ số từ GVCN khi chuyển sang mode Đợt 2 hoặc đã đủ 2 đợt (để hiển thị banner đúng sĩ số)
  useEffect(() => {
    if (mode === "BATCH_2" || mode === "COMPLETED") {
      fetchAttendance(orderDate);
    } else {
      setAttendanceSummary(null);
    }
  }, [mode, orderDate, fetchAttendance]);

  // Tuần hiện tại của ngày giao hàng được chọn (Thứ Hai và Thứ Sáu)
  const targetMonday = useMemo(() => {
    return mondayOfIsoDate(orderDate);
  }, [orderDate]);

  const targetFriday = useMemo(() => {
    return fridayOfIsoDate(targetMonday);
  }, [targetMonday]);

  // 1. Lọc toàn bộ thực đơn đã duyệt của ĐÚNG TUẦN ĐÓ
  const menusInCurrentWeek = useMemo(() => {
    if (!targetMonday) return [];
    return effectiveMenus.filter((m) => {
      const mWeek = mondayOfIsoDate(m.weekStartDate || m.mealDate || m.date);
      if (mWeek === targetMonday) return true;
      if (
        Array.isArray(m.menuDays) &&
        m.menuDays.some(
          (d) => mondayOfIsoDate(d.menuDate || d.date) === targetMonday,
        )
      ) {
        return true;
      }
      if (
        Array.isArray(m.days) &&
        m.days.some((d) => mondayOfIsoDate(d.date) === targetMonday)
      ) {
        return true;
      }
      return false;
    });
  }, [effectiveMenus, targetMonday]);

  const hasMenusInWeek = menusInCurrentWeek.length > 0;

  // Tự động đồng bộ selectedMenuId khi đổi tuần / đổi ngày
  useEffect(() => {
    if (menusInCurrentWeek.length > 0) {
      const isCurrentValid = menusInCurrentWeek.some(
        (m) => m.id === selectedMenuId,
      );
      if (!isCurrentValid) {
        setSelectedMenuId(menusInCurrentWeek[0].id);
      }
    } else {
      setSelectedMenuId("");
    }
  }, [menusInCurrentWeek, selectedMenuId]);

  const [schoolGrades, setSchoolGrades] = useState([]);
  const [bypassIncompleteMenu, setBypassIncompleteMenu] = useState(false);

  // Tải danh sách khối chuẩn của trường từ MenuService context
  useEffect(() => {
    let active = true;
    MenuService.getContext()
      .then((ctx) => {
        if (active && Array.isArray(ctx?.grades)) {
          setSchoolGrades(ctx.grades);
        }
      })
      .catch((err) => {
        console.warn(
          "[CreateDeliveryView] Không thể tải danh sách khối trường:",
          err,
        );
      });
    return () => {
      active = false;
    };
  }, []);

  // Reset bypass và trạng thái nhắc nhở khi chuyển tuần
  useEffect(() => {
    setBypassIncompleteMenu(false);
  }, [targetMonday]);

  // Kiểm tra độ hoàn thiện thực đơn của tuần (Toàn trường vs Từng khối)
  const menuCompleteness = useMemo(() => {
    if (!targetMonday) {
      return {
        isComplete: false,
        isSchoolWide: false,
        coveredGrades: [],
        missingGrades: [],
        totalGrades: 0,
      };
    }

    if (!hasMenusInWeek) {
      return {
        isComplete: false,
        isSchoolWide: false,
        coveredGrades: [],
        missingGrades:
          schoolGrades.length > 0
            ? schoolGrades.map((g) => g.name || g.label)
            : ["Toàn trường"],
        totalGrades: schoolGrades.length,
        hasNoMenu: true,
      };
    }

    // 1. Nếu có thực đơn áp dụng Toàn trường
    const schoolWideMenu = menusInCurrentWeek.find(
      (m) =>
        m.isSchoolWide === true ||
        m.targetScope === "Toàn trường" ||
        String(m.name || m.title || "")
          .toLowerCase()
          .includes("toàn trường"),
    );

    if (schoolWideMenu) {
      return {
        isComplete: true,
        isSchoolWide: true,
        coveredGrades:
          schoolGrades.length > 0
            ? schoolGrades.map((g) => g.name)
            : ["Toàn trường"],
        missingGrades: [],
        totalGrades: schoolGrades.length,
      };
    }

    // 2. Nếu chia theo khối, tập hợp tất cả các khối đã có thực đơn duyệt
    const coveredGradeIds = new Set();
    const coveredNames = new Set();

    menusInCurrentWeek.forEach((m) => {
      if (Array.isArray(m.gradeIds)) {
        m.gradeIds.forEach((id) => coveredGradeIds.add(id));
      }
      if (Array.isArray(m.grades)) {
        m.grades.forEach((g) => {
          if (g.id || g.gradeId) coveredGradeIds.add(g.id || g.gradeId);
          if (g.name || g.grade?.name)
            coveredNames.add(g.name || g.grade?.name);
        });
      }
      if (Array.isArray(m.gradeNames)) {
        m.gradeNames.forEach((n) => coveredNames.add(n));
      }
      if (m.targetScope && m.targetScope !== "Khối lớp") {
        coveredNames.add(m.targetScope);
      }
      const titleLower = String(m.title || m.name || "").toLowerCase();
      if (
        titleLower.includes("1-3") ||
        titleLower.includes("khối 1") ||
        titleLower.includes("khối 2") ||
        titleLower.includes("khối 3")
      ) {
        coveredNames.add("Khối 1-3");
      }
      if (
        titleLower.includes("4-5") ||
        titleLower.includes("khối 4") ||
        titleLower.includes("khối 5")
      ) {
        coveredNames.add("Khối 4-5");
      }
    });

    let missing = [];

    if (schoolGrades.length > 0) {
      missing = schoolGrades
        .filter((g) => {
          const idMatched = coveredGradeIds.has(g.id);
          const nameMatched = Array.from(coveredNames).some((cName) => {
            const normC = String(cName).toLowerCase();
            const normG = String(g.name).toLowerCase();
            return (
              normC === normG || normC.includes(normG) || normG.includes(normC)
            );
          });
          return !idMatched && !nameMatched;
        })
        .map((g) => g.name);
    } else {
      // Nhận diện theo 2 nhóm phổ biến (Khối 1-3 và Khối 4-5) nếu DB chưa có bảng Khối
      const coveredList = Array.from(coveredNames).join(" ");
      const hasK13 =
        coveredList.includes("1-3") ||
        coveredList.includes("1") ||
        coveredList.includes("2") ||
        coveredList.includes("3");
      const hasK45 =
        coveredList.includes("4-5") ||
        coveredList.includes("4") ||
        coveredList.includes("5");

      if (hasK13 && !hasK45) {
        missing = ["Khối 4-5"];
      } else if (!hasK13 && hasK45) {
        missing = ["Khối 1-3"];
      }
    }

    return {
      isComplete: missing.length === 0,
      isSchoolWide: false,
      coveredGrades: Array.from(coveredNames),
      missingGrades: missing,
      totalGrades: schoolGrades.length,
    };
  }, [targetMonday, hasMenusInWeek, menusInCurrentWeek, schoolGrades]);

  const isOrderAllowed =
    hasMenusInWeek && (menuCompleteness.isComplete || bypassIncompleteMenu);

  // 2. Quét thực đơn áp dụng theo ngày chọn trong tuần đó
  const matchingMenusForDate = useMemo(() => {
    if (!orderDate || !hasMenusInWeek) return [];
    const target = String(orderDate).slice(0, 10);

    const matches = menusInCurrentWeek.filter((m) => {
      if (Array.isArray(m.menuDays) && m.menuDays.length > 0) {
        return m.menuDays.some(
          (d) => String(d.menuDate || d.date || "").slice(0, 10) === target,
        );
      }
      if (Array.isArray(m.days) && m.days.length > 0) {
        return m.days.some((d) => String(d.date || "").slice(0, 10) === target);
      }
      return true;
    });

    // Chỉ trả về các thực đơn thuộc đúng tuần đó, TUYỆT ĐỐI không fallback sang tuần khác!
    return matches.length > 0 ? matches : menusInCurrentWeek;
  }, [orderDate, hasMenusInWeek, menusInCurrentWeek]);

  const isMultiMenuDate = matchingMenusForDate.length > 1;

  // 3. Danh sách thực đơn hiệu lực (activeMenus) có trích xuất món ăn & nguyên liệu theo ngày
  const activeMenus = useMemo(() => {
    if (!hasMenusInWeek) return [];

    let baseList = [];
    if (mode === "BATCH_2" && batch1ForDate) {
      if (
        Array.isArray(batch1ForDate.menusSummary) &&
        batch1ForDate.menusSummary.length > 1
      ) {
        baseList = batch1ForDate.menusSummary.map((ms) => {
          const found = menusInCurrentWeek.find((m) => m.id === ms.id);
          return (
            found || {
              ...ms,
              mealDate: batch1ForDate.deliveryDate,
              ingredients: [],
            }
          );
        });
      } else if (
        Array.isArray(batch1ForDate.menuIds) &&
        batch1ForDate.menuIds.length > 1
      ) {
        baseList = batch1ForDate.menuIds
          .map((id) => menusInCurrentWeek.find((m) => m.id === id))
          .filter(Boolean);
        if (baseList.length === 0) baseList = matchingMenusForDate;
      } else if (matchingMenusForDate.length > 0) {
        // Đợt 2 luôn luôn ăn theo toàn bộ thực đơn áp dụng của ngày hôm đó (kế thừa trọn vẹn từ Đợt 1)
        baseList = matchingMenusForDate;
      } else {
        const b1Menu =
          menusInCurrentWeek.find((m) => m.id === batch1ForDate.menuId) ||
          matchingMenusForDate[0] ||
          menusInCurrentWeek[0];
        baseList = b1Menu ? [b1Menu] : [];
      }
    } else if (isMultiMenuDate) {
      baseList = matchingMenusForDate;
    } else if (matchingMenusForDate.length === 1) {
      baseList = matchingMenusForDate;
    } else {
      const found = menusInCurrentWeek.find((m) => m.id === selectedMenuId);
      baseList = found ? [found] : [menusInCurrentWeek[0]].filter(Boolean);
    }

    const target = String(orderDate || "").slice(0, 10);
    return baseList.map((m) => {
      if (m.menuDaysMap && m.menuDaysMap[target]) {
        const dayData = m.menuDaysMap[target];
        return {
          ...m,
          dishes: dayData.dishes?.length > 0 ? dayData.dishes : m.dishes,
          ingredients:
            dayData.ingredients?.length > 0
              ? dayData.ingredients
              : m.ingredients,
        };
      }
      return m;
    });
  }, [
    hasMenusInWeek,
    mode,
    batch1ForDate,
    isMultiMenuDate,
    matchingMenusForDate,
    menusInCurrentWeek,
    selectedMenuId,
    orderDate,
  ]);

  const isMultiMenu = activeMenus.length > 1;

  // 3. Phân bổ suất Đợt 1 và Suất tối đa của từng thực đơn
  const menusPortionsMeta = useMemo(() => {
    return activeMenus.map((m, idx) => {
      const maxP = Number(m.maxPortions) || 175;
      const b1P = Math.floor(maxP / 2);
      let scope = m.targetScope;
      if (
        !scope ||
        scope === "Khối lớp" ||
        scope === "Khối 1-5" ||
        scope.includes("Khối lớp 4-5 - Khối lớp 1-3") ||
        scope.includes("4-5 -") ||
        scope.includes("1-3 -")
      ) {
        if (m.name?.includes("1-3") || m.title?.includes("1-3")) {
          scope = "Khối 1-3";
        } else if (m.name?.includes("4-5") || m.title?.includes("4-5")) {
          scope = "Khối 4-5";
        } else if (isMultiMenu) {
          scope = idx === 0 ? "Khối 1-3" : "Khối 4-5";
        } else {
          scope = "Toàn trường";
        }
      }
      return {
        id: m.id,
        name: m.name,
        targetScope: scope,
        maxPortions: maxP,
        batch1Portions: b1P,
      };
    });
  }, [activeMenus, isMultiMenu]);

  const totalMaxPortions = useMemo(() => {
    const sum = menusPortionsMeta.reduce((s, m) => s + m.maxPortions, 0);
    return sum > 0 ? sum : 175;
  }, [menusPortionsMeta]);

  const totalBatch1Portions = useMemo(() => {
    const sum = menusPortionsMeta.reduce((s, m) => s + m.batch1Portions, 0);
    return sum > 0 ? sum : Math.floor(totalMaxPortions / 2);
  }, [menusPortionsMeta, totalMaxPortions]);

  const currentMenu = activeMenus[0] || menusInCurrentWeek[0] || null;
  const maxPortions =
    mode === "BATCH_2" && Number(batch1ForDate?.maxPortions) > 0
      ? Number(batch1ForDate.maxPortions)
      : totalMaxPortions;
  const batch1Portions =
    mode === "BATCH_2" && Number(batch1ForDate?.plannedPortions) > 0
      ? Number(batch1ForDate.plannedPortions)
      : totalBatch1Portions;

  // State sĩ số theo khối và đóng mở xem chi tiết phân rã
  const [gradeAttendance, setGradeAttendance] = useState({});
  const [expandedRows, setExpandedRows] = useState({});

  const toggleExpandRow = (id) => {
    setExpandedRows((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  // Tính số suất giao bù ở Đợt 2
  const parsedAttendance = Number(actualAttendance) || 0;
  // Đợt 2 chỉ tạo được khi mọi lớp có đăng ký suất ăn đã chốt điểm danh (BE cũng chặn).
  const unfinalizedClasses = (attendanceSummary?.classes || []).filter(
    (cls) => Number(cls.registeredPortions) > 0 && cls.status !== "FINALIZED",
  );
  const attendanceReady =
    Boolean(attendanceSummary) && unfinalizedClasses.length === 0;

  const remainingByMenu = useMemo(() => {
    const res = {};
    const classes = attendanceSummary?.classes || [];

    const isClassInMenu = (cls, m, idx) => {
      if (m.isSchoolWide || m.targetScope === "Toàn trường") return true;

      // 1. Đối chiếu theo gradeId nếu có
      if (
        Array.isArray(m.gradeIds) &&
        cls.gradeId &&
        m.gradeIds.includes(cls.gradeId)
      ) {
        return true;
      }
      if (
        Array.isArray(m.grades) &&
        cls.gradeId &&
        m.grades.some((g) => (g.id || g.gradeId) === cls.gradeId)
      ) {
        return true;
      }

      // 2. Đối chiếu theo tên khối hoặc tên lớp
      const cGrade = String(cls.gradeName || "").toLowerCase();
      const cName = String(cls.className || "").trim();
      const mText =
        `${m.targetScope || ""} ${m.name || ""} ${m.title || ""}`.toLowerCase();

      // Khối 1-3
      if (
        mText.includes("1-3") ||
        (!mText.includes("4-5") &&
          (mText.includes("1") || mText.includes("2") || mText.includes("3")))
      ) {
        if (
          cGrade.includes("1") ||
          cGrade.includes("2") ||
          cGrade.includes("3")
        )
          return true;
        if (/^[123]/i.test(cName)) return true;
      }

      // Khối 4-5
      if (
        mText.includes("4-5") ||
        (!mText.includes("1-3") && (mText.includes("4") || mText.includes("5")))
      ) {
        if (cGrade.includes("4") || cGrade.includes("5")) return true;
        if (/^[45]/i.test(cName)) return true;
      }

      // Khi có 2 menu: menu đầu tiên là 1-3, menu thứ hai là 4-5
      if (menusPortionsMeta.length === 2) {
        if (idx === 0) return /^[123]/i.test(cName);
        if (idx === 1) return /^[45]/i.test(cName);
      }

      return false;
    };

    menusPortionsMeta.forEach((m, idx) => {
      let actual = gradeAttendance[m.id];
      let menuClasses = [];

      if (classes.length > 0) {
        menuClasses = classes.filter((cls) => isClassInMenu(cls, m, idx));
      }

      // Nếu chưa nhập thủ công và có danh sách lớp thực tế thuộc khối này:
      // Tính chính xác tổng sĩ số thực tế của các lớp đã chốt (FINALIZED)
      if (
        (typeof actual !== "number" || isNaN(actual)) &&
        menuClasses.length > 0
      ) {
        actual = menuClasses
          .filter((cls) => cls.status === "FINALIZED")
          .reduce((sum, cls) => sum + (Number(cls.actualPortions) || 0), 0);
      }

      // Fallback chỉ khi không tìm thấy lớp nào được gán
      if (typeof actual !== "number" || isNaN(actual)) {
        const ratio =
          totalMaxPortions > 0 ? m.maxPortions / totalMaxPortions : 0.5;
        actual = Math.round(parsedAttendance * ratio);
      }

      // Sĩ số tối đa đăng ký của riêng khối này từ danh sách lớp
      let maxP = m.maxPortions;
      if (menuClasses.length > 0) {
        const regSum = menuClasses.reduce(
          (sum, cls) => sum + (Number(cls.registeredPortions) || 0),
          0,
        );
        if (regSum > 0) maxP = regSum;
      }

      const rem = Math.max(0, actual - m.batch1Portions);
      res[m.id] = {
        maxPortions: maxP,
        batch1Portions: m.batch1Portions,
        actual,
        remaining: rem,
        targetScope: m.targetScope,
      };
    });
    return res;
  }, [
    menusPortionsMeta,
    gradeAttendance,
    parsedAttendance,
    totalMaxPortions,
    attendanceSummary,
  ]);

  const remainingPortions = useMemo(() => {
    if (parsedAttendance <= 0) return 0;
    if (!isMultiMenu) {
      return Math.max(0, parsedAttendance - totalBatch1Portions);
    }
    return Object.values(remainingByMenu).reduce(
      (sum, v) => sum + v.remaining,
      0,
    );
  }, [parsedAttendance, isMultiMenu, totalBatch1Portions, remainingByMenu]);

  // State thu gọn / mở rộng chi tiết cân đối theo từng khối lớp
  const [showGradeBalance, setShowGradeBalance] = useState(false);

  // Loading state cho danh mục nguyên liệu theo thực đơn
  const [itemsLoading, setItemsLoading] = useState(true);
  const isTableLoading = Boolean(loading || itemsLoading);

  // Quản lý danh sách nguyên liệu và định lượng/số lượng tùy chỉnh 2 chiều
  const [itemsState, setItemsState] = useState([]);

  // TASK-08: Lượng nguyên liệu tươi theo khối do Backend tính (công thức theo khối × suất của đợt,
  // cộng cả bữa chính và bữa xế, không làm tròn). Thiếu dữ liệu thì hiển thị lỗi và chặn tạo đơn.
  const [demandError, setDemandError] = useState(null);
  const [demandGrades, setDemandGrades] = useState([]);
  const [demandSchoolWide, setDemandSchoolWide] = useState(false);
  const [batch2NotNeeded, setBatch2NotNeeded] = useState(false);
  const [surplusByGrade, setSurplusByGrade] = useState([]);
  const [shortages, setShortages] = useState([]);
  // Số suất hiển thị lấy từ kết quả chia theo khối của Backend (fallback về cách tính cũ khi chưa có).
  const demandTotals = useMemo(() => {
    if (!demandGrades.length) return null;
    const sum = (k) =>
      demandGrades.reduce((a, g) => a + (Number(g[k]) || 0), 0);
    // Đợt 2 tính riêng từng bữa theo sĩ số GVCN chốt của bữa đó.
    const getMealName = (mealType, fallbackName = "") =>
      resolveMealLabel(mealType, meals, fallbackName);
    const mealCodes = orderMealCodes(
      demandGrades.flatMap((g) => (g.meals || []).map((m) => m.mealType)),
      meals,
    );
    const mealTotals = mealCodes
      .map((mealType) => {
        const rows = demandGrades.flatMap((g) =>
          (g.meals || [])
            .filter((m) => m.mealType === mealType)
            .map((m) => ({ ...m, batch1: Number(g.batch1Portions) || 0 })),
        );
        if (!rows.length) return null;
        return {
          mealType,
          label: getMealName(mealType, rows[0]?.mealName),
          actual: rows.reduce((a, r) => a + (Number(r.actualPortions) || 0), 0),
          batch1: rows.reduce((a, r) => a + r.batch1, 0),
          batch: rows.reduce((a, r) => a + (Number(r.batchPortions) || 0), 0),
        };
      })
      .filter(Boolean);
    const perMeal = mode === "BATCH_2" && mealTotals.length > 1;
    const actual = sum("actualPortions");
    const batch = sum("batchPortions");
    return {
      planned: sum("plannedPortions"),
      batch1: sum("batch1Portions"),
      actual,
      batch,
      actualText: perMeal
        ? mealTotals.map((m) => `${m.label} ${m.actual}`).join(" · ")
        : `${actual}`,
      batchText: perMeal
        ? mealTotals.map((m) => `${m.label} ${m.batch}`).join(" · ")
        : `${batch}`,
      byMeal: perMeal
        ? mealTotals
            .map((m) => `${m.label}: ${m.actual} − ${m.batch1} = ${m.batch}`)
            .join(" · ")
        : "",
      byGrade: demandGrades
        .map((g) =>
          mode === "BATCH_2"
            ? g.meals?.length > 1
              ? `${g.gradeName}: ${g.meals
                  .map(
                    (m) =>
                      `${getMealName(m.mealType, m.mealName)} ${m.actualPortions} − ${g.batch1Portions} = ${m.batchPortions}`,
                  )
                  .join(", ")}`
              : `${g.gradeName}: ${g.actualPortions} − ${g.batch1Portions} = ${g.batchPortions}`
            : `${g.gradeName}: ⌊${g.plannedPortions}/2⌋ = ${g.batch1Portions}`,
        )
        .join(" · "),
    };
  }, [demandGrades, mode, meals]);
  useEffect(() => {
    let cancelled = false;
    setItemsLoading(true);
    setDemandError(null);
    const batchNo = mode === "BATCH_2" ? 2 : 1;
    IngredientOrderService.getFreshDemand({ date: orderDate, batchNo }).then(
      ({ data, error }) => {
        if (cancelled) return;
        if (error || !data) {
          setDemandError(error || "Không tính được nhu cầu nguyên liệu.");
          setDemandGrades([]);
          setBatch2NotNeeded(false);
          setSurplusByGrade([]);
          setShortages([]);
          setItemsState([]);
          setItemsLoading(false);
          return;
        }
        setDemandGrades(Array.isArray(data.grades) ? data.grades : []);
        setDemandSchoolWide(Boolean(data.schoolWide));
        setBatch2NotNeeded(Boolean(data.batch2NotNeeded));
        setSurplusByGrade(Array.isArray(data.surplusByGrade) ? data.surplusByGrade : []);
        setShortages(Array.isArray(data.shortages) ? data.shortages : []);
        // Chỉ hiển thị tổng; chi tiết món × khối không đưa lên giao diện.
        const q3 = (v) => Number((Number(v) || 0).toFixed(3));
        const initialItems = (data.items || []).map((it) => {
          const theoSuat = q3(it.quantity);
          const std = batchNo === 1 ? q3(it.orderQuantity) : theoSuat;
          const carryQty = batchNo === 2 ? q3(it.carryOverQuantity) : 0;
          // TASK-10 v8 (V4, V5): phần bù lưu mẫu của Đợt 1 gom vào tổng Đợt 2.
          const compensationQty =
            batchNo === 2 ? q3(it.sampleCompensationQuantity) : 0;
          return {
            id: it.ingredientId,
            ingredientId: it.ingredientId,
            ingredientEntryId: it.ingredientEntryId,
            name: it.name,
            category: "Thực phẩm tươi sống",
            unit: it.unit,
            supplierId: it.supplierId,
            supplierName: it.supplierName,
            handlingType: "DIRECT_USE",
            isMultiMenu: false,
            fromServerDemand: true,
            breakdown: [],
            computedQty: theoSuat,
            carryToBatch2: batchNo === 1 ? q3(it.carryOverQuantity) : 0,
            // Đợt 1: phần mẫu đặt thêm cho món có mẻ quá nhỏ để cắt mẫu (đã gồm trong số lượng đặt).
            sampleExtraQty: batchNo === 1 ? q3(it.sampleExtraQuantity) : 0,
            carryQty,
            compensationQty,
            defaultQtyPerPortion: 0,
            qtyPerPortion: 0,
            portionInput: "",
            displayRate: "",
            standardQty: std,
            standardQtyInput: String(std),
            isCountUnit: Boolean(it.isCountUnit),
            rawOrderQuantity: q3(it.orderQuantity),
            // V15: lượng đặt cố định theo máy chủ tính (không cho sửa).
            batchQty:
              batchNo === 2
                ? q3(it.roundedOrderQuantity ?? it.orderQuantity)
                : q3(std + carryQty),
          };
        });
        setItemsState(initialItems);
        setItemsLoading(false);
      },
    );
    return () => {
      cancelled = true;
    };
  }, [mode, orderDate, batch1ForDate]);

  // Cập nhật lại số lượng Đợt 2 khi GVCN cập nhật Sĩ số (dựa trên định lượng đã kế thừa từ Đợt 1)
  useEffect(() => {
    if (mode !== "BATCH_2") return;

    setItemsState((prev) => {
      if (!prev || prev.length === 0) return prev;
      return prev.map((item) => {
        if (item.fromServerDemand) return item;

        const isDiscrete = isDiscreteUnit(item.unit);
        let newStdQty = 0;
        let newBreakdown = null;

        if (Array.isArray(item.breakdown) && item.breakdown.length > 0) {
          newBreakdown = item.breakdown.map((bd) => {
            const mRem = remainingByMenu[bd.menuId]?.remaining ?? 0;
            const cQty = Number(((bd.qtyPerPortion || 0) * mRem).toFixed(3));
            return {
              ...bd,
              portions: mRem,
              calculatedQty: cQty,
            };
          });
          const rawSum = newBreakdown.reduce(
            (acc, b) => acc + b.calculatedQty,
            0,
          );
          newStdQty = Number(rawSum.toFixed(3));
        } else {
          newStdQty = calcBatchQty(
            item.qtyPerPortion,
            remainingPortions,
            item.unit,
          );
        }

        return {
          ...item,
          breakdown: newBreakdown || item.breakdown,
          standardQty: newStdQty,
          standardQtyInput: String(newStdQty),
          batchQty: Number(newStdQty.toFixed(3)),
        };
      });
    });
  }, [mode, parsedAttendance, remainingPortions, remainingByMenu]);

  // 1. Chỉnh sửa Định lượng trên 1 suất (CHỈ ÁP DỤNG ĐỢT 1) -> Tự động tính lại Số lượng theo suất
  const handlePortionChange = (id, rawValue) => {
    if (mode !== "BATCH_1") return;

    setItemsState((prev) =>
      prev.map((item) => {
        if (item.id !== id) return item;
        const val = rawValue;
        const num = parseFloat(val);

        if (!isNaN(num) && num > 0) {
          const isDiscrete = isDiscreteUnit(item.unit);
          const isKg = isKgUnit(item.unit);
          const rateInItemUnit = isKg ? num / 1000 : num;
          const newStdQty = calcBatchQty(
            rateInItemUnit,
            batch1Portions,
            item.unit,
          );

          return {
            ...item,
            portionInput: val,
            qtyPerPortion: rateInItemUnit,
            standardQty: newStdQty,
            standardQtyInput: String(newStdQty),
            batchQty: Number(newStdQty.toFixed(3)),
          };
        }

        return {
          ...item,
          portionInput: val,
        };
      }),
    );
  };

  // 2. Chỉnh sửa Số lượng theo suất (CHỈ ÁP DỤNG ĐỢT 1) -> Tự động tính lại Định lượng trên 1 suất
  const handleStandardQtyChange = (id, rawValue) => {
    if (mode !== "BATCH_1") return;

    setItemsState((prev) =>
      prev.map((item) => {
        if (item.id !== id) return item;
        const val = rawValue;
        const num = parseFloat(val);

        if (!isNaN(num) && num > 0 && batch1Portions > 0) {
          const isDiscrete = isDiscreteUnit(item.unit);
          const isKg = isKgUnit(item.unit);
          const finalStdQty = num;
          const newPortion = calcQtyPerPortion(finalStdQty, batch1Portions);
          const displayPortion = isKg
            ? Number((newPortion * 1000).toFixed(2))
            : newPortion;

          return {
            ...item,
            standardQtyInput: val,
            standardQty: finalStdQty,
            qtyPerPortion: newPortion,
            portionInput: String(displayPortion),
            batchQty: Number(finalStdQty.toFixed(3)),
          };
        }

        return {
          ...item,
          standardQtyInput: val,
        };
      }),
    );
  };

  const handlePortionBlur = (id) => {
    setItemsState((prev) =>
      prev.map((item) => {
        if (item.id !== id) return item;
        const num = parseFloat(item.portionInput);
        if (isNaN(num) || num <= 0) {
          const isKg = isKgUnit(item.unit);
          const fallback = isKg
            ? Number((Number(item.qtyPerPortion) * 1000).toFixed(2))
            : item.qtyPerPortion;
          return {
            ...item,
            portionInput: String(fallback),
          };
        }
        return item;
      }),
    );
  };

  const handleStandardQtyBlur = (id) => {
    const candidate = itemsState.find((item) => item.id === id);
    if (candidate && quantityError(candidate.standardQtyInput)) return;
    setItemsState((prev) =>
      prev.map((item) => {
        if (item.id !== id) return item;
        const num = parseFloat(item.standardQtyInput);
        if (isNaN(num) || num <= 0) {
          return {
            ...item,
            standardQtyInput: String(item.standardQty),
          };
        }
        const finalVal = num;
        return {
          ...item,
          standardQty: finalVal,
          standardQtyInput: String(finalVal),
        };
      }),
    );
  };

  // Submit Đợt 2
  // Submit Đợt 1 theo ngày (trường chọn "Đặt theo ngày")
  const handleSubmitBatch1 = async () => {
    if (!onSubmitBatch1) return;
    if (demandError) {
      notice({ msg: demandError, isSuccess: false });
      return;
    }
    if (dateError) {
      notice({ msg: dateError, isSuccess: false });
      return;
    }
    if (!hasMenusInWeek || !activeMenus || activeMenus.length === 0) {
      notice({ msg: "Tuần này chưa có thực đơn được duyệt.", isSuccess: false });
      return;
    }
    if (!isOrderAllowed) {
      notice({
        msg: `Còn ${menuCompleteness.missingGrades.length} khối chưa có thực đơn duyệt: ${shortList(menuCompleteness.missingGrades)}`,
        isSuccess: false,
      });
      return;
    }
    // Nguyên liệu làm tròn xuống còn 0 không đặt ở Đợt 1; toàn bộ đã chuyển sang Đợt 2.
    const batch1Items = itemsState.filter(
      (it) => !(it.fromServerDemand && Number(it.batchQty) === 0),
    );
    if (batch1Items.length === 0) {
      notice({ msg: "Chưa có nguyên liệu để đặt.", isSuccess: false });
      return;
    }
    const invalidItem = batch1Items.find(
      (item) =>
        quantityError(item.batchQty) || quantityError(item.standardQtyInput),
    );
    if (invalidItem) {
      notice({
        msg: `${invalidItem.name}: số lượng phải lớn hơn 0, tối đa 3 số lẻ`,
        isSuccess: false,
      });
      return;
    }
    setSubmitting(true);
    try {
      await onSubmitBatch1({
        menuId: activeMenus[0].id,
        menuIds: activeMenus.map((m) => m.id),
        menus: activeMenus,
        menusSummary: activeMenus.map((m) => ({
          id: m.id,
          name: m.name,
          title: m.title,
          targetScope: m.targetScope,
          maxPortions: m.maxPortions,
        })),
        plannedPortions: totalBatch1Portions,
        maxPortions: totalMaxPortions,
        targetScope: activeMenus
          .map((m) => m.targetScope)
          .filter(Boolean)
          .join(" & "),
        orderDate,
        note,
        items: batch1Items.map((it) => ({
          ingredientEntryId: it.ingredientEntryId || it.id,
          ingredientId: it.ingredientId || it.id,
          ingredientName: it.name,
          handlingType: it.handlingType || "DIRECT_USE",
          unit: it.unit,
          qtyPerPortion: it.qtyPerPortion || 0,
          standardQty: it.standardQty || 0,
          orderedQty: it.batchQty,
          supplierId: it.supplierId,
          supplierName: it.supplierName,
          isCustomized: it.isCustomized || false,
          defaultQtyPerPortion: it.defaultQtyPerPortion,
          breakdown: it.breakdown || null,
        })),
      });
    } catch (error) {
      // Ví dụ: nguyên liệu không có trong danh mục trường hoặc trùng tên nhiều NCC; không đơn nào được tạo.
      notice({
        msg:
          error?.response?.data?.message ||
          error?.message ||
          "Không tạo được đơn đặt hàng.",
        isSuccess: false,
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmitBatch2 = async () => {
    if (batch2NotNeeded) {
      notice({ msg: "Đợt 2 không cần đặt thêm hàng.", isSuccess: false });
      return;
    }
    if (demandError) {
      notice({ msg: demandError, isSuccess: false });
      return;
    }
    if (dateError) {
      notice({
        msg: dateError,
        isSuccess: false,
      });
      return;
    }
    if (
      !hasMenusInWeek ||
      !batch1ForDate ||
      parsedAttendance <= 0 ||
      !attendanceReady
    )
      return;
    if (!isOrderAllowed) {
      notice({
        msg: `Còn ${menuCompleteness.missingGrades.length} khối chưa có thực đơn duyệt: ${shortList(menuCompleteness.missingGrades)}`,
        isSuccess: false,
      });
      return;
    }
    if (itemsState.length === 0) {
      notice({
        msg: "Chưa có nguyên liệu để đặt.",
        isSuccess: false,
      });
      return;
    }
    const invalidItem = itemsState.find(
      (item) =>
        quantityError(item.batchQty) ||
        (mode === "BATCH_1" && quantityError(item.standardQtyInput)),
    );
    if (invalidItem) {
      notice({
        msg: `${invalidItem.name}: số lượng phải lớn hơn 0, tối đa 3 số lẻ`,
        isSuccess: false,
      });
      return;
    }
    setSubmitting(true);
    try {
      await onSubmitBatch2({
        batch1DeliveryId: batch1ForDate.id,
        actualAttendance: parsedAttendance,
        actualAttendanceByGrade: gradeAttendance,
        orderDate,
        note,
        items: itemsState.map((it) => ({
          ingredientEntryId: it.ingredientEntryId || it.id,
          ingredientId: it.ingredientId || it.id,
          ingredientName: it.name,
          handlingType: it.handlingType || "DIRECT_USE",
          unit: it.unit,
          qtyPerPortion: it.qtyPerPortion || 0,
          standardQty: it.standardQty || 0,
          orderedQty: it.batchQty,
          supplierId: it.supplierId,
          supplierName: it.supplierName,
          isCustomized: it.isCustomized || false,
          defaultQtyPerPortion: it.defaultQtyPerPortion,
          breakdown: it.breakdown || null,
        })),
      });
    } catch (error) {
      // Ví dụ: nguyên liệu không có trong danh mục trường hoặc trùng tên nhiều NCC; không đơn nào được tạo.
      notice({
        msg:
          error?.response?.data?.message ||
          error?.message ||
          "Không tạo được đơn đặt hàng.",
        isSuccess: false,
      });
    } finally {
      setSubmitting(false);
    }
  };


  return (
    <Box className={styles.container}>
      {demandError && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {demandError}
        </Alert>
      )}
      {/* 1. Tiêu đề */}
      <PageTitleBar
        before={
          <Tooltip title="Quay lại danh sách">
            <IconButton onClick={onBack} aria-label="Quay lại danh sách">
              <ArrowLeft size={20} />
            </IconButton>
          </Tooltip>
        }
        icon={<Package size={20} />}
        title={
          mode === "BATCH_2"
            ? "Tạo đơn Đợt 2"
            : mode === "BATCH_1"
              ? batch1Mode === "DAILY_MANUAL"
                ? "Tạo đơn Đợt 1"
                : "Đợt 1 tạo theo tuần"
              : "Trạng thái đơn theo ngày"
        }
      />

      {/* 2. Thanh thiết lập: Ngày giao · Thực đơn · Số suất Đợt 1 */}
      <Box className={styles.setupCard}>
        <Box
          className={`${styles.setupGrid} ${mode === "BATCH_1" ? styles.setupGridWithStat : ""}`}
        >
          <Box className={styles.setupField}>
            <TextField
              type="date"
              label="Ngày giao hàng"
              value={orderDate}
              onChange={(e) => {
                setOrderDate(e.target.value);
                setActualAttendance(""); // Reset sĩ số khi đổi ngày
              }}
              size="small"
              fullWidth
              error={Boolean(dateError)}
              helperText={dateError}
              slotProps={{
                inputLabel: { shrink: true },
                htmlInput: { min: getTodayStr() },
              }}
            />
            {/* Chỉ báo khi tuần thiếu / chưa có thực đơn; đủ thực đơn thì không cần hiện */}
            {targetMonday &&
              targetFriday &&
              (!hasMenusInWeek || !menuCompleteness.isComplete) && (
                <span
                  className={`${styles.weekStatus} ${
                    !hasMenusInWeek
                      ? styles.weekStatusError
                      : !menuCompleteness.isComplete
                        ? styles.weekStatusWarn
                        : styles.weekStatusOk
                  }`}
                >
                  <span className={styles.weekDot} aria-hidden="true" />
                  {`Tuần ${formatDateVN(targetMonday)} – ${formatDateVN(targetFriday)} · `}
                  {!hasMenusInWeek
                    ? "Chưa có thực đơn"
                    : !menuCompleteness.isComplete
                      ? `Thiếu: ${menuCompleteness.missingGrades.join(", ")}`
                      : "Đủ thực đơn toàn trường"}
                </span>
              )}
          </Box>

          <Box className={styles.setupField}>
            {mode === "BATCH_1" ? (
              !hasMenusInWeek ? (
                <TextField
                  label="Thực đơn áp dụng"
                  value="Chưa có thực đơn được duyệt"
                  size="small"
                  fullWidth
                  disabled
                  error
                />
              ) : isMultiMenuDate ? (
                <Box className={styles.menuReadonly}>
                  <span className={styles.menuReadonlyLabel}>
                    Thực đơn áp dụng
                  </span>
                  <span className={styles.menuReadonlyValue}>
                    {[...new Set(matchingMenusForDate.map((menu) => String(menu?.name || "").trim()).filter(Boolean))].join(" · ")}
                  </span>
                </Box>
              ) : (
                <TextField
                  select
                  label="Thực đơn áp dụng"
                  value={selectedMenuId}
                  onChange={(e) => setSelectedMenuId(e.target.value)}
                  size="small"
                  fullWidth
                >
                  {menusInCurrentWeek.map((menu) => (
                    <MenuItem key={menu.id} value={menu.id}>
                      {menu.name} — {menu.targetScope} ({menu.maxPortions} suất)
                    </MenuItem>
                  ))}
                </TextField>
              )
            ) : isMultiMenu ? (
              <Box className={styles.menuReadonly}>
                <span className={styles.menuReadonlyLabel}>
                  Thực đơn áp dụng
                </span>
                <span className={styles.menuReadonlyValue}>
                  {[...new Set(activeMenus.map((menu) => String(menu?.name || "").trim()).filter(Boolean))].join(" · ")}
                </span>
              </Box>
            ) : (
              <TextField
                label="Thực đơn áp dụng"
                value={
                  currentMenu
                    ? `${currentMenu.name} (${maxPortions} suất tối đa)`
                    : "Không có thực đơn hợp lệ"
                }
                size="small"
                fullWidth
                disabled
                error={!hasMenusInWeek}
              />
            )}
          </Box>

          {mode === "BATCH_1" && (
            <Box className={styles.setupStat}>
              <span className={styles.setupStatLabel}>
                Đợt 1 · ≈50% suất đăng ký, chia theo khối
              </span>
              <span className={styles.setupStatValue}>
                {demandTotals ? demandTotals.batch1 : batch1Portions}
                <span className={styles.setupStatTotal}>{` / ${
                  demandTotals ? demandTotals.planned : maxPortions
                } suất`}</span>
              </span>
              {demandTotals && !demandSchoolWide && (
                <span className={styles.setupStatBreakdown}>
                  {demandTotals.byGrade}
                </span>
              )}
              {!demandTotals && isMultiMenu && (
                <span className={styles.setupStatBreakdown}>
                  {menusPortionsMeta
                    .map(
                      (m) =>
                        `${m.targetScope}: ${m.batch1Portions}/${m.maxPortions}`,
                    )
                    .join(" · ")}
                </span>
              )}
            </Box>
          )}
        </Box>
      </Box>

      {/* Cảnh báo khi tuần này chưa có thực đơn được duyệt từ bên Dinh dưỡng */}
      {!hasMenusInWeek && (
        <Alert severity="warning">
          <strong>Tuần này chưa có thực đơn được duyệt.</strong> Tuần{" "}
          {formatDateVN(targetMonday)} – {formatDateVN(targetFriday)} chưa có thực
          đơn đã phê duyệt. Liên hệ chuyên viên Dinh dưỡng hoặc BGH để duyệt thực
          đơn trước khi lập yêu cầu nhập hàng.
        </Alert>
      )}

      {/* =====================================================================
          CASE 3: NGÀY ĐÓ ĐÃ CÓ CẢ 2 ĐỢT (HOÀN TẤT)
          ===================================================================== */}
      {mode === "COMPLETED" && (
        <Paper className={styles.completedCard} elevation={0}>
          <Box className={styles.completedHeader}>
            <CalendarCheck size={36} className={styles.completedIcon} />
            <Box>
              <Typography variant="h6" className={styles.completedTitle}>
                Ngày {formatDateVN(orderDate)} Đã Hoàn Thành Lập Cả 2 Đợt Giao
                Hàng!
              </Typography>
              <Typography variant="body2" className={styles.completedDesc}>
                {(() => {
                  const b1Portions =
                    Number(batch1ForDate?.plannedPortions) > 0
                      ? Number(batch1ForDate.plannedPortions)
                      : demandTotals?.batch1 || totalBatch1Portions;
                  const b2Portions =
                    Number(batch2ForDate?.plannedPortions) > 0
                      ? Number(batch2ForDate.plannedPortions)
                      : Number(batch2ForDate?.actualAttendance) > 0
                        ? Number(batch2ForDate.actualAttendance)
                        : Number(attendanceSummary?.totalPortions) > 0
                          ? Number(attendanceSummary.totalPortions)
                          : demandTotals?.actual || demandTotals?.planned || totalMaxPortions;
                  return (
                    <>
                      Đơn hàng đã được chia 2 đợt đầy đủ: Đợt 1 ({b1Portions}{" "}
                      suất ≈ một nửa sĩ số đăng ký) và Đợt 2 ({b2Portions} suất
                      theo sĩ số GVCN chốt).
                    </>
                  );
                })()}
              </Typography>
            </Box>
          </Box>

          <Box className={styles.completedActions}>
            <Button variant="outlined" onClick={onBack}>
              Quay lại danh sách phiếu
            </Button>
            <Button
              variant="contained"
              onClick={() => setOrderDate(getNextSchoolDay(orderDate))}
            >
              Chọn ngày tiếp theo ({formatDateVN(getNextSchoolDay(orderDate))})
            </Button>
          </Box>
        </Paper>
      )}

      {/* =====================================================================
          CASE 4: ĐỢT 1 ĐÃ BỊ HỦY (BỊ TỪ CHỐI QUÁ 2 LẦN)
          ===================================================================== */}
      {mode === "BATCH_1_CANCELLED" && (
        <Paper className={styles.completedCard} elevation={0}>
          <Box className={styles.completedHeader}>
            <AlertTriangle size={36} color="#dc2626" />
            <Box>
              <Typography
                variant="h6"
                sx={{ color: "#dc2626", fontWeight: 700 }}
              >
                Đợt 1 Ngày {formatDateVN(orderDate)} Đã Bị Hủy Nghiệm Thu!
              </Typography>
              <Typography variant="body2" sx={{ color: "#475569", mt: 0.5 }}>
                Đợt 1 của ngày này đã bị hủy (nhà cung cấp bị từ chối giao quá 2
                lần nên phần chưa nhận đã hủy). Không thể lập đơn giao hàng Đợt
                2 khi Đợt 1 chưa nhận đủ hàng và lập mẻ.
              </Typography>
            </Box>
          </Box>

          <Box className={styles.completedActions}>
            <Button variant="outlined" onClick={onBack}>
              Quay lại danh sách phiếu
            </Button>
          </Box>
        </Paper>
      )}

      {/* =====================================================================
          CASE 1: CHƯA CÓ ĐỢT 1 → ĐỢT 1 TẠO THEO TUẦN (specs/weekly-batch1-order)
          ===================================================================== */}
      {mode === "BATCH_1" && batch1Mode !== "DAILY_MANUAL" && (
        <Paper className={styles.completedCard} elevation={0}>
          <Box className={styles.completedHeader}>
            <AlertTriangle size={36} color="#d97706" />
            <Box>
              <Typography variant="h6" sx={{ color: "#b45309", fontWeight: 700 }}>
                Ngày {formatDateVN(orderDate)} chưa có đơn Đợt 1
              </Typography>
              <Typography variant="body2" sx={{ color: "#475569", mt: 0.5 }}>
                Đợt 1 đồ tươi tạo một lần cho cả tuần ngay khi thực đơn tuần được
                duyệt. Mở &quot;Đợt 1 theo tuần&quot; để tạo yêu cầu và đặt giờ giao
                từng ngày. Đợt 2 tạo ở đây sau khi Đợt 1 nhận đủ hàng.
              </Typography>
            </Box>
          </Box>
          <Box className={styles.completedActions}>
            <Button variant="outlined" onClick={onBack}>
              Quay lại danh sách phiếu
            </Button>
            <Button variant="contained" onClick={() => onOpenWeekly(orderDate)}>
              Mở Đợt 1 theo tuần
            </Button>
          </Box>
        </Paper>
      )}

      {/* =====================================================================
          CASE 1b: ĐỢT 1 THEO NGÀY (trường chọn "Đặt theo ngày")
          ===================================================================== */}
      {mode === "BATCH_1" && batch1Mode === "DAILY_MANUAL" && (
        <>
          <Section
            title={
              isTableLoading
                ? "Nguyên liệu Đợt 1"
                : `Nguyên liệu Đợt 1 (${itemsState.length})`
            }
          >
            <Box className={lt.tableWrap}>
              <Table size="small" className={`${lt.dataTable} ${styles.b2Table}`}>
                <colgroup>
                  <col style={{ width: "30%" }} />
                  <col style={{ width: "20%" }} />
                  <col style={{ width: "13%" }} />
                  <col style={{ width: "17%" }} />
                  <col style={{ width: "20%" }} />
                </colgroup>
                <TableHead>
                  <TableRow>
                    <TableCell>Nguyên liệu</TableCell>
                    <TableCell align="right">Theo suất · lẻ sang Đợt 2</TableCell>
                    <TableCell align="right">
                      <Tooltip title="Đặt thêm một phần mẫu cho món có mẻ quá nhỏ, không cắt được phần lưu mẫu từ lượng theo suất. Đã gồm trong số lượng Đợt 1. Mỗi lô lưu một mẫu: nhà cung cấp giao nhiều lô thì phần mẫu của các lô thêm được lấy bù sau.">
                        <span>Phần mẫu</span>
                      </Tooltip>
                    </TableCell>
                    <TableCell align="right">Số lượng Đợt 1</TableCell>
                    <TableCell>Nhà cung cấp</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {isTableLoading ? (
                    <TableRow>
                      <TableCell colSpan={5} align="center" sx={{ py: 5 }}>
                        <Box className={styles.b2Empty}>
                          <FoodPrintLoading size="large" />
                          Đang tải nguyên liệu theo thực đơn...
                        </Box>
                      </TableCell>
                    </TableRow>
                  ) : itemsState.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={5} align="center" sx={{ py: 5 }}>
                        <Box className={styles.b2Empty}>
                          Không có nguyên liệu tươi sống nào cho ngày này.
                        </Box>
                      </TableCell>
                    </TableRow>
                  ) : (
                    itemsState.map((ing) => {
                      const isDiscrete = isDiscreteUnit(ing.unit);
                      const isMulti = Boolean(ing.breakdown && ing.breakdown.length > 1);
                      const isExpanded = Boolean(expandedRows[ing.id]);
                      return (
                        <React.Fragment key={ing.id}>
                          <TableRow hover>
                            <TableCell>
                              <span className={lt.strong}>{ing.name}</span>
                              {isMulti && (
                                <button
                                  type="button"
                                  className={styles.b2Expand}
                                  onClick={() => toggleExpandRow(ing.id)}
                                >
                                  {`${ing.breakdown.length} thực đơn`}
                                  {isExpanded ? " ▲" : " ▼"}
                                </button>
                              )}
                            </TableCell>
                            <TableCell align="right" className={lt.num}>
                              {ing.computedQty ?? ing.standardQty}{" "}
                              <span className={lt.muted}>{ing.unit}</span>
                              {ing.carryToBatch2 > 0 && (
                                <span className={styles.b2Sub}>
                                  → Đợt 2: {ing.carryToBatch2} {ing.unit}
                                </span>
                              )}
                            </TableCell>
                            <TableCell align="right" className={`${lt.num} ${ing.sampleExtraQty > 0 ? styles.b2Plus : lt.muted}`}>
                              {ing.sampleExtraQty > 0 ? `+${ing.sampleExtraQty}` : "—"}
                            </TableCell>
                            <TableCell align="right" className={lt.num}>
                              {Number(ing.standardQty) === 0 ? (
                                <span className={lt.muted}>0 · chuyển hết sang Đợt 2</span>
                              ) : (
                                <>
                                  <span className={styles.b2Total}>{ing.standardQty}</span>{" "}
                                  <span className={lt.muted}>{ing.unit}</span>
                                </>
                              )}
                            </TableCell>
                            <TableCell>{ing.supplierName}</TableCell>
                          </TableRow>
                          {isExpanded && isMulti && (
                            <TableRow>
                              <TableCell colSpan={5} className={styles.b2BreakdownCell}>
                                <Box className={styles.b2Breakdown}>
                                  {ing.breakdown.map((b, bIdx) => (
                                    <span key={bIdx}>
                                      <strong>{b.targetScope || b.menuName}</strong>: {b.portions} suất ×{" "}
                                      {formatPortionRate(b.qtyPerPortion, b.unit || ing.unit)}/suất ={" "}
                                      <strong>
                                        {b.calculatedQty} {isDiscrete ? b.unit || ing.unit : "kg"}
                                      </strong>
                                    </span>
                                  ))}
                                </Box>
                              </TableCell>
                            </TableRow>
                          )}
                        </React.Fragment>
                      );
                    })
                  )}
                </TableBody>
              </Table>
            </Box>
          </Section>

          <Section title="Ghi chú gửi nhà cung cấp">
            <TextField
              value={note}
              onChange={(e) => setNote(e.target.value)}
              multiline
              minRows={2}
              fullWidth
              size="small"
              placeholder="Ví dụ: giao đúng giờ hẹn, kiểm tra niêm phong xe lạnh..."
            />
          </Section>

          <Box className={styles.footerWrap}>
            <Box className={styles.b2Summary}>
              {isTableLoading ? (
                "Đang tải..."
              ) : (
                <>
                  <strong>{itemsState.length}</strong> mặt hàng · Đợt 1{" "}
                  <strong>{demandTotals ? demandTotals.batch1 : batch1Portions}</strong> suất
                </>
              )}
            </Box>
            <Box className={styles.footerActions}>
              <Button onClick={onBack} variant="outlined" color="inherit">
                Hủy bỏ
              </Button>
              <Tooltip
                title={
                  dateError
                    ? dateError
                    : !hasMenusInWeek
                      ? "Tuần này chưa có thực đơn được duyệt"
                      : !isOrderAllowed
                        ? `Chưa đủ thực đơn toàn trường (còn thiếu: ${menuCompleteness.missingGrades.join(", ")})`
                        : itemsState.length === 0
                          ? "Không có nguyên liệu tươi sống nào để tạo đơn"
                          : ""
                }
              >
                <span style={{ display: "inline-block" }}>
                  <Button
                    onClick={handleSubmitBatch1}
                    variant="contained"
                    disableElevation
                    startIcon={
                      submitting ? (
                        <CircularProgress size={16} color="inherit" />
                      ) : (
                        <Send size={18} />
                      )
                    }
                    disabled={
                      submitting ||
                      Boolean(dateError) ||
                      Boolean(demandError) ||
                      !hasMenusInWeek ||
                      !isOrderAllowed ||
                      activeMenus.length === 0 ||
                      itemsState.length === 0 ||
                      isTableLoading
                    }
                  >
                    {submitting ? "Đang gửi..." : "Tạo đơn Đợt 1"}
                  </Button>
                </span>
              </Tooltip>
            </Box>
          </Box>
        </>
      )}

      {/* =====================================================================
          CASE 2: ĐÃ CÓ ĐỢT 1 -> TỰ ĐỘNG CHUYỂN SANG FORM TẠO ĐỢT 2
          ===================================================================== */}
      {mode === "BATCH_2" && (
        <>
          {/* 2. Sĩ số Đợt 2: một dải 3 chỉ số, ghi chú ngắn bên dưới */}
          <Section
            title="Sĩ số Đợt 2"
            extra={
              <Button
                size="small"
                startIcon={<Eye size={16} />}
                onClick={() => setOpenClassDialog(true)}
                className={lt.textBtn}
              >
                Danh sách lớp ({attendanceSummary?.finalizedClasses || 0}/
                {attendanceSummary?.classes?.length || 0} đã chốt)
              </Button>
            }
          >
            <Box className={styles.b2Strip}>
              <Box className={styles.b2Stat}>
                <span className={styles.b2Label}>Sĩ số GVCN chốt</span>
                <span className={styles.b2Value}>
                  {attendanceLoading ? (
                    <span className={styles.b2Loading}>
                      <FoodPrintLoading size={16} /> Đang tải...
                    </span>
                  ) : demandError ? (
                    "—"
                  ) : (
                    <>
                      {demandTotals
                        ? demandTotals.actualText
                        : parsedAttendance > 0
                          ? parsedAttendance
                          : 0}{" "}
                      <small>học sinh</small>
                    </>
                  )}
                </span>
              </Box>
              <Box className={styles.b2Stat}>
                <span className={styles.b2Label}>Đợt 1 đã đặt</span>
                <span className={styles.b2Value}>
                  {demandError ? "—" : demandTotals ? demandTotals.batch1 : batch1Portions}{" "}
                  <small>suất</small>
                </span>
              </Box>
              <Box className={`${styles.b2Stat} ${styles.b2StatMain}`}>
                <span className={styles.b2Label}>Cần giao thêm Đợt 2</span>
                <span className={styles.b2Value}>
                  {demandError
                    ? "—"
                    : demandTotals
                      ? demandTotals.batchText
                      : parsedAttendance > 0
                        ? remainingPortions
                        : 0}{" "}
                  <small>suất</small>
                </span>
              </Box>
            </Box>

            {(demandTotals?.byMeal ||
              (demandTotals && !demandSchoolWide) ||
              surplusByGrade.some((g) => g.surplus > 0)) && (
              <Box className={styles.b2Notes}>
                {demandTotals?.byMeal && <span>Theo bữa: {demandTotals.byMeal}</span>}
                {demandTotals && !demandSchoolWide && (
                  <span>Theo khối: {demandTotals.byGrade}</span>
                )}
                {surplusByGrade
                  .filter((g) => g.surplus > 0)
                  .map((g) => (
                    <span key={g.gradeId} className={styles.b2NoteOk}>
                      Khối {g.gradeName} đã đủ từ Đợt 1 (thừa {g.surplus} suất)
                    </span>
                  ))}
              </Box>
            )}
            {shortages.length > 0 && (
              <Alert severity="info" sx={{ mt: 1.5 }}>
                Nguyên liệu thiếu so với sĩ số thực tế:{" "}
                {shortages.map((sh) => `${sh.name} (${sh.missing} ${sh.unit})`).join(", ")}
              </Alert>
            )}
            {batch2NotNeeded && (
              <Alert severity="success" sx={{ mt: 1.5 }}>
                Đợt 2 không cần đặt: lượng Đợt 1 đã đủ cho sĩ số thực tế của cả trường.
              </Alert>
            )}

            {/* Cân đối theo từng khối khi có nhiều thực đơn */}
            {isMultiMenu && (
              <Box className={styles.b2Grades}>
                <Button
                  size="small"
                  onClick={() => setShowGradeBalance((prev) => !prev)}
                  endIcon={showGradeBalance ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                  className={lt.textBtn}
                >
                  Cân đối theo {menusPortionsMeta.length} khối
                </Button>
                <Collapse in={showGradeBalance} timeout="auto">
                  <Box className={lt.tableWrap} sx={{ mt: 1 }}>
                    <Table size="small" className={lt.dataTable}>
                      <TableHead>
                        <TableRow>
                          <TableCell>Khối / thực đơn</TableCell>
                          <TableCell align="right">Sĩ số</TableCell>
                          <TableCell align="right">Đợt 1</TableCell>
                          <TableCell align="right">Đợt 2 giao thêm</TableCell>
                        </TableRow>
                      </TableHead>
                      <TableBody>
                        {menusPortionsMeta.map((m) => {
                          const info = remainingByMenu[m.id] || { actual: 0, remaining: 0 };
                          return (
                            <TableRow key={m.id}>
                              <TableCell className={lt.strong}>{m.targetScope || m.name}</TableCell>
                              <TableCell align="right" className={lt.num}>
                                {info.actual} <span className={lt.muted}>/ {info.maxPortions || m.maxPortions}</span>
                              </TableCell>
                              <TableCell align="right" className={lt.num}>{m.batch1Portions}</TableCell>
                              <TableCell align="right" className={`${lt.num} ${lt.strong}`}>
                                +{info.remaining} suất
                              </TableCell>
                            </TableRow>
                          );
                        })}
                      </TableBody>
                    </Table>
                  </Box>
                </Collapse>
              </Box>
            )}
          </Section>

          {/* MÀN NỔI (DIALOG): CHI TIẾT ĐIỂM DANH BÁO CƠM TỪNG LỚP */}
          <Dialog
            open={openClassDialog}
            onClose={() => setOpenClassDialog(false)}
            maxWidth="md"
            fullWidth
          >
            <DialogTitle
              sx={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                pb: 1,
              }}
            >
              <Box sx={{ display: "flex", alignItems: "center", gap: 1.5 }}>
                <Users size={22} color="#15803d" />
                <Box>
                  <Typography
                    variant="h6"
                    sx={{ fontWeight: 600, fontSize: "1.1rem" }}
                  >
                    Chi Tiết Điểm Danh Báo Cơm Các Lớp
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    Ngày: {formatDateVN(orderDate)} • Bữa trưa (LUNCH)
                  </Typography>
                </Box>
              </Box>
              <IconButton
                size="small"
                onClick={() => setOpenClassDialog(false)}
              >
                <X size={18} />
              </IconButton>
            </DialogTitle>

            <DialogContent dividers sx={{ p: 2.5 }}>
              <Box
                sx={{
                  display: "flex",
                  gap: 1.5,
                  mb: 2.5,
                  flexWrap: "wrap",
                  alignItems: "center",
                }}
              >
                <Chip
                  label={`Tổng sĩ số chốt: ${attendanceSummary?.totalPortions || 0} học sinh`}
                  color="success"
                  size="small"
                  sx={{ fontWeight: 600 }}
                />
                <Chip
                  label={`Đã chốt: ${attendanceSummary?.finalizedClasses || 0} lớp`}
                  color="primary"
                  variant="outlined"
                  size="small"
                />
                {Number(attendanceSummary?.pendingClasses) > 0 && (
                  <Chip
                    label={`Chưa chốt: ${attendanceSummary.pendingClasses} lớp`}
                    color="warning"
                    variant="outlined"
                    size="small"
                  />
                )}
              </Box>

              <TableContainer
                component={Paper}
                variant="outlined"
                sx={{ borderRadius: 2 }}
              >
                <Table size="small">
                  <TableHead sx={{ backgroundColor: "#f8fafc" }}>
                    <TableRow>
                      <TableCell sx={{ fontWeight: 600, width: "12%" }}>
                        Lớp
                      </TableCell>
                      <TableCell sx={{ fontWeight: 600, width: "24%" }}>
                        GVCN
                      </TableCell>
                      <TableCell
                        align="center"
                        sx={{ fontWeight: 600, width: "16%" }}
                      >
                        Sĩ số đăng ký
                      </TableCell>
                      <TableCell
                        align="center"
                        sx={{ fontWeight: 600, width: "16%" }}
                      >
                        Sĩ số báo thực tế
                      </TableCell>
                      <TableCell
                        align="center"
                        sx={{ fontWeight: 600, width: "14%" }}
                      >
                        Trạng thái
                      </TableCell>
                      <TableCell sx={{ fontWeight: 600, width: "18%" }}>
                        Ghi chú / Dị ứng
                      </TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {(attendanceSummary?.classes || []).length > 0 ? (
                      attendanceSummary.classes.map((cls, idx) => (
                        <TableRow key={cls.classId || idx} hover>
                          <TableCell sx={{ fontWeight: 600 }}>
                            {cls.className}
                          </TableCell>
                          <TableCell>
                            {cls.teacherName || "Chưa phân công"}
                          </TableCell>
                          <TableCell align="center">
                            {cls.registeredPortions || 0} hs
                          </TableCell>
                          <TableCell
                            align="center"
                            sx={{
                              fontWeight: 700,
                              color:
                                cls.status === "FINALIZED"
                                  ? "#15803d"
                                  : "inherit",
                            }}
                          >
                            {cls.status === "FINALIZED"
                              ? `${cls.actualPortions} suất`
                              : "—"}
                          </TableCell>
                          <TableCell align="center">
                            {cls.status === "FINALIZED" ? (
                              <Chip
                                label="Đã chốt"
                                size="small"
                                color="success"
                                sx={{
                                  height: 22,
                                  fontSize: 11,
                                  fontWeight: 500,
                                }}
                              />
                            ) : cls.status === "DRAFT" ? (
                              <Chip
                                label="Bản nháp"
                                size="small"
                                color="warning"
                                sx={{ height: 22, fontSize: 11 }}
                              />
                            ) : (
                              <Chip
                                label="Chưa báo"
                                size="small"
                                variant="outlined"
                                sx={{
                                  height: 22,
                                  fontSize: 11,
                                  color: "text.secondary",
                                }}
                              />
                            )}
                          </TableCell>
                          <TableCell
                            sx={{
                              fontSize: 12,
                              color: cls.allergyNotes
                                ? "#b91c1c"
                                : "text.secondary",
                            }}
                          >
                            {cls.allergyNotes || "—"}
                          </TableCell>
                        </TableRow>
                      ))
                    ) : (
                      <TableRow>
                        <TableCell
                          colSpan={6}
                          align="center"
                          sx={{ py: 3, color: "text.secondary" }}
                        >
                          Chưa có thông tin điểm danh các lớp cho ngày này.
                        </TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
              </TableContainer>
            </DialogContent>

            <DialogActions sx={{ px: 2.5, py: 1.5 }}>
              <Button
                onClick={() => setOpenClassDialog(false)}
                variant="contained"
                color="inherit"
              >
                Đóng
              </Button>
            </DialogActions>
          </Dialog>

          {/* 3. Nguyên liệu tươi sống Đợt 2 (bê từ Đợt 1, không có đồ lưu kho) */}
          <Section
            title={isTableLoading ? "Nguyên liệu Đợt 2" : `Nguyên liệu Đợt 2 (${itemsState.length})`}
          >
            <Box className={lt.tableWrap}>
              <Table size="small" className={`${lt.dataTable} ${styles.b2Table}`}>
                <colgroup>
                  <col style={{ width: "26%" }} />
                  <col style={{ width: "15%" }} />
                  <col style={{ width: "12%" }} />
                  <col style={{ width: "13%" }} />
                  <col style={{ width: "14%" }} />
                  <col style={{ width: "20%" }} />
                </colgroup>
                <TableHead>
                  <TableRow>
                    <TableCell>Nguyên liệu</TableCell>
                    <TableCell align="right">
                      Theo suất ({demandError ? "—" : demandTotals ? demandTotals.batchText : remainingPortions})
                    </TableCell>
                    <TableCell align="right">Lẻ từ Đợt 1</TableCell>
                    <TableCell align="right">Bù lưu mẫu</TableCell>
                    <TableCell align="right">Tổng Đợt 2</TableCell>
                    <TableCell>Nhà cung cấp</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {isTableLoading ? (
                    <TableRow>
                      <TableCell colSpan={6} align="center" sx={{ py: 5 }}>
                        <Box className={styles.b2Empty}>
                          <FoodPrintLoading size="large" />
                          Đang tải nguyên liệu Đợt 2...
                        </Box>
                      </TableCell>
                    </TableRow>
                  ) : itemsState.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={6} align="center" sx={{ py: 5 }}>
                        <Box className={styles.b2Empty}>
                          Không có nguyên liệu nào cần giao thêm cho Đợt 2.
                        </Box>
                      </TableCell>
                    </TableRow>
                  ) : (
                    itemsState.map((ing) => {
                      const isDiscrete = isDiscreteUnit(ing.unit);
                      const isMulti = Boolean(ing.breakdown && ing.breakdown.length > 1);
                      const isExpanded = Boolean(expandedRows[ing.id]);
                      return (
                        <React.Fragment key={ing.id}>
                          <TableRow hover>
                            <TableCell>
                              <span className={lt.strong}>{ing.name}</span>
                              {isMulti && (
                                <button
                                  type="button"
                                  className={styles.b2Expand}
                                  onClick={() => toggleExpandRow(ing.id)}
                                >
                                  {ing.fromServerDemand
                                    ? `${ing.breakdown?.length || 0} món × khối`
                                    : `${ing.breakdown?.length || 2} thực đơn`}
                                  {isExpanded ? " ▲" : " ▼"}
                                </button>
                              )}
                            </TableCell>
                            <TableCell align="right" className={lt.num}>
                              {ing.standardQty} <span className={lt.muted}>{ing.unit}</span>
                            </TableCell>
                            <TableCell align="right" className={`${lt.num} ${ing.carryQty > 0 ? styles.b2Plus : lt.muted}`}>
                              {ing.carryQty > 0 ? `+${ing.carryQty}` : "—"}
                            </TableCell>
                            <TableCell align="right" className={`${lt.num} ${ing.compensationQty > 0 ? styles.b2Plus : lt.muted}`}>
                              {ing.compensationQty > 0 ? `+${ing.compensationQty}` : "—"}
                            </TableCell>
                            <TableCell align="right" className={lt.num}>
                              <span className={styles.b2Total}>{ing.batchQty}</span>{" "}
                              <span className={lt.muted}>{ing.unit}</span>
                              {ing.isCountUnit &&
                                ing.rawOrderQuantity != null &&
                                ing.rawOrderQuantity !== ing.batchQty && (
                                  <span className={styles.b2Sub}>làm tròn từ {ing.rawOrderQuantity}</span>
                                )}
                            </TableCell>
                            <TableCell>{ing.supplierName}</TableCell>
                          </TableRow>

                          {/* Phân rã theo thực đơn / khối */}
                          {isExpanded && isMulti && (
                            <TableRow>
                              <TableCell colSpan={6} className={styles.b2BreakdownCell}>
                                <Box className={styles.b2Breakdown}>
                                  {ing.breakdown.map((b, bIdx) => (
                                    <span key={bIdx}>
                                      <strong>{b.targetScope || b.menuName}</strong>: {b.portions} suất ×{" "}
                                      {formatPortionRate(b.qtyPerPortion, b.unit || ing.unit)}/suất ={" "}
                                      <strong>
                                        {b.calculatedQty} {isDiscrete ? b.unit || ing.unit : "kg"}
                                      </strong>
                                    </span>
                                  ))}
                                </Box>
                              </TableCell>
                            </TableRow>
                          )}
                        </React.Fragment>
                      );
                    })
                  )}
                </TableBody>
              </Table>
            </Box>
          </Section>

          {/* 4. Ghi chú gửi NCC */}
          <Section title="Ghi chú gửi nhà cung cấp">
            <TextField
              value={note}
              onChange={(e) => setNote(e.target.value)}
              multiline
              minRows={2}
              fullWidth
              size="small"
              placeholder="Ví dụ: giao đúng giờ hẹn, kiểm tra niêm phong xe lạnh..."
            />
          </Section>

          <Box className={styles.footerWrap}>
            <Box className={styles.b2Summary}>
              {isTableLoading ? (
                "Đang tải..."
              ) : (
                <>
                  <strong>{itemsState.length}</strong> mặt hàng · Đợt 2{" "}
                  <strong>
                    {demandError ? "—" : demandTotals ? demandTotals.batchText : remainingPortions}
                  </strong>{" "}
                  suất
                </>
              )}
            </Box>

            <Box className={styles.footerActions}>
              <Button onClick={onBack} variant="outlined" color="inherit">
                Hủy bỏ
              </Button>

              {/* NÚT CHỐT ĐƠN ĐỢT 2: CHỈ BẤM ĐƯỢC KHI ĐÃ CÓ SĨ SỐ GVCN & NGÀY HỢP LỆ */}
              <Tooltip
                title={
                  dateError
                    ? dateError
                    : !isOrderAllowed
                      ? `Nút bị khóa: Chưa đủ thực đơn toàn trường (Còn thiếu: ${menuCompleteness.missingGrades.join(", ")})`
                      : !attendanceReady
                        ? `Nút bị khóa: còn ${unfinalizedClasses.length || "các"} lớp chưa chốt điểm danh${unfinalizedClasses.length ? ` (${unfinalizedClasses.map((cls) => cls.className).join(", ")})` : ""}`
                        : parsedAttendance <= 0
                          ? "Nút bị khóa: Vui lòng nhập sĩ số GVCN báo để chốt đơn Đợt 2"
                          : itemsState.length === 0
                            ? "Không có nguyên liệu nào để tạo đơn"
                            : ""
                }
              >
                <span
                  style={{
                    cursor:
                      Boolean(dateError) ||
                      submitting ||
                      parsedAttendance <= 0 ||
                      !attendanceReady ||
                      !hasMenusInWeek ||
                      !isOrderAllowed ||
                      itemsState.length === 0 ||
                      isTableLoading
                        ? "not-allowed"
                        : "default",
                    display: "inline-block",
                  }}
                >
                  <Button
                    onClick={handleSubmitBatch2}
                    variant="contained"
                    color="warning"
                    startIcon={
                      submitting ? (
                        <CircularProgress size={16} color="inherit" />
                      ) : (
                        <Send size={18} />
                      )
                    }
                    disabled={
                      batch2NotNeeded ||
                      submitting ||
                      Boolean(dateError) ||
                      parsedAttendance <= 0 ||
                      !attendanceReady ||
                      !hasMenusInWeek ||
                      !isOrderAllowed ||
                      itemsState.length === 0 ||
                      isTableLoading
                    }
                    className={styles.submitBtnBatch2}
                  >
                    {submitting ? "Đang gửi..." : "Tạo đơn Đợt 2"}
                  </Button>
                </span>
              </Tooltip>
            </Box>
          </Box>
        </>
      )}
    </Box>
  );
}

CreateDeliveryView.propTypes = {
  menus: PropTypes.array,
  deliveries: PropTypes.array,
  initialDate: PropTypes.string,
  onBack: PropTypes.func.isRequired,
  onOpenWeekly: PropTypes.func.isRequired,
  batch1Mode: PropTypes.oneOf(["WEEKLY_AUTO", "DAILY_MANUAL"]),
  onSubmitBatch1: PropTypes.func,
  onSubmitBatch2: PropTypes.func.isRequired,
};
