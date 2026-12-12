import { useState } from "react";
import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  MenuItem,
  TextField,
} from "@mui/material";
import service from "src/services/MeasurementUnitService";
import styles from "./UnitForm.module.scss";
const groups = {
  MASS: "Khối lượng",
  VOLUME: "Thể tích",
  COUNT: "Đếm",
  OTHER: "Khác",
};
export default function UnitForm({ unit, onClose, onSaved }) {
  const [form, setForm] = useState({
      name: unit.name ?? "",
      symbol: unit.symbol ?? "",
      group: unit.group ?? "COUNT",
      status: unit.status ?? "ACTIVE",
      aliases: "",
    }),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const edit = Boolean(unit.id);
  const change = (key) => (e) =>
    setForm((f) => ({ ...f, [key]: e.target.value }));
  async function save(e) {
    e.preventDefault();
    const name = form.name.trim();
    if (!name) {
      setError("Vui lòng nhập tên đơn vị");
      return;
    }
    setBusy(true);
    setError("");
    try {
      if (edit)
        await service.update(unit.id, {
          name,
          status: form.status,
        });
      else {
        const symbol = form.symbol.trim();
        const payload = {
          name,
          group: form.group,
          aliases: form.aliases
            .split(",")
            .map((v) => v.trim())
            .filter(Boolean),
        };
        if (symbol) payload.symbol = symbol;
        await service.create(payload);
      }
      onSaved();
    } catch (e) {
      setError(e?.response?.data?.message || e.message || "Không lưu được đơn vị");
    } finally {
      setBusy(false);
    }
  }
  return (
    <Dialog open onClose={busy ? undefined : onClose} fullWidth maxWidth="sm">
      <form onSubmit={save} noValidate>
        <DialogTitle>
          {edit ? "Chỉnh sửa đơn vị" : "Thêm đơn vị tính"}
        </DialogTitle>
        <DialogContent className={styles.fields}>
          {error && <Alert severity="error">{error}</Alert>}
          <TextField
            autoFocus
            required
            label="Tên hiển thị"
            value={form.name}
            onChange={change("name")}
            disabled={busy}
          />
          <TextField
            label="Ký hiệu"
            value={form.symbol}
            onChange={change("symbol")}
            helperText={!edit ? "Có thể để trống (tự lấy theo tên)." : undefined}
            disabled={edit || busy}
          />
          <TextField
            select
            label="Nhóm"
            value={form.group}
            onChange={change("group")}
            disabled={edit || busy}
          >
            {Object.entries(groups).map(([key, label]) => (
              <MenuItem key={key} value={key}>
                {label}
              </MenuItem>
            ))}
          </TextField>
          {!edit && (
            <TextField
              label="Tên gọi khác (alias)"
              value={form.aliases}
              onChange={change("aliases")}
              helperText="Phân cách bằng dấu phẩy. Không đổi sau khi tạo."
              disabled={busy}
            />
          )}
          {edit && (
            <TextField
              select
              label="Trạng thái"
              value={form.status}
              onChange={change("status")}
              disabled={busy}
            >
              <MenuItem value="ACTIVE">Đang dùng</MenuItem>
              <MenuItem value="INACTIVE">Ngừng dùng</MenuItem>
            </TextField>
          )}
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
