import { test, expect } from "@playwright/test"
import { login } from "./helpers"

// Smoke test barato (mismo espíritu que smoke-modulos.spec.ts): "Escanear
// productos nuevos" no estaba en la lista genérica de módulos (es una
// subpantalla de Productos, no un módulo de nivel superior), así que el
// toggle nuevo a "Modo colaborativo" no quedaba cubierto por nada. La
// sincronización entre 2 sesiones y la lógica de confirmación ya están
// cubiertas en tests/integration/lote-carga-acciones.test.ts — esto solo
// confirma que la pantalla real carga sin romperse.
test.beforeEach(async ({ page }) => {
  await login(page)
})

test("Escanear productos nuevos: el modo colaborativo carga y deja crear un lote", async ({ page }) => {
  await page.goto("/dashboard/productos/escanear-nuevos")
  await page.getByRole("button", { name: /Modo colaborativo/ }).click()
  await expect(page.getByText("Application error")).not.toBeVisible()
  // Según si ya hay un lote abierto de una corrida anterior o no, pero el
  // botón para crear uno nuevo siempre está presente.
  await expect(page.getByRole("button", { name: /Crear lote nuevo/ })).toBeVisible({ timeout: 8000 })
})
