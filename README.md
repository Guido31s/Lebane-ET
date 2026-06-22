# Lebane — Price List QA Automation

Automatización E2E del módulo de lista de precios de la plataforma Lebane, construida con **Playwright + TypeScript** siguiendo el patrón **Page Object Model**.

## Requisitos Cubiertos

| # | Requisito | Estado | Archivo |
|---|-----------|--------|---------|
| 1 | Login en la plataforma | ✅ | `LoginPage.ts`, TC01 |
| 2 | Creación de proyecto con datos completos | ✅ | `ProjectCreatePage.ts`, TC02 |
| 3 | Configuración de áreas con tipologías | ✅ | `UnitsPage.ts`, TC03 |
| 4 | Carga de template (Base 0 y Unidades) | ✅ | `Base0Page.ts`, TC04 + `e2e-fast.spec.ts` |
| 5 | Modificación de precio de unidad | ✅ | `UnitsPage.editUnitPrice()`, TC05 |
| 6 | Eliminación de unidad + snackbar | ✅ | `UnitsPage.deleteRandomUnit()`, TC06 |
| 7 | Adición de unidad con datos + Enter + snackbar | ✅ | `UnitsPage.addUnit()`, TC07 |
| 8 | Proyecto único por ejecución | ✅ | `e2e-fast.spec.ts`, `fillProjectForm()` con timestamp |
| 9 | Validación de snackbars | ✅ | "Unidad eliminada", "Unidad creada", "Archivo subido exitosamente" |
| 10 | Reporte visual custom con colores Lebane | ✅ | `qa/report-generator.ts` → `qa/report.html` |
| 11 | Explicaciones de fallo en español | ✅ | `humanExplanation()` en report-generator |
| 12 | Historial colapsado en acordeón | ✅ | "Historial de ejecuciones (N)" |
| 13 | Screenshots embebidos en reporte | ✅ | Via `attachments[]` del JSON reporter |
| 14 | Template de unidades con 23 columnas | ✅ | `template-generator.ts` → 6 filas de muestra |
| 15 | Flujo integrado completo (E2E rápido) | ✅ | `e2e-fast.spec.ts` |
| 16 | Fallos de demo para reporte | ✅ | `demo-failure.spec.ts` |
| 17 | npm scripts: `report`, `test:report` | ✅ | `package.json` |
| 18 | Baja dependencia de data estática | ✅ | Navegación por sidebar, proyecto dinámico |

## Cómo Ejecutar

```bash
npm install

# Ejecutar todos los tests
npm run test:e2e

# Ejecutar y generar reporte custom
npm run test:report

# Solo generar reporte desde el último JSON
npm run report

# Modo headed (ver navegador)
npm run test:headed

# Test específico
npx playwright test -g "TC05"
npx playwright test e2e/specs/e2e-fast.spec.ts
```

## Estructura

```
e2e/
├── fixtures/test-data.ts
├── pages/
│   ├── LoginPage.ts
│   ├── ProjectCreatePage.ts
│   ├── ProjectDashboardPage.ts
│   ├── UnitsPage.ts          # Grid, templates, CRUD de unidades
│   └── Base0Page.ts
├── specs/
│   ├── price-list.spec.ts    # 7 tests independientes
│   ├── e2e-fast.spec.ts      # 1 flujo integrado
│   └── demo-failure.spec.ts  # 2 fallos intencionales
├── utils/
│   ├── interceptors.ts
│   ├── mui-autocomplete.ts
│   └── template-generator.ts
qa/
├── report-generator.ts       # Genera report.html
├── last-run.json
├── run-history.json
├── template_generico.xlsx
└── report.html
```

## Resultados (10 tests)

```
  ❌  2 fallos intencionales (demo)
  ✅  8 exitosos (1 E2E fast + 7 price-list)
```

Los 2 fallos en `demo-failure.spec.ts` son intencionales para demostrar la captura de errores en el reporte custom.
