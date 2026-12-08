import QuantityError from "src/components/QuantityError";
import { quantityError } from "src/utils/measurementUnits";
import React, { useState, useMemo, useEffect } from "react";
import PropTypes from "prop-types";
import {
  Box,
  Typography,
  Button,
  TextField,
  Table,
  TableHead,
  TableRow,
  TableCell,
  TableBody,
  Checkbox,
  CircularProgress,
  IconButton,
  InputAdornment,
  Tooltip,
} from "@mui/material"
import { ArrowLeft, Send, Warehouse } from "lucide-react"
import {
  FilterPills,
  PageTitleBar,
  Section,
  ToolbarRow,
  listToolbarStyles,
} from "src/components/ListToolbar"
import notice from "src/components/Notice"
import { matchesDryStockKind } from "src/lib/ingredientHandling"
import WarehousePagination from "./WarehousePagination"
import styles from "./CreateDryOrderView.module.scss"

const KIND_LABELS = { DRY_GOODS: "Đồ khô", SEASONING: "Gia vị" }
const PAGE_SIZE = 10

// Helper format ngày theo chuẩn Việt Nam DD/MM/YYYY
const formatDateVN = (dateInput) => {
  if (!dateInput) return ""
  const str = String(dateInput).trim()
  const match = str.match(/^(\d{4})-(\d{2})-(\d{2})/)
  if (match) return `${match[3]}/${match[2]}/${match[1]}`
  return str
}

// Lấy ngày hiện tại theo giờ Việt Nam định dạng YYYY-MM-DD
const getTodayStr = () =>
  new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Ho_Chi_Minh",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date())

// Kiểm tra tính hợp lệ của ngày giao hàng kho khô:
// 1. Không để trống
// 2. Không ở trong quá khứ (< hôm nay)
// Lưu ý: Đồ khô cho phép giao cả Thứ Bảy và Chủ Nhật (chỉ cần Ban QLNL trực tiếp kiểm tra và nghiệm thu)
const validateDeliveryDate = (dateStr) => {
  if (!dateStr || !String(dateStr).trim()) {
    return "Vui lòng chọn ngày giao dự kiến."
  }
  const todayStr = getTodayStr()
  const selected = String(dateStr).slice(0, 10)
  if (selected < todayStr) {
    return "Không thể chọn ngày trong quá khứ. Vui lòng chọn từ hôm nay trở đi."
  }
  return null
}

