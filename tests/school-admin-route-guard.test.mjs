import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import test from "node:test"

test("Sidebar MenuItem and AppRouter exclude SCHOOL_ADMINISTRATION from dish catalog and menu planning", () => {
  const menuSource = readFileSync(new URL("../src/router/MenuItem.jsx", import.meta.url), "utf8")
  const routerSource = readFileSync(new URL("../src/router/AppRouter.jsx", import.meta.url), "utf8")

  const menuDishMatch = menuSource.match(
    /key:\s*ROUTER\.SCHOOL_DISH_CATALOG,[\s\S]*?roles:\s*\[([^\]]+)\]/,
  )
  assert.ok(menuDishMatch, "MenuItemSchool must register SCHOOL_DISH_CATALOG roles")
  assert.equal(menuDishMatch[1].includes("SCHOOL_ADMINISTRATION"), false)

  const routeDishMatch = routerSource.match(
    /allowedRoles=\{\[([^\]]+)\]\}\s*\/>\s*,\s*children:\s*\[\s*\{[^}]*ROUTER\.SCHOOL_DISH_CATALOG/,
  )
  assert.ok(routeDishMatch, "AppRouter must guard SCHOOL_DISH_CATALOG with RoleRoute")
  assert.equal(routeDishMatch[1].includes("SCHOOL_ADMINISTRATION"), false)
  assert.equal(routeDishMatch[1].includes("SCHOOL_NUTRITION_OFFICER"), true)

  const routeMenuMatch = routerSource.match(
    /allowedRoles=\{\[([^\]]+)\]\}\s*\/>\s*,\s*children:\s*\[\s*\{[^}]*ROUTER\.SCHOOL_MENU_PLANNING/,
  )
  assert.ok(routeMenuMatch, "AppRouter must guard SCHOOL_MENU_PLANNING with RoleRoute")
  assert.equal(routeMenuMatch[1].includes("SCHOOL_ADMINISTRATION"), false)
})

test("ROUTER.SCHOOL_CLASSES redirects to class-assignment under SCHOOL_MANAGEMENT_BOARD RoleRoute", () => {
  const routerConstants = readFileSync(new URL("../src/router/ROUTER.js", import.meta.url), "utf8")
  const routerSource = readFileSync(new URL("../src/router/AppRouter.jsx", import.meta.url), "utf8")

  assert.match(routerConstants, /SCHOOL_CLASSES:\s*"\/school\/classes"/)
  assert.match(
    routerSource,
    /allowedRoles=\{\[ROLES\.SCHOOL_MANAGEMENT_BOARD\]\}[\s\S]*?path:\s*ROUTER\.SCHOOL_CLASS_ASSIGNMENT[\s\S]*?path:\s*ROUTER\.SCHOOL_CLASSES,\s*element:\s*<Navigate to=\{ROUTER\.SCHOOL_CLASS_ASSIGNMENT\} replace \/>/,
  )
})
