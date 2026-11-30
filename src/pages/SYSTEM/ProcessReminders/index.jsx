import { useEffect, useState } from "react";
import { Alert, Button, Skeleton } from "@mui/material";
import notice from "src/components/Notice";
import ProcessReminderService from "src/services/ProcessReminderService";
import ProcessReminderList from "./component/ProcessReminderList";
import ReminderEditDialog from "./component/ReminderEditDialog";
import {
  apiErrorDetails,
  normalizeProcesses,
} from "./component/processReminderConfig";
import "./style.scss";

export default function ProcessReminders() {
  const [processes, setProcesses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [reloadTick, setReloadTick] = useState(0);
  const [editing, setEditing] = useState(null);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError(null);
    ProcessReminderService.list(controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) setProcesses(normalizeProcesses(data));
      })
      .catch((failure) => {
        if (controller.signal.aborted) return;
        setError({
          status: failure?.response?.status,
          message: apiErrorDetails(
            failure,
            "Không tải được cấu hình thời gian thông báo.",
          ).message,
        });
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [reloadTick]);

  const handleSaved = (data, label) => {
    const next = normalizeProcesses(data);
    if (next.length) setProcesses(next);
    else setReloadTick((tick) => tick + 1);
    setEditing(null);
    notice({ msg: `Đã lưu lần nhắc cho "${label}"` });
  };

  return (
    <div className="process-reminders-page">
      <header className="process-reminders-page__header">
        <h1>Cấu hình thời gian thông báo</h1>
        <p>
          Đặt thời điểm gửi email nhắc trước mốc giờ của từng quy trình và chọn
          người nhận. Cấu hình áp dụng chung cho tất cả các trường.
        </p>
      </header>

      <Alert severity="info" className="process-reminders-page__rule">
        Email nhắc chỉ được gửi khi trường đã đặt mốc giờ cho quy trình đó và
        quy trình có ít nhất một lần nhắc đang bật.
      </Alert>

      {error && !loading && (
        <Alert
          severity="error"
          action={
            error.status !== 403 ? (
              <Button
                color="inherit"
                size="small"
                onClick={() => setReloadTick((tick) => tick + 1)}
              >
                Thử lại
              </Button>
            ) : undefined
          }
        >
          {error.status === 403
            ? "Bạn không có quyền cấu hình thời gian thông báo."
            : error.message}
        </Alert>
      )}

      {loading ? (
        <div
          className="process-reminders-page__loading"
          aria-busy="true"
          aria-label="Đang tải cấu hình thời gian thông báo"
        >
          {Array.from({ length: 4 }, (_item, index) => (
            <Skeleton key={index} variant="rounded" height={64} />
          ))}
        </div>
      ) : (
        !error && (
          <ProcessReminderList
            processes={processes}
            disabled={Boolean(editing)}
            onEdit={setEditing}
          />
        )
      )}

      {!loading && !error && !processes.length && (
        <p className="process-reminders-page__empty">
          Chưa có quy trình nào để cấu hình.
        </p>
      )}

      {editing && (
        <ReminderEditDialog
          config={editing}
          onClose={() => setEditing(null)}
          onSaved={handleSaved}
        />
      )}
    </div>
  );
}