// Mặc định chọn ngày mai (+1 ngày, cho phép cả Thứ Bảy và Chủ Nhật)
const getTomorrowStr = () => {
  const d = new Date(`${getTodayStr()}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + 1)
  return d.toISOString().slice(0, 10)
}

export default function CreateDryOrderView({
  inventoryItems = [],
  suppliers = [],
  initialSelectedItem = null,
  initialQuantities = null,
  onBack,
  onSubmit,
}) {
  // Mặc định chọn ngày mai (cho phép cả Thứ 7, Chủ Nhật)
  const [deliveryDate, setDeliveryDate] = useState(() => getTomorrowStr())
  // Cố định giờ giao tiêu chuẩn đầu giờ làm việc, không yêu cầu người dùng chọn giờ
  const deliveryTime = "08:00"
  const [note, setNote] = useState("Giao tại kho khô, kiểm tra kỹ tem niêm phong và bao bì đóng gói.")
  const [orderQtys, setOrderQtys] = useState({})
  // Mặt hàng chọn sẵn lúc mở màn: đứng đầu bảng. Tick thêm không đổi thứ tự (tránh dòng nhảy trang).
  const [pinnedIds, setPinnedIds] = useState(() => new Set())
  const [page, setPage] = useState(1)
  const [itemSuppliers, setItemSuppliers] = useState({})
  const [submitting, setSubmitting] = useState(false)
  // Lọc danh sách theo loại Gia vị / Đồ khô; chỉ ẩn dòng, không bỏ chọn
  const [kindFilter, setKindFilter] = useState("all")

  // Kiểm tra lỗi ngày giao
  const dateError = useMemo(() => validateDeliveryDate(deliveryDate), [deliveryDate])

  // 1. Tổng hợp danh sách tất cả NCC liên kết trong hệ thống
  const allSuppliers = useMemo(() => {
    const list = [...suppliers];
    const existingIds = new Set(list.map((s) => s.id));
    const existingNames = new Set(
      list.map((s) => s.name?.toLowerCase().trim()),
    );

    inventoryItems.forEach((it) => {
      if (it.supplierId && !existingIds.has(it.supplierId)) {
        existingIds.add(it.supplierId);
        list.push({
          id: it.supplierId,
          name: it.supplierName || "Nhà cung cấp đối tác",
          phone: it.supplierPhone || "",
        });
      } else if (
        it.supplierName &&
        !existingNames.has(it.supplierName.toLowerCase().trim())
      ) {
        existingNames.add(it.supplierName.toLowerCase().trim());
        const genId =
          it.supplierId ||
          `sup-${it.supplierName.replace(/\s+/g, "-").toLowerCase()}`;
        list.push({
          id: genId,
          name: it.supplierName,
          phone: it.supplierPhone || "",
        });
      }
    });
    return list;
  }, [suppliers, inventoryItems]);

  // 2. Kiểm tra xem một NCC có cung cấp mặt hàng này không
  const isSupplierAvailableForItem = (supplier, item) => {
    if (!supplier || !item) return false;

    // 2.1 Kiểm tra qua mảng availableSupplierIds do adapter trích xuất từ database
    if (
      Array.isArray(item.availableSupplierIds) &&
      item.availableSupplierIds.length > 0
    ) {
      if (item.availableSupplierIds.includes(supplier.id)) return true;
    }

    // 2.2 Trực tiếp khớp ID nhà cung cấp chính của mặt hàng
    if (item.supplierId && item.supplierId === supplier.id) return true;

    // 2.3 Khớp tên NCC của mặt hàng với tên của supplier
    if (item.supplierName && supplier.name) {
      const a = item.supplierName.trim().toLowerCase();
      const b = supplier.name.trim().toLowerCase();
      if (a === b || a.includes(b) || b.includes(a)) return true;
    }

    // 2.4 Kiểm tra trong toàn bộ inventoryItems xem có mặt hàng cùng tên nào do NCC này cấp không
    const normName = (item.name || "").trim().toLowerCase();
    const matchSameName = inventoryItems.some((it) => {
      const itNorm = (it.name || "").trim().toLowerCase();
      const isSameName =
        itNorm === normName ||
        (itNorm &&
          normName &&
          (itNorm.includes(normName) || normName.includes(itNorm)));
      if (!isSameName) return false;
      if (it.supplierId === supplier.id) return true;
      if (
        Array.isArray(it.availableSupplierIds) &&
        it.availableSupplierIds.includes(supplier.id)
      )
        return true;
      if (it.supplierName && supplier.name) {
        const sA = it.supplierName.trim().toLowerCase();
        const sB = supplier.name.trim().toLowerCase();
        if (sA === sB || sA.includes(sB) || sB.includes(sA)) return true;
      }
      return false;
    });
    if (matchSameName) return true;

    // 2.5 Kiểm tra trong các lô hàng (lots) đã từng nhập của món đó
    if (Array.isArray(item.lots) && item.lots.length > 0) {
      const matchLot = item.lots.some((l) => {
        if (l.supplierId === supplier.id) return true;
        if (l.supplierName && supplier.name) {
          const lA = l.supplierName.trim().toLowerCase();
          const lB = supplier.name.trim().toLowerCase();
          return lA === lB || lA.includes(lB) || lB.includes(lA);
        }
        return false;
      });
      if (matchLot) return true;
    }

    return false;
  };

  // 3. Khởi tạo NCC mặc định cho từng mặt hàng (chọn NCC đang có hàng)
  useEffect(() => {
    const defaultSupMap = {};
    inventoryItems.forEach((it) => {
      // Tìm NCC khả dụng đầu tiên có mặt hàng này
      const matched = allSuppliers.find((s) =>
        isSupplierAvailableForItem(s, it),
      );
      defaultSupMap[it.id] =
        matched?.id || it.supplierId || allSuppliers[0]?.id || "";
    });
    setItemSuppliers(defaultSupMap);
  }, [inventoryItems, allSuppliers]);

  // 4. Khởi tạo số lượng mặt hàng (ưu tiên món được chỉ định hoặc các món dưới mức an toàn)
  useEffect(() => {
    // Lập từ cảnh báo đồ lưu kho: chọn sẵn đúng các mặt hàng thiếu với số cần nhập thêm
    if (initialQuantities && Object.keys(initialQuantities).length) {
      const initial = {}
      inventoryItems.forEach(it => {
        const quantity = Number(initialQuantities[it.id])
        if (quantity > 0) initial[it.id] = Math.max(1, quantity)
      })
      setOrderQtys(initial)
      setPinnedIds(new Set(Object.keys(initial)))
      return
    }
    if (initialSelectedItem) {
      setOrderQtys({
        [initialSelectedItem.id]: Math.max(
          0.001,
          Number(initialSelectedItem.safetyStock) || 1,
        ),
      });
      setPinnedIds(new Set([initialSelectedItem.id]));
    } else {
      // Mở form thường: không chọn sẵn (trước đây tick mọi mặt hàng dưới mức an toàn, dễ đặt nhầm cả kho).
      // Mặt hàng dưới mức an toàn vẫn được ghim lên đầu để người dùng tự chọn.
      setOrderQtys({});
      setPinnedIds(
        new Set(
          inventoryItems
            .filter((it) => Number(it.currentStock) < Number(it.safetyStock))
            .map((it) => it.id),
        ),
      );
    }
  }, [initialSelectedItem, initialQuantities, inventoryItems]);

  const handleToggleItem = (item) => {
    setOrderQtys((prev) => {
      const next = { ...prev };
      if (Object.hasOwn(next, item.id)) {
        delete next[item.id];
      } else {
        next[item.id] = Math.max(0.001, Number(item.safetyStock) || 1);
      }
      return next;
    });
  };

  const handleQtyChange = (itemId, val) => {
    const num = val;
    setOrderQtys((prev) => ({ ...prev, [itemId]: num }));
  };

  // Đổi NCC cho riêng từng mặt hàng
  const handleItemSupplierChange = (itemId, newSupId) => {
    setItemSuppliers((prev) => ({
      ...prev,
      [itemId]: newSupId,
    }));
  };

  // Mặt hàng chọn sẵn lên đầu bảng, giữ nguyên thứ tự gốc trong từng nhóm
  const sortedItems = useMemo(() => {
    const pinned = [];
    const rest = [];
    inventoryItems
      .filter((item) => matchesDryStockKind(item, kindFilter))
      .forEach((item) => (pinnedIds.has(item.id) ? pinned : rest).push(item));
    return [...pinned, ...rest];
  }, [inventoryItems, pinnedIds, kindFilter]);

  // Phân trang 10 dòng; đổi loại lọc thì về trang 1.
  const totalPages = Math.max(1, Math.ceil(sortedItems.length / PAGE_SIZE));
  useEffect(() => {
    setPage(1);
  }, [kindFilter]);
  useEffect(() => {
    if (page > totalPages) setPage(totalPages);
  }, [page, totalPages]);
  const pageItems = useMemo(
    () => sortedItems.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE),
    [sortedItems, page],
  );

  const selectedCount = useMemo(() => {
    return Object.keys(orderQtys).length;
  }, [orderQtys]);

  const totalEstimatedAmount = useMemo(() => {
    return Object.entries(orderQtys).reduce((sum, [id, qty]) => {
      const it = inventoryItems.find((item) => item.id === id);
      return sum + (it?.unitPrice || 0) * qty;
    }, 0);
  }, [orderQtys, inventoryItems]);

  // Đếm số lượng NCC khác nhau trong các mặt hàng đã chọn
  const selectedSuppliersCount = useMemo(() => {
    const supNames = new Set();
    Object.keys(orderQtys).forEach((id) => {
      if (orderQtys[id] > 0) {
        const it = inventoryItems.find((item) => item.id === id);
        const name = it?.supplierName || "Nhà cung cấp đối tác";
        supNames.add(name);
      }
    });
    return supNames.size;
  }, [orderQtys, inventoryItems]);

  const handleSubmit = async () => {
    if (Object.values(orderQtys).some((value) => quantityError(value))) return;
    // 1. Tổng hợp tất cả các mặt hàng được chọn kèm NCC tương ứng
    const allSelectedItems = [];

    Object.entries(orderQtys).forEach(([id, qty]) => {
      if (qty <= 0) return;
      const it = inventoryItems.find((item) => item.id === id);
      if (!it) return;

      // Ưu tiên NCC gốc của mặt hàng trong kho
      const matchedSup =
        allSuppliers.find((s) => s.id === it.supplierId) ||
        allSuppliers.find((s) => isSupplierAvailableForItem(s, it));
      const supId =
        it.supplierId ||
        matchedSup?.id ||
        `sup-${(it.supplierName || "default").replace(/\s+/g, "-").toLowerCase()}`;
      const supName =
        it.supplierName || matchedSup?.name || "Nhà cung cấp đối tác";
      const supPhone = it.supplierPhone || matchedSup?.phone || "";

      allSelectedItems.push({
        id: it.id,
        ingredientEntryId: it.ingredientEntryId || it.id,
        name: it.name,
        qty,
        unit: it.unit || "kg",
        price: it.unitPrice || 0,
        supplierId: supId,
        supplierName: supName,
        supplierPhone: supPhone,
      });
    });

    // 2. Validate dữ liệu trước khi gửi
    if (dateError) {
      notice({ msg: dateError, type: "error" })
      return
    }

    if (allSelectedItems.length === 0) {
      notice({ msg: "Chọn ít nhất một mặt hàng.", type: "error" })
      return
    }

    // 3. Chuẩn hóa thông tin hiển thị và gom nhà cung cấp
    const uniqueSuppliers = Array.from(
      new Set(allSelectedItems.map((it) => it.supplierName).filter(Boolean)),
    );
    const primarySupplierName =
      uniqueSuppliers.length === 1
        ? uniqueSuppliers[0]
        : uniqueSuppliers.join(", ");
    const totalAmount = allSelectedItems.reduce(
      (sum, it) => sum + it.price * it.qty,
      0,
    );

    // 4. Tạo 1 Phiếu nhập hàng duy nhất của trường, chứa đầy đủ danh sách mặt hàng và NCC
    const orderToCreate = {
      id: `po-dry-${Date.now()}`,
      orderNo: `PO-DRY-${getTodayStr().replace(/-/g, "")}-0${Math.floor(Math.random() * 90 + 10)}`,
      deliveryNo: `PNK-${getTodayStr().replace(/-/g, "")}-0${Math.floor(Math.random() * 90 + 10)}`,
      supplierId: allSelectedItems[0]?.supplierId || "",
      supplierName: primarySupplierName,
      suppliers: uniqueSuppliers,
      supplierPhone: allSelectedItems[0]?.supplierPhone || "",
      orderDate: `${new Date().toLocaleDateString("vi-VN")} ${new Date().toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" })}`,
      deliveryDate,
      deliveryTime,
      deliverySchedule: `Ngày ${formatDateVN(deliveryDate)}`,
      deliveryType: "OFFICE_HOURS",
      deliveryTypeLabel: "Giao trong ngày",
      totalItems: allSelectedItems.length,
      totalAmount,
      status: "CREATED",
      statusLabel: "Chờ NCC xác nhận",
      note,
      items: allSelectedItems,
    };

    try {
      if (
        Object.values(orderQtys).some(
          (value) =>
            value !== "" && Number(value) !== 0 && quantityError(value),
        )
      )
        return;
      setSubmitting(true);
      await onSubmit(orderToCreate);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Box className={styles.container}>
      {/* 1. Tiêu đề + quay lại */}
      <PageTitleBar
        before={
          <Tooltip title="Quay lại danh sách kho">
            <span>
              <IconButton onClick={onBack} disabled={submitting} aria-label="Quay lại danh sách kho">
                <ArrowLeft size={20} />
              </IconButton>
            </span>
          </Tooltip>
        }
        icon={<Warehouse size={20} />}
        title="Tạo Yêu Cầu Nhập Đồ Lưu Kho"
      />

      {/* 2. Một hàng: lọc loại (trái), ngày giao dự kiến (phải) */}
      <ToolbarRow
        divider
        left={
          <FilterPills
            ariaLabel="Loại lưu kho"
            value={kindFilter}
            onChange={setKindFilter}
            items={[
              { id: "all", label: "Tất cả" },
              { id: "DRY_GOODS", label: "Đồ khô" },
              { id: "SEASONING", label: "Gia vị" },
            ]}
          />
        }
        right={
          <Box className={styles.dateField}>
            <span className={styles.dateLabel}>Ngày giao dự kiến</span>
            <TextField
              type="date"
              value={deliveryDate}
              onChange={(e) => setDeliveryDate(e.target.value)}
              size="small"
              error={Boolean(dateError)}
              helperText={dateError}
              className={listToolbarStyles.search}
              sx={{ minWidth: 170 }}
              slotProps={{
                htmlInput: { min: getTodayStr(), "aria-label": "Ngày giao dự kiến" },
              }}
            />
          </Box>
        }
      />

      {/* 3. Bảng nguyên liệu (hiện tất cả, tick để chọn) */}
      <Box className={styles.tableWrap}>
        <Table size="small" className={styles.table}>
          <colgroup>
            <col style={{ width: 52 }} />
            <col style={{ width: "26%" }} />
            <col style={{ width: "17%" }} />
            <col style={{ width: "19%" }} />
            <col style={{ width: "10%" }} />
            <col style={{ width: 150 }} />
            <col style={{ width: "12%" }} />
          </colgroup>
          <TableHead className={styles.tableHead}>
            <TableRow>
              <TableCell padding="checkbox" />
              <TableCell>Nguyên liệu</TableCell>
              <TableCell>Tồn kho / an toàn</TableCell>
              <TableCell>Nhà cung cấp</TableCell>
              <TableCell align="right">Đơn giá</TableCell>
              <TableCell align="right">Số lượng nhập</TableCell>
              <TableCell align="right">Thành tiền</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {inventoryItems.length === 0 || sortedItems.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7} align="center" sx={{ py: 5, color: "#64748b" }}>
                  {inventoryItems.length === 0
                    ? "Không có mặt hàng đồ lưu kho nào trong kho."
                    : "Không có mặt hàng thuộc loại đã chọn."}
                </TableCell>
              </TableRow>
            ) : (
              pageItems.map((item) => {
                const isSelected = Object.hasOwn(orderQtys, item.id);
                const qty = orderQtys[item.id] ?? 0;
                // Cùng mốc với "Quản lý đồ lưu kho": < 30% đỏ, 30% - < 50% vàng, ≥ 50% xanh.
                const safety = Number(item.safetyStock) || 1;
                const current = Number(item.currentStock) || 0;
                const stockPct = Math.round((current / safety) * 100);
                const level = stockPct < 30 ? "critical" : stockPct < 50 ? "warning" : "ok";
                const lineTotal = (item.unitPrice || 0) * qty;
                const matchedSup =
                  allSuppliers.find((s) => isSupplierAvailableForItem(s, item)) ||
                  allSuppliers.find((s) => s.id === item.supplierId);
                const supplierDisplayName =
                  item.supplierName || matchedSup?.name || "Nhà cung cấp đối tác";
                const supplierPhone = item.supplierPhone || matchedSup?.phone;
                const meta = [KIND_LABELS[item.dryStockKind], item.category]
                  .filter(Boolean)
                  .join(" · ");

                return (
                  <TableRow
                    key={item.id}
                    hover
                    className={isSelected ? styles.selectedRow : styles.idleRow}
                  >
                    <TableCell padding="checkbox">
                      <Checkbox
                        size="small"
                        checked={isSelected}
                        onChange={() => handleToggleItem(item)}
                        color="primary"
                        slotProps={{ input: { "aria-label": `Chọn ${item.name}` } }}
                      />
                    </TableCell>

                    <TableCell>
                      <div className={styles.itemName}>{item.name}</div>
                      {meta && <div className={styles.itemMeta}>{meta}</div>}
                    </TableCell>

                    <TableCell>
                      <div className={styles.stockLine}>
                        <span className={`${styles.stockDot} ${styles[level]}`} aria-hidden="true" />
                        <span className={styles.stockText}>
                          {item.currentStock} / {item.safetyStock}{" "}
                          <span className={styles.muted}>{item.unit}</span>
                        </span>
                      </div>
                      <div className={styles.stockBar} aria-label={`Tồn ${stockPct}% mức an toàn`}>
                        <span
                          className={`${styles.stockFill} ${styles[level]}`}
                          style={{ width: `${Math.min(100, Math.max(4, stockPct))}%` }}
                        />
                      </div>
                    </TableCell>

                    <TableCell>
                      <div className={styles.supplierName}>{supplierDisplayName}</div>
                      {supplierPhone && <div className={styles.itemMeta}>{supplierPhone}</div>}
                    </TableCell>

                    <TableCell align="right" className={styles.muted}>
                      {item.unitPrice.toLocaleString("vi-VN")} đ
                    </TableCell>

                    <TableCell align="right">
                      <TextField
                        type="number"
                        size="small"
                        value={qty}
                        error={isSelected && Boolean(quantityError(qty))}
                        helperText={<QuantityError value={qty} validate={isSelected} />}
                        onChange={(e) => handleQtyChange(item.id, e.target.value)}
                        disabled={!isSelected}
                        className={styles.qtyField}
                        slotProps={{
                          input: {
                            endAdornment: (
                              <InputAdornment position="end">
                                <span className={styles.muted}>{item.unit}</span>
                              </InputAdornment>
                            ),
                          },
                          htmlInput: { min: 0.001, step: "any", "aria-label": `Số lượng ${item.name}` },
                        }}
                      />
                    </TableCell>

                    <TableCell align="right" className={isSelected ? styles.lineTotal : styles.muted}>
                      {isSelected ? `${lineTotal.toLocaleString("vi-VN")} đ` : "—"}
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </Box>
      <WarehousePagination
        page={page}
        count={totalPages}
        totalItems={sortedItems.length}
        pageSize={PAGE_SIZE}
        onPageChange={setPage}
      />

      {/* 4. Ghi chú */}
      <Section title="Ghi chú cho thủ kho / bảo vệ">
        <TextField
          value={note}
          onChange={(e) => setNote(e.target.value)}
          multiline
          minRows={2}
          fullWidth
          placeholder="Ví dụ: Xe giao vào cổng phụ, liên hệ thủ kho tiếp nhận..."
          className={styles.noteField}
        />
      </Section>

      {/* 5. Thanh tổng kết + nút (dính đáy màn) */}
      <Box className={styles.footerWrap}>
        <Typography variant="body2" className={styles.summaryText}>
          <strong>{selectedCount}</strong> mặt hàng
          {selectedSuppliersCount > 0 && (
            <>
              {" · "}
              <strong>{selectedSuppliersCount}</strong> nhà cung cấp
            </>
          )}
          {" · "}Tổng ước tính{" "}
          <strong className={styles.totalAmount}>
            {totalEstimatedAmount.toLocaleString("vi-VN")} đ
          </strong>
        </Typography>

        <Box className={styles.footerActions}>
          <Button
            onClick={onBack}
            variant="outlined"
            color="inherit"
            disabled={submitting}
          >
            Hủy bỏ
          </Button>

          <Button
            onClick={handleSubmit}
            variant="contained"
            color="primary"
            startIcon={
              submitting ? (
                <CircularProgress size={18} color="inherit" />
              ) : (
                <Send size={18} />
              )
            }
            disabled={selectedCount === 0 || submitting || Boolean(dateError) || !deliveryDate}
            className={styles.submitBtn}
          >
            {submitting ? "Đang gửi..." : "Tạo yêu cầu"}
          </Button>
        </Box>
      </Box>
    </Box>
  );
}

CreateDryOrderView.propTypes = {
  inventoryItems: PropTypes.array.isRequired,
  suppliers: PropTypes.array,
  initialSelectedItem: PropTypes.object,
  initialQuantities: PropTypes.object,
  onBack: PropTypes.func.isRequired,
  onSubmit: PropTypes.func.isRequired,
};
