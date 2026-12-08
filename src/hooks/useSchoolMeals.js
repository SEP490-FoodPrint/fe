import { useCallback, useEffect, useMemo, useState } from "react";
import SchoolMealService from "src/services/SchoolMealService";
import { activeSchoolMeals, sortSchoolMeals } from "src/utils/schoolMeals";

const LOAD_ERROR_MESSAGE = "Chưa tải được danh sách bữa ăn. Vui lòng thử lại.";

/** `enabled: false` skips the request: the list needs a login, so public pages must not ask. */
export default function useSchoolMeals({ enabled = true } = {}) {
  const [meals, setMeals] = useState([]);
  const [error, setError] = useState("");
  const [version, setVersion] = useState(0);
  const [loading, setLoading] = useState(enabled);

  useEffect(() => {
    if (!enabled) return undefined;
    const controller = new AbortController();
    setLoading(true);
    setError("");

    SchoolMealService.list(controller.signal)
      .then((response) => {
        if (controller.signal.aborted) return;
        if (!Array.isArray(response?.data)) {
          setError(LOAD_ERROR_MESSAGE);
          return;
        }
        setMeals(sortSchoolMeals(response.data));
      })
      .catch((failure) => {
        if (!controller.signal.aborted) {
          setError(failure?.response?.data?.message || LOAD_ERROR_MESSAGE);
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [version, enabled]);

  const activeMeals = useMemo(() => activeSchoolMeals(meals), [meals]);
  const retry = useCallback(() => setVersion((v) => v + 1), []);

  return {
    meals,
    activeMeals,
    error,
    loading,
    retry,
  };
}
