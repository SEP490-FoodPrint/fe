import React, { useMemo } from "react"
import PropTypes from "prop-types"
import {
  Box,
  Table,
  TableHead,
  TableRow,
  TableCell,
  TableBody,
  Tooltip,
  IconButton,
} from "@mui/material"
import {
  ArrowLeft,
  Truck,
} from "lucide-react"
import {
  PageTitleBar,
  Section,
  listToolbarStyles as lt,
} from "src/components/ListToolbar"
import styles from "./TrackingDetailView.module.scss"

// Helper format thông tin Phương tiện vận chuyển
const formatVehicle = (vehicle) => {
  if (
    !vehicle ||
    vehicle.includes("Chưa điều") ||
    vehicle.includes("Chưa phân công") ||
    vehicle.includes("Chờ") ||
    vehicle === "--"
  ) {
    return "Chưa phân công (Chờ NCC điều xe)"
  }
  return vehicle
}

export default function TrackingDetailView({ item, inventoryItems = [], onBack }) {
  if (!item) return null

  // Xác định chuẩn xác tên NCC của từng mặt hàng (kết hợp đối chiếu tồn kho nếu đơn cũ chưa lưu NCC trên từng dòng)
  const getItemSupplierName = (it) => {
    const rawItName = (it.name || it.ingredientName || "").trim().toLowerCase()

    // 1. Nếu có danh mục kho truyền vào, đối chiếu theo tên để lấy NCC chính xác trong cơ sở dữ liệu
    if (Array.isArray(inventoryItems) && inventoryItems.length > 0 && rawItName) {
      const matched = inventoryItems.find(inv => {
        const invName = (inv.name || "").trim().toLowerCase()
        return invName === rawItName || invName.includes(rawItName) || rawItName.includes(invName)
      })
      if (matched?.supplierName) {
        return matched.supplierName
      }
    }

    // 2. Sử dụng supplierName đã lưu trực tiếp trên dòng mặt hàng
    if (it.supplierName && it.supplierName !== "Nhà cung cấp đối tác") {
      return it.supplierName
    }

    return item?.supplierName || "Nhà cung cấp đối tác"
  }

  // Phân nhóm nguyên liệu theo từng Nhà cung cấp để hiển thị chi tiết từng NCC giao gì
  const itemsBySupplier = useMemo(() => {
    const map = {}
    const rawItemList = Array.isArray(item?.items) && item.items.length > 0 ? item.items : Array.isArray(item?.deliveryItems) ? item.deliveryItems : []
    if (rawItemList.length > 0) {
      rawItemList.forEach(it => {
        const supName = getItemSupplierName(it)
        if (!map[supName]) {
          map[supName] = []
        }
        map[supName].push({
          ...it,
          resolvedSupplierName: supName,
        })
      })
    } else if (item?.suppliers && Array.isArray(item.suppliers) && item.suppliers.length > 0) {
      item.suppliers.forEach(s => {
        if (!map[s]) map[s] = []
      })
    } else if (item?.supplierName) {
      map[item.supplierName] = []
    }
    return map
  }, [item, inventoryItems])

  const supplierEntries = Object.entries(itemsBySupplier)
  const supplierCount = supplierEntries.length

  // Ghi chú không lặp lại lịch hẹn giao
  const displayNote = useMemo(() => {
    const raw = String(item?.note || "").trim()
    const cleaned = raw.replace(/^Lịch hẹn giao:[^.\n]*?(\.|\n|$)\s*/i, "").trim()
    return cleaned || "Vận chuyển hàng khô, kiểm tra bao bì nguyên đai nguyên kiện."
  }, [item?.note])

  // Lấy thông tin phương tiện cho từng Nhà cung cấp (Mỗi NCC 1 ô xe)
  const getSupplierTransportInfo = (sName, idx) => {
    const tMap = item?.transportsBySupplier || {}
    const norm = String(sName || "").trim().toLowerCase()
    const supInfo =
      tMap[sName] ||
      tMap[norm] ||
      Object.entries(tMap).find(([k]) => {
        const kNorm = String(k).trim().toLowerCase()
        return kNorm === norm || norm.includes(kNorm) || kNorm.includes(norm)
      })?.[1]

    if (supInfo) {
      const hasSpecificDispatched =
        supInfo.hasDispatched ||
        Boolean(supInfo.vehicle && !supInfo.vehicle.includes("Chưa phân công") && !supInfo.vehicle.includes("Chưa điều")) ||
        supInfo.status === "IN_TRANSIT" ||
        supInfo.status === "ARRIVED" ||
        supInfo.status === "INSPECTING" ||
        supInfo.status === "RECEIVED" ||
        supInfo.status === "APPROVED" ||
        supInfo.status === "COMPLETED"

      return {
        vehicle:
          supInfo.vehicle ||
          (hasSpecificDispatched ? "Xe giao hàng NCC" : "Chưa phân công (Chờ NCC điều xe)"),
        expectedTime: supInfo.expectedTime || item.deliverySchedule || "Chờ NCC cập nhật",
        qrCode:
          supInfo.qrCode ||
          `QR-PENDING-${item.deliveryNo || "DEL"}-0${idx + 1}`,
        note: supInfo.note || "",
        status: supInfo.status || item.status || "CREATED",
      }
    }

    const isPending =
      item.status === "CREATED" ||
      item.status === "PENDING" ||
      item.rawStatus === "CREATED" ||
      item.rawStatus === "PENDING"

    if (isPending) {
      return {
        vehicle: "Chưa phân công (Chờ NCC điều xe)",
        expectedTime: item.deliverySchedule || "Chờ NCC cập nhật",
        qrCode: `QR-PENDING-${item.deliveryNo || "DEL"}-0${idx + 1}`,
        status: "CREATED",
      }
    }

    const isAccepted =
      item.status === "ACCEPTED" ||
      item.status === "CONFIRMED" ||
      item.rawStatus === "ACCEPTED" ||
      item.rawStatus === "CONFIRMED"

    if (isAccepted) {
      return {
        vehicle: "Đang phân công (Chờ điều xe)",
        expectedTime: item.deliverySchedule || "Chờ NCC cập nhật",
        qrCode: `QR-CONFIRMED-${item.deliveryNo || "DEL"}-0${idx + 1}`,
        status: "CONFIRMED",
      }
    }

    return {
      vehicle: item.vehiclePlate || "Chưa phân công (Chờ NCC điều xe)",
      expectedTime: item.deliverySchedule || "Chờ NCC cập nhật",
      qrCode: `QR-LOT-${item.deliveryNo || "DEL"}-0${idx + 1}`,
      status: item.status || "CREATED",
    }
  }

  // Render badge trạng thái riêng của từng Nhà cung cấp
  // Trạng thái NCC: chấm màu + chữ ngắn
  const renderSupplierStatusBadge = (status) => {
    const raw = String(status || "").toUpperCase()
    const map = {
      ACCEPTED: ["NCC đã xác nhận", lt.statusInfo],
      CONFIRMED: ["NCC đã xác nhận", lt.statusInfo],
      IN_TRANSIT: ["Đang giao", lt.statusWarn],
      ARRIVED: ["Đã tới trường", lt.statusWarn],
      COMPLETED: ["Đã hoàn tất", lt.statusOk],
      RECEIVED: ["Đã hoàn tất", lt.statusOk],
      REJECTED: ["Bị từ chối", lt.statusBad],
      CANCELLED: ["Đã hủy", ""],
    }
    const [label, tone] = map[raw] || ["Chờ NCC xác nhận", ""]
    return <span className={`${lt.status} ${tone}`}>{label}</span>
  }

  const isPendingOverall =
    !item.isAssigned ||
    item.status === "CREATED" ||
    item.status === "PENDING" ||
    item.rawStatus === "CREATED" ||
    item.rawStatus === "PENDING"

  return (
    <Box className={styles.container}>
      {/* 1. Tiêu đề */}
      <Box>
        <PageTitleBar
          before={
            <Tooltip title="Quay lại danh sách theo dõi">
              <IconButton onClick={onBack} aria-label="Quay lại danh sách theo dõi">
                <ArrowLeft size={20} />
              </IconButton>
            </Tooltip>
          }
          icon={<Truck size={20} />}
          title={
            item.deliveryNo || item.orderNo
              ? `Chi tiết phiếu nhập đồ lưu kho · ${item.deliveryNo || item.orderNo}`
              : "Chi tiết phiếu nhập đồ lưu kho"
          }
        />
        {item.deliverySchedule && (
          <Box className={lt.metaLine}>
            <span>
              Lịch giao <strong>{item.deliverySchedule}</strong>
            </span>
            <span>
              {supplierCount} nhà cung cấp · {(item.items || item.deliveryItems || []).length} mặt hàng
            </span>
            {item.autoSent && (
              <span>
                <strong>Hệ thống tự gửi</strong> đúng mốc của Ban Giám hiệu (nhập tự động)
              </span>
            )}
          </Box>
        )}
      </Box>

      {/* 2. Tiến trình đơn hàng (Đơn giản hóa, tinh gọn)
      <Paper className={styles.card} elevation={0}>
        <Typography variant="subtitle1" className={styles.cardTitle}>
          Tiến trình đơn hàng
        </Typography>

        <Box className={styles.simpleTimeline}>
          {item.timeline?.map((step, idx) => (
            <Box key={idx} className={styles.timelineStep}>
              <Box
                className={`${styles.stepDot} ${step.done ? styles.stepDotDone : step.current ? styles.stepDotCurrent : ""
                  }`}
              >
                {step.step}
              </Box>
              <Box className={styles.stepInfo}>
                <Typography className={styles.stepName}>{step.title}</Typography>
                <Typography className={styles.stepDate}>{step.time}</Typography>
              </Box>
              {idx < item.timeline.length - 1 && <Box className={styles.stepConnector} />}
            </Box>
          ))}
        </Box>
      </Paper> */}

      {/* 3. Vận chuyển: mỗi NCC một dòng */}
      <Section title="Vận chuyển">
        {isPendingOverall && (
          <Box className={styles.hint}>
            Đơn đang chờ nhà cung cấp tiếp nhận và phân công xe. Biển số xe sẽ cập nhật khi NCC xác nhận đơn.
          </Box>
        )}
        <Box className={lt.tableWrap}>
          <Table size="small" className={`${lt.dataTable} ${styles.transportTable}`}>
            <TableHead>
              <TableRow>
                <TableCell>Nhà cung cấp</TableCell>
                <TableCell>Trạng thái</TableCell>
                <TableCell>Phương tiện</TableCell>
                <TableCell>Dự kiến đến</TableCell>
                <TableCell>Ghi chú</TableCell>
                <TableCell align="right">Mặt hàng</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {supplierEntries.map(([sName, sItems], idx) => {
                const transport = getSupplierTransportInfo(sName, idx)
                const vehicle = formatVehicle(transport.vehicle)
                const unassigned = vehicle === "Chưa phân công (Chờ NCC điều xe)"
                return (
                  <TableRow key={sName}>
                    <TableCell className={lt.strong}>{sName}</TableCell>
                    <TableCell>{renderSupplierStatusBadge(transport.status)}</TableCell>
                    <TableCell className={unassigned ? lt.muted : ""}>
                      {unassigned ? "Chờ NCC điều xe" : vehicle}
                    </TableCell>
                    <TableCell>{transport.expectedTime}</TableCell>
                    <TableCell className={lt.muted}>
                      {unassigned ? "—" : transport.note || displayNote || "—"}
                    </TableCell>
                    <TableCell align="right" className={lt.num}>{sItems.length}</TableCell>
                  </TableRow>
                )
              })}
            </TableBody>
          </Table>
        </Box>
      </Section>

      {/* 4. Mặt hàng */}
      <Section title={`Mặt hàng (${(item.items || item.deliveryItems || []).length})`}>
        <Box className={lt.tableWrap}>
          <Table size="small" className={`${lt.dataTable} ${styles.itemsGrid}`}>
            <colgroup>
              <col style={{ width: "28%" }} />
              <col style={{ width: "24%" }} />
              <col style={{ width: "16%" }} />
              <col style={{ width: "32%" }} />
            </colgroup>
            <TableHead>
              <TableRow>
                <TableCell>Nguyên liệu</TableCell>
                <TableCell>Nhà cung cấp</TableCell>
                <TableCell align="right">Số lượng</TableCell>
                <TableCell>Quy cách / tiêu chuẩn</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {(item.items || item.deliveryItems || []).map((it, idx) => (
                <TableRow key={idx} hover>
                  <TableCell className={lt.strong}>{it.name || it.ingredientName}</TableCell>
                  <TableCell>{getItemSupplierName(it)}</TableCell>
                  <TableCell align="right" className={lt.num}>
                    <strong>{it.qty ?? it.quantity ?? it.requestedQuantity ?? 0}</strong>{" "}
                    <span className={lt.muted}>{it.unit || "kg"}</span>
                  </TableCell>
                  <TableCell className={styles.specCell}>
                    {it.spec || it.note || "Bao bì nguyên đai nguyên kiện, hạn sử dụng rõ ràng"}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Box>
      </Section>

      {item.note && (
        <Section title="Ghi chú">
          <Box className={styles.noteText}>{item.note}</Box>
        </Section>
      )}
    </Box>
  )
}

TrackingDetailView.propTypes = {
  item: PropTypes.object,
  inventoryItems: PropTypes.array,
  onBack: PropTypes.func.isRequired,
}
