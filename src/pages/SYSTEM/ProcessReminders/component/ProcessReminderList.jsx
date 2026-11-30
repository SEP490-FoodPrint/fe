import {
  Button,
  Chip,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
} from "@mui/material";
import EditOutlinedIcon from "@mui/icons-material/EditOutlined";
import NotificationsActiveOutlinedIcon from "@mui/icons-material/NotificationsActiveOutlined";
import NotificationsOffOutlinedIcon from "@mui/icons-material/NotificationsOffOutlined";
import {
  describeRecipients,
  formatMinutesBefore,
  reminderStatus,
} from "./processReminderConfig";
import styles from "./ProcessReminderList.module.scss";

const STATUS_NOTES = {
  NONE: "Chưa có lần nhắc, không gửi email.",
  ALL_OFF: "Các lần nhắc đều đang tắt, không gửi email.",
};

function ReminderChips({ config }) {
  const note = STATUS_NOTES[reminderStatus(config)];
  return (
    <div className={styles.reminders}>
      {config.reminders.length > 0 && (
        <ul className={styles.chips}>
          {config.reminders.map((reminder) => (
            <li key={reminder.minutesBefore}>
              <Chip
                size="small"
                className={
                  reminder.isActive ? styles.chipActive : styles.chipInactive
                }
                icon={
                  reminder.isActive ? (
                    <NotificationsActiveOutlinedIcon />
                  ) : (
                    <NotificationsOffOutlinedIcon />
                  )
                }
                label={`${formatMinutesBefore(reminder.minutesBefore)}${reminder.isActive ? "" : " · tắt"}`}
              />
            </li>
          ))}
        </ul>
      )}
      {note && <p className={styles.note}>{note}</p>}
    </div>
  );
}

function Recipients({ config }) {
  const recipients = describeRecipients(config);
  return (
    <div className={styles.recipients}>
      <ul>
        {recipients.labels.map((label) => (
          <li key={label}>{label}</li>
        ))}
      </ul>
      {recipients.isDefault && (
        <span className={styles.defaultTag}>Mặc định</span>
      )}
    </div>
  );
}

function EditButton({ config, disabled, onEdit }) {
  return (
    <Button
      variant="outlined"
      size="small"
      startIcon={<EditOutlinedIcon />}
      className={styles.editButton}
      disabled={disabled}
      aria-label={`Sửa lần nhắc của ${config.label}`}
      onClick={() => onEdit(config)}
    >
      Sửa
    </Button>
  );
}

export default function ProcessReminderList({ processes, disabled, onEdit }) {
  return (
    <>
      <div className={styles.tableWrap}>
        <Table className={styles.table}>
          <TableHead>
            <TableRow>
              <TableCell className={styles.processCol}>Quy trình</TableCell>
              <TableCell>Nhắc trước mốc</TableCell>
              <TableCell className={styles.recipientCol}>
                Người nhận email
              </TableCell>
              <TableCell className={styles.actionCol} align="right">
                Thao tác
              </TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {processes.map((config) => (
              <TableRow key={config.process}>
                <TableCell className={styles.processName}>
                  {config.label}
                </TableCell>
                <TableCell>
                  <ReminderChips config={config} />
                </TableCell>
                <TableCell>
                  <Recipients config={config} />
                </TableCell>
                <TableCell align="right">
                  <EditButton
                    config={config}
                    disabled={disabled}
                    onEdit={onEdit}
                  />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      <ul className={styles.cards}>
        {processes.map((config) => (
          <li key={config.process} className={styles.card}>
            <div className={styles.cardHeader}>
              <h2>{config.label}</h2>
              <EditButton config={config} disabled={disabled} onEdit={onEdit} />
            </div>
            <div className={styles.cardSection}>
              <span className={styles.cardLabel}>Nhắc trước mốc</span>
              <ReminderChips config={config} />
            </div>
            <div className={styles.cardSection}>
              <span className={styles.cardLabel}>Người nhận email</span>
              <Recipients config={config} />
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}
