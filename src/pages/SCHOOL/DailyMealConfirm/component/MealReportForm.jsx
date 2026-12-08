import React, { useCallback, useEffect, useMemo, useState } from "react"
import {
  Alert,
  Button,
  Checkbox,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  FormControlLabel,
  TextField,
} from "@mui/material"
import dayjs from "dayjs"
import { CheckCircle2, Clock, MessageSquarePlus, Send } from "lucide-react"
import FoodPrintLoading from "src/components/FoodPrintLoading"
import notice from "src/components/Notice"
import MealPortionService from "src/services/MealPortionService"
import { classMealsForDay } from "src/utils/menuMeals"
import {
  allergyGroupLabel,
  groupAllergyRows,
  totalAllergyCount,
} from "src/utils/allergyGroups"
import PortionStepper from "./PortionStepper"

const errorMessage = (failure, fallback) =>
  failure?.response?.data?.message || fallback

/**
 * Một thẻ báo suất ăn cho một ngày: điền sẵn sĩ số đăng ký, chỉnh số em vắng bằng −/+, tích bữa cần báo
 * rồi bấm "Gửi bếp". Dùng cho bữa hôm nay và ngày học kế tiếp (specs/next-day-attendance).
 *
 * props: date (YYYY-MM-DD), dayText ("hôm nay" | "Thứ Năm 05/11/2026"), title, mealList [{ type, label }],
 * labelOf, joinMeals, deadline (ISO | null: hạn điểm danh ngày học kế tiếp), closed, onClass(klass), onSent().
 * Có hạn và chưa đóng (trường có bữa sáng): bữa đã gửi bếp vẫn "Gửi lại" được tới hạn
 * (specs/next-day-attendance).
 */
