export const apiSupplyForecastSchools = "/supplier-supply-forecast/schools"
export const apiSupplyForecastWeek = schoolId =>
  `${apiSupplyForecastSchools}/${encodeURIComponent(schoolId)}/week`
