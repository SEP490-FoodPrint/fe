import React, { useEffect, useState } from "react";
import { History } from "lucide-react";
import InlineError from "src/components/InlineError";
import { loadDishVersions } from "src/services/DishService";
import { versionRows } from "./dishVersionRules";
import styles from "./DishVersionHistory.module.scss";

/** Hiển thị danh sách các phiên bản chỉnh sửa của món ăn (chỉ liệt kê, không mở chi tiết bản cũ). */
export default function DishVersionHistory({ dishId }) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [rows, setRows] = useState([]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    setRows([]);

    loadDishVersions(dishId)
      .then((items) => {
        if (!active) return;
        setRows(versionRows(items));
      })
      .catch((err) => {
        if (!active) return;
        setError(err?.message || "Không tải được lịch sử chỉnh sửa món ăn.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [dishId]);

  return (
    <div className={styles.sectionBox}>
      <div className={styles.sectionHeader}>
        <div className={styles.sectionTitleLeft}>
          <History size={15} className={styles.sectionIcon} />
          <span>Lịch sử chỉnh sửa</span>
        </div>
        {!loading && !error && (
          <span className={styles.countBadge}>{rows.length} phiên bản</span>
        )}
      </div>

      {loading ? (
        <div className={styles.stateBody}>Đang tải lịch sử chỉnh sửa...</div>
      ) : error ? (
        <div className={styles.stateBody}>
          <InlineError messages={error} />
        </div>
      ) : rows.length === 0 ? (
        <div className={styles.stateBody}>Chưa có lịch sử chỉnh sửa.</div>
      ) : (
        <ul className={styles.versionList}>
          {rows.map((row, index) => (
            <li key={row.id || index} className={styles.versionItem}>
              <div className={styles.versionInfo}>
                <span className={styles.versionName}>{row.name}</span>
                <span className={styles.versionDate}>{row.createdLabel}</span>
              </div>
              {row.isCurrent && (
                <span className={styles.currentBadge}>Hiện tại</span>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