function MealReportForm({
  date,
  dayText,
  title,
  mealList,
  labelOf,
  joinMeals,
  deadline = null,
  closed = false,
  onClass,
  onSent,
}) {
  const [contexts, setContexts] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [portions, setPortions] = useState("")
  // Mặc định chưa tích bữa nào: GVCN tự tích các bữa cần báo
  const [selected, setSelected] = useState({})
  // Số suất của từng nhóm dị ứng của lớp: { [groupNo]: "" | số } (0 khi các em trong nhóm nghỉ)
  const [allergyCounts, setAllergyCounts] = useState({})
  const [notes, setNotes] = useState("")
  const [showNotes, setShowNotes] = useState(false)
  const [sending, setSending] = useState(false)
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [sendErrors, setSendErrors] = useState([])
  // Trường có bữa sáng: trước hạn được gửi lại bữa đã gửi bếp.
  const resendable = Boolean(deadline) && !closed
  const [editing, setEditing] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    setError("")
    try {
      const mealResponses = await Promise.all(
        mealList.map(meal =>
          MealPortionService.getMyClassMeal({ date, mealType: meal.type }),
        ),
      )
      const next = Object.fromEntries(
        mealList.map((meal, index) => [meal.type, mealResponses[index].data]),
      )
      setContexts(next)

      // Chỉ các bữa lớp có thực đơn đã duyệt trong ngày (hoặc đã có bản ghi).
      const applicable = classMealsForDay(mealList, next)
      const open = applicable
        .map(meal => meal.type)
        .filter(type => next[type]?.submission?.status !== "FINALIZED")
      setSelected(Object.fromEntries(applicable.map(meal => [meal.type, false])))
      const firstContext =
        next[applicable[0]?.type] ||
        next[mealList[0]?.type] ||
        Object.values(next)[0]
      onClass?.(firstContext?.class || null)
      // Điền sẵn: bản nháp đang dở; trước hạn thì lấy số đã gửi bếp; không có thì sĩ số đăng ký.
      const draft =
        open.map(type => next[type]?.submission).find(Boolean) ||
        (resendable
          ? applicable.map(meal => next[meal.type]?.submission).find(Boolean)
          : null)
      const registered = Number(firstContext?.class?.registeredMealPortions || 0)
      // Bản nháp không ghi dòng 0 suất: nhóm không có dòng nào trong bản nháp nghĩa là đã nhập 0.
      const savedGroups = groupAllergyRows(
        draft?.dailyAllergyPortions || [],
        "portionCount",
      )
      const draftAllergy = savedGroups.reduce((sum, group) => sum + group.count, 0)
      const classGroups = groupAllergyRows(firstContext?.class?.classAllergies || [])
      // Ô chính là suất thường: tổng của bản nháp trừ phần suất dị ứng; chưa có nháp thì đủ suất thường
      // (sĩ số đăng ký trừ tổng số em dị ứng của lớp, các em này không ăn suất thường).
      const classAllergyStudents = classGroups.reduce(
        (sum, group) => sum + group.count,
        0,
      )
      setPortions(
        draft
          ? Math.max(0, draft.totalPortions - draftAllergy)
          : Math.max(0, registered - classAllergyStudents),
      )
      setNotes(draft?.allergyNotes || "")
      setShowNotes(Boolean(draft?.allergyNotes))
      setAllergyCounts(
        Object.fromEntries(
          classGroups.map(group => [
            group.groupNo,
            draft
              ? (savedGroups.find(saved => saved.groupNo === group.groupNo)
                  ?.count ?? 0)
              : "",
          ]),
        ),
      )
    } catch (failure) {
      setContexts(null)
      setError(
        errorMessage(failure, "Không thể tải thông tin lớp. Vui lòng thử lại."),
      )
    } finally {
      setLoading(false)
    }
    // onClass chỉ báo tên lớp lên trang, không cần tải lại khi đổi hàm.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [date, mealList, resendable])

  useEffect(() => {
    load()
  }, [load])

  const klass = contexts
    ? (contexts[mealList[0]?.type]?.class || Object.values(contexts)[0]?.class)
    : null
  const registered = Number(klass?.registeredMealPortions || 0)
  const allergies = klass?.classAllergies || []
  const applicableMeals = useMemo(
    () => classMealsForDay(mealList, contexts),
    [mealList, contexts],
  )
  const submissions = Object.fromEntries(
    applicableMeals.map(meal => [
      meal.type,
      contexts?.[meal.type]?.submission || null,
    ]),
  )
  const sentMeals = applicableMeals.filter(
    meal => submissions[meal.type]?.status === "FINALIZED",
  )
  const openMeals = applicableMeals.filter(
    meal => submissions[meal.type]?.status !== "FINALIZED",
  )
  // Đang gửi lại: mọi bữa của ngày đều chọn được.
  const formMeals = editing ? applicableMeals : openMeals
  const chosen = formMeals.map(meal => meal.type).filter(type => selected[type])
  // Nhóm dị ứng của lớp: ví dụ "Sữa": 1, "Lạc": 1, "Sữa + Lạc": 1 -> 3 em dị ứng
  const allergyGroups = groupAllergyRows(allergies)
  const allergyStudents = totalAllergyCount(allergies)
  // Suất dị ứng = tổng các nhóm (nhóm chưa nhập tính 0)
  const allergyPortions = allergyGroups.reduce(
    (sum, group) => sum + (Number(allergyCounts[group.groupNo]) || 0),
    0,
  )
  // Ô chính là suất thường: tối đa = sĩ số đăng ký bán trú − tổng số em dị ứng của lớp
  const regularMax = Math.max(0, registered - allergyStudents)
  const regularCount = portions === "" ? null : Number(portions)
  // Tổng gửi bếp = suất thường + suất dị ứng
  const portionCount =
    regularCount === null ? null : regularCount + allergyPortions
  const absent = portionCount === null ? null : registered - portionCount
  // Bắt buộc nhập số suất của mọi nhóm dị ứng (kể cả 0), mỗi nhóm không vượt số em của nhóm
  const allergyValid = allergyGroups.every(group => {
    const value = allergyCounts[group.groupNo]
    return (
      value !== "" &&
      value !== undefined &&
      Number(value) >= 0 &&
      Number(value) <= group.count
    )
  })
  const canSend =
    !closed &&
    chosen.length > 0 &&
    portionCount !== null &&
    allergyValid &&
    !sending
  const deadlineText = deadline
    ? dayjs(deadline).format("HH:mm [ngày] DD/MM/YYYY")
    : ""

  // Suất thường không được vượt mức tối đa
  useEffect(() => {
    if (portions !== "" && Number(portions) > regularMax) setPortions(regularMax)
  }, [portions, regularMax])

  const send = async () => {
    setConfirmOpen(false)
    setSending(true)
    setSendErrors([])
    const payload = {
      date,
      totalPortions: portionCount,
      allergyNotes: notes.trim() || null,
      allergies: allergyGroups.map(group => ({
        groupNo: group.groupNo,
        portionCount: Number(allergyCounts[group.groupNo] || 0),
      })),
    }
    const done = []
    const failed = []
    for (const type of chosen) {
      try {
        const saved = await MealPortionService.saveDraft({
          ...payload,
          mealType: type,
        })
        await MealPortionService.finalize(saved.data.id)
        done.push(type)
      } catch (failure) {
        failed.push({
          type,
          message: errorMessage(failure, "Không gửi được, vui lòng thử lại."),
        })
      }
    }
    if (done.length)
      notice({ msg: `Đã gửi bếp ${portionCount} suất ${joinMeals(done)} ${dayText}` })
    setSendErrors(failed)
    setSending(false)
    setEditing(false)
    await load()
    onSent?.()
  }

  return (
    <section className="meal-report__day" aria-label={title}>
      <div className="meal-report__day-head">
        <h2>{title}</h2>
        {deadline && (
          <span
            className={`meal-report__deadline ${closed ? "meal-report__deadline--closed" : ""}`}
          >
            <Clock size={14} aria-hidden />
            {closed ? `Đã đóng lúc ${deadlineText}` : `Hạn điểm danh ${deadlineText}`}
          </span>
        )}
      </div>

      {loading && (
        <div className="meal-report__loading" role="status">
          <FoodPrintLoading size="medium" />
        </div>
      )}

      {!loading && error && (
        <Alert
          severity="warning"
          action={
            <Button color="inherit" onClick={load}>
              Thử lại
            </Button>
          }
        >
          {error}
        </Alert>
      )}

      {!loading && contexts && (
        <>
          {applicableMeals.length === 0 && (
            <div className="meal-report__card meal-report__rest">
              {dayText === "hôm nay" ? "Hôm nay" : `Ngày ${dayText}`} lớp chưa có
              thực đơn đã duyệt.
            </div>
          )}

          {sendErrors.length > 0 && (
            <Alert severity="error">
              {sendErrors.map(item => (
                <div key={item.type}>
                  <strong>{labelOf(item.type)}:</strong> {item.message}
                </div>
              ))}
            </Alert>
          )}

          {sentMeals.length > 0 && (
            <div className="meal-report__card meal-report__sent">
              <div className="meal-report__sent-head">
                <CheckCircle2 size={22} aria-hidden />
                <strong>
                  {openMeals.length
                    ? "Đã gửi bếp"
                    : applicableMeals.length === 1
                      ? "Đã gửi bếp"
                      : applicableMeals.length === 2
                        ? "Đã gửi bếp cả hai bữa"
                        : "Đã gửi bếp tất cả các bữa"}
                </strong>
              </div>
              <ul>
                {sentMeals.map(meal => {
                  const item = submissions[meal.type]
                  const allergyTotal = totalAllergyCount(
                    item.dailyAllergyPortions || [],
                    "portionCount",
                  )
                  return (
                    <li key={meal.type}>
                      <span>{meal.label}</span>
                      <b>{item.totalPortions} suất</b>
                      <small>
                        {item.finalizedAt
                          ? `lúc ${dayjs(item.finalizedAt).format("HH:mm DD/MM")}`
                          : ""}
                        {allergyTotal ? ` · ${allergyTotal} suất tránh dị ứng` : ""}
                      </small>
                    </li>
                  )
                })}
              </ul>
              {resendable && !editing && (
                <div className="meal-report__actions">
                  <Button
                    variant="outlined"
                    startIcon={<Send size={16} aria-hidden />}
                    onClick={() => setEditing(true)}
                  >
                    Gửi lại
                  </Button>
                  <p className="meal-report__hint">
                    Còn điều chỉnh được tới {deadlineText}.
                  </p>
                </div>
              )}
              {!resendable && !openMeals.length && (
                <p className="meal-report__hint">
                  Cần thay đổi sau khi đã gửi? Vui lòng báo Ban giám hiệu để
                  điều chỉnh với bếp.
                </p>
              )}
            </div>
          )}

          {openMeals.length > 0 && closed && (
            <div className="meal-report__card meal-report__rest">
              Đã quá hạn điểm danh {joinMeals(openMeals.map(meal => meal.type))}{" "}
              {dayText}. Hệ thống tự lấy đủ sĩ số bán trú ({registered} suất).
            </div>
          )}

          {formMeals.length > 0 && !closed && (
            <div className="meal-report__card meal-report__form" aria-busy={sending}>
              <div
                className={`meal-report__body ${allergyGroups.length > 0 ? "meal-report__body--split" : ""}`}
              >
                <div className="meal-report__col">
                  <fieldset className="meal-report__meals">
                    <legend>{editing ? "Gửi lại cho bữa" : "Báo cho bữa"}</legend>
                    {formMeals.map(meal => (
                      <FormControlLabel
                        key={meal.type}
                        className={`meal-report__meal ${selected[meal.type] ? "meal-report__meal--on" : ""}`}
                        control={
                          <Checkbox
                            checked={Boolean(selected[meal.type])}
                            disabled={sending}
                            onChange={event =>
                              setSelected(current => ({
                                ...current,
                                [meal.type]: event.target.checked,
                              }))
                            }
                          />
                        }
                        label={
                          <span>
                            {meal.label}
                            {submissions[meal.type] && (
                              <small>
                                {submissions[meal.type].status === "FINALIZED"
                                  ? "Đã gửi"
                                  : "Có bản nháp"}{" "}
                                {submissions[meal.type].totalPortions} suất
                              </small>
                            )}
                          </span>
                        }
                      />
                    ))}
                  </fieldset>

                  <div className="meal-report__portions">
                    <span className="meal-report__label">
                      {allergies.length > 0
                        ? "Suất thường mỗi bữa (không dị ứng)"
                        : "Số suất ăn mỗi bữa"}
                    </span>
                    <PortionStepper
                      size="lg"
                      label="số suất thường"
                      value={portions}
                      max={regularMax}
                      disabled={sending}
                      onChange={setPortions}
                    />
                    <p className="meal-report__absent">
                      Đăng ký {registered} suất
                      {allergyStudents > 0 && (
                        <>
                          {" "}
                          · tối đa {regularMax} suất thường (trừ {allergyStudents}{" "}
                          em dị ứng)
                        </>
                      )}
                      {absent !== null &&
                        (absent > 0 ? (
                          <>
                            {" "}
                            · <b>vắng {absent}</b>
                          </>
                        ) : (
                          " · đủ sĩ số"
                        ))}
                    </p>
                  </div>
                </div>

                <div className="meal-report__col">
                  {allergyGroups.length > 0 && (
                    <div className="meal-report__allergies">
                      <span className="meal-report__label">
                        Suất tránh dị ứng theo nhóm
                      </span>
                      <small className="meal-report__allergy-hint">
                        Lớp có {allergyStudents} em dị ứng · nhập số em có mặt của
                        từng nhóm (0 nếu cả nhóm nghỉ)
                      </small>
                      {allergyGroups.map(group => (
                        <div className="meal-report__allergy" key={group.groupNo}>
                          <span>
                            <strong>{allergyGroupLabel(group)}</strong>
                            <small>
                              Nhóm {group.groupNo} · {group.count} em
                            </small>
                          </span>
                          <PortionStepper
                            label={`số suất tránh ${allergyGroupLabel(group)}`}
                            value={allergyCounts[group.groupNo] ?? ""}
                            max={group.count}
                            disabled={sending}
                            onChange={value =>
                              setAllergyCounts(current => ({
                                ...current,
                                [group.groupNo]: value,
                              }))
                            }
                          />
                        </div>
                      ))}
                    </div>
                  )}

                  {showNotes ? (
                    <TextField
                      multiline
                      minRows={2}
                      size="small"
                      label="Ghi chú cho bếp"
                      value={notes}
                      disabled={sending}
                      onChange={event => setNotes(event.target.value)}
                      inputProps={{ maxLength: 1000 }}
                    />
                  ) : (
                    <Button
                      className="meal-report__add-note"
                      size="small"
                      startIcon={<MessageSquarePlus size={16} aria-hidden />}
                      onClick={() => setShowNotes(true)}
                    >
                      Thêm ghi chú cho bếp
                    </Button>
                  )}
                </div>
              </div>

              <div className="meal-report__actions">
                {editing && (
                  <Button disabled={sending} onClick={() => setEditing(false)}>
                    Hủy
                  </Button>
                )}
                <Button
                  fullWidth
                  size="large"
                  variant="contained"
                  disabled={!canSend}
                  onClick={() => setConfirmOpen(true)}
                  startIcon={
                    sending ? (
                      <CircularProgress size={18} color="inherit" />
                    ) : (
                      <Send size={18} aria-hidden />
                    )
                  }
                >
                  {sending
                    ? "Đang gửi…"
                    : chosen.length
                      ? `Gửi bếp ${portionCount ?? 0} suất · ${chosen.map(labelOf).join(" + ")}`
                      : "Chọn bữa cần báo"}
                </Button>
              </div>
            </div>
          )}
        </>
      )}

      <Dialog
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        maxWidth="xs"
        fullWidth
      >
        <DialogTitle>Gửi số suất cho bếp?</DialogTitle>
        <DialogContent>
          <DialogContentText component="div">
            <p className="meal-report__confirm-number">{portionCount} suất</p>
            {allergyPortions > 0 && (
              <p>
                gồm {regularCount} suất thường + {allergyPortions} suất tránh dị
                ứng
              </p>
            )}
            <p>
              cho {joinMeals(chosen)} {dayText}
              {absent > 0 ? ` (vắng ${absent} em)` : ""}.
            </p>
            <p>
              {resendable
                ? `Trước ${deadlineText} vẫn gửi lại được; sau đó sẽ khóa.`
                : "Sau khi gửi sẽ không tự sửa được, cần thay đổi thì báo Ban giám hiệu."}
            </p>
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setConfirmOpen(false)}>Kiểm tra lại</Button>
          <Button
            variant="contained"
            onClick={send}
            startIcon={<Send size={16} aria-hidden />}
          >
            Gửi bếp
          </Button>
        </DialogActions>
      </Dialog>
    </section>
  )
}

export default MealReportForm
