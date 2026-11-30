import { useMemo, useState } from "react";
import {
  Alert,
  Button,
  Checkbox,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  FormHelperText,
  IconButton,
  MenuItem,
  Switch,
  TextField,
  useMediaQuery,
} from "@mui/material";
import AddIcon from "@mui/icons-material/Add";
import DeleteOutlineIcon from "@mui/icons-material/DeleteOutlined";
import notice from "src/components/Notice";
import ProcessReminderService from "src/services/ProcessReminderService";
import {
  MAX_REMINDERS,
  TIME_UNITS,
  apiErrorDetails,
  buildReminderPayload,
  createReminderRow,
  emptyFormErrors,
  formatDuration,
  hasFormErrors,
  mapFieldErrors,
  roleLabel,
  roleOptions,
  toMinutes,
  toReminderForm,
  uniqueMessages,
  validateReminderForm,
} from "./processReminderConfig";
import styles from "./ReminderEditDialog.module.scss";

// Gợi ý quy đổi khi số nhập khác cách đọc tự nhiên, ví dụ 90 phút → 1 giờ 30 phút.
function conversionHint(row) {
  const minutes = toMinutes(row.amount, row.unit);
  if (!minutes) return "";
  const unitLabel = TIME_UNITS.find((item) => item.value === row.unit)?.label;
  const text = formatDuration(minutes);
  return text === `${Number(row.amount)} ${unitLabel}` ? "" : `= ${text}`;
}

