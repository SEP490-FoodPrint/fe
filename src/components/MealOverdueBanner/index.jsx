import { useEffect, useState } from "react";
import PropTypes from "prop-types";
import { Alert } from "@mui/material";
import SchoolMealService from "src/services/SchoolMealService";
import { formatOverdueMeal, overdueForStep } from "src/utils/mealOverdue";

export default function MealOverdueBanner({ step }) {
  const [overdue, setOverdue] = useState([]);

  useEffect(() => {
    const controller = new AbortController();
    SchoolMealService.overdue({ signal: controller.signal })
      .then(({ data }) => {
        if (!controller.signal.aborted) setOverdue(data);
      })
      .catch(() => {}); // Cảnh báo bổ sung, có thể không được cấp quyền.
    return () => controller.abort();
  }, []);

  const meals = overdueForStep(overdue, step);
  if (!meals.length) return null;

  return (
    <Alert severity="warning" sx={{ mb: "var(--space-3)", overflowWrap: "anywhere" }}>
      {meals.map((meal) => (
        <div key={`${meal.schoolId ?? ""}:${meal.schoolMealId}`}>{formatOverdueMeal(meal)}</div>
      ))}
    </Alert>
  );
}

MealOverdueBanner.propTypes = { step: PropTypes.oneOf([1, 2, 3, 4, 5]).isRequired };