export default function ReminderEditDialog({ config, onClose, onSaved }) {
  const fullScreen = useMediaQuery("(max-width:600px)");
  const [form, setForm] = useState(() => toReminderForm(config));
  const [submitted, setSubmitted] = useState(false);
  const [serverErrors, setServerErrors] = useState(null);
  const [busy, setBusy] = useState(false);

  const errors = useMemo(() => {
    if (serverErrors) return serverErrors;
    return submitted
      ? validateReminderForm(form)
      : emptyFormErrors(form.reminders.length);
  }, [form, submitted, serverErrors]);

  const options = useMemo(() => roleOptions(config.roleCodes), [config]);
  const defaultLabels = form.defaultRoleCodes.map(roleLabel).join(", ");

  const change = (updater) => {
    setServerErrors(null);
    setForm((current) => updater(current));
  };
  const updateRow = (key, patch) =>
    change((current) => ({
      ...current,
      reminders: current.reminders.map((row) =>
        row.key === key ? { ...row, ...patch } : row,
      ),
    }));
  const removeRow = (key) =>
    change((current) => ({
      ...current,
      reminders: current.reminders.filter((row) => row.key !== key),
    }));
  const addRow = () =>
    change((current) =>
      current.reminders.length >= MAX_REMINDERS
        ? current
        : { ...current, reminders: [...current.reminders, createReminderRow()] },
    );
  const toggleRole = (code, checked) =>
    change((current) => ({
      ...current,
      roleCodes: checked
        ? [...current.roleCodes.filter((item) => item !== code), code]
        : current.roleCodes.filter((item) => item !== code),
    }));

  async function save(event) {
    event.preventDefault();
    setSubmitted(true);
    setServerErrors(null);
    if (hasFormErrors(validateReminderForm(form))) return;
    setBusy(true);
    try {
      const result = await ProcessReminderService.update(
        buildReminderPayload(form),
      );
      onSaved(result, form.label);
    } catch (error) {
      const { message, fields } = apiErrorDetails(
        error,
        "Không lưu được cấu hình nhắc. Vui lòng thử lại.",
      );
      setServerErrors(mapFieldErrors(fields, form.reminders.length));
      notice({
        msg: message,
        desc: uniqueMessages(fields) || undefined,
        isSuccess: false,
      });
      setBusy(false);
    }
  }

  const full = form.reminders.length >= MAX_REMINDERS;

  return (
    <Dialog
      open
      fullWidth
      maxWidth="sm"
      fullScreen={fullScreen}
      onClose={busy ? undefined : onClose}
      aria-labelledby="process-reminder-dialog-title"
    >
      <form onSubmit={save} noValidate className={styles.form}>
        <DialogTitle id="process-reminder-dialog-title" className={styles.title}>
          Sửa lần nhắc
          <span>{form.label}</span>
        </DialogTitle>
        <DialogContent dividers className={styles.content}>
          <section className={styles.section} aria-labelledby="reminder-times">
            <h3 id="reminder-times">Nhắc trước mốc giờ</h3>
            <p className={styles.hint}>
              Tối đa {MAX_REMINDERS} lần, mỗi lần từ 1 phút đến 7 ngày trước
              mốc. Lần nhắc đang tắt sẽ không gửi email.
            </p>
            {form.reminders.length === 0 ? (
              <p className={styles.empty}>
                Chưa có lần nhắc nào. Quy trình này sẽ không gửi email nhắc.
              </p>
            ) : (
              <ol className={styles.rows}>
                {form.reminders.map((row, index) => {
                  const error = errors.reminders[index];
                  return (
                    <li key={row.key} className={styles.row}>
                      <TextField
                        size="small"
                        label={`Lần ${index + 1}`}
                        value={row.amount}
                        disabled={busy}
                        error={Boolean(error)}
                        helperText={error || conversionHint(row) || " "}
                        onChange={(event) =>
                          updateRow(row.key, { amount: event.target.value })
                        }
                        slotProps={{
                          htmlInput: {
                            inputMode: "numeric",
                            maxLength: 6,
                            "aria-label": `Thời gian nhắc lần ${index + 1}`,
                          },
                        }}
                      />
                      <TextField
                        select
                        size="small"
                        label="Đơn vị"
                        value={row.unit}
                        disabled={busy}
                        helperText=" "
                        onChange={(event) =>
                          updateRow(row.key, { unit: event.target.value })
                        }
                      >
                        {TIME_UNITS.map((unit) => (
                          <MenuItem key={unit.value} value={unit.value}>
                            {unit.label} trước
                          </MenuItem>
                        ))}
                      </TextField>
                      <div className={styles.rowActions}>
                        <FormControlLabel
                          className={styles.switch}
                          control={
                            <Switch
                              checked={row.isActive}
                              disabled={busy}
                              onChange={(event) =>
                                updateRow(row.key, {
                                  isActive: event.target.checked,
                                })
                              }
                            />
                          }
                          label={row.isActive ? "Bật" : "Tắt"}
                        />
                        <IconButton
                          className={styles.remove}
                          aria-label={`Xoá lần nhắc ${index + 1}`}
                          disabled={busy}
                          onClick={() => removeRow(row.key)}
                        >
                          <DeleteOutlineIcon />
                        </IconButton>
                      </div>
                    </li>
                  );
                })}
              </ol>
            )}
            {errors.list && <FormHelperText error>{errors.list}</FormHelperText>}
            <div className={styles.addLine}>
              <Button
                variant="outlined"
                startIcon={<AddIcon />}
                disabled={busy || full}
                onClick={addRow}
              >
                Thêm lần nhắc
              </Button>
              <span className={styles.counter}>
                {form.reminders.length}/{MAX_REMINDERS}
              </span>
            </div>
          </section>

          <section className={styles.section} aria-labelledby="reminder-roles">
            <h3 id="reminder-roles">Người nhận email</h3>
            {form.rolesConfigurable ? (
              <>
                <p className={styles.hint}>
                  Chọn vai trò trong trường sẽ nhận email. Không chọn vai trò
                  nào thì gửi cho vai trò mặc định: {defaultLabels || "không có"}.
                </p>
                <div className={styles.roles}>
                  {options.map((code) => (
                    <FormControlLabel
                      key={code}
                      className={styles.role}
                      control={
                        <Checkbox
                          checked={form.roleCodes.includes(code)}
                          disabled={busy}
                          onChange={(event) =>
                            toggleRole(code, event.target.checked)
                          }
                        />
                      }
                      label={roleLabel(code)}
                    />
                  ))}
                </div>
                {errors.roleCodes && (
                  <FormHelperText error>{errors.roleCodes}</FormHelperText>
                )}
              </>
            ) : (
              <Alert severity="info" className={styles.supplier}>
                Email nhắc nhận hàng gửi cho nhà cung cấp của đơn hàng. Người
                nhận cố định, không cần chọn vai trò.
              </Alert>
            )}
          </section>
        </DialogContent>
        <DialogActions className={styles.actions}>
          <Button onClick={onClose} disabled={busy}>
            Hủy
          </Button>
          <Button type="submit" variant="contained" disabled={busy}>
            {busy ? "Đang lưu…" : "Lưu"}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}
