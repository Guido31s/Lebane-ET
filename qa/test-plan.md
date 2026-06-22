# Test Plan — Lebane Price List QA Automation

## Project Overview

Automated E2E testing for the price list module of the Lebane real estate management platform.  
**Target URL:** `https://tst.lebane.app`  
**Framework:** Playwright + TypeScript  
**Pattern:** Page Object Model (POM)  
**Report:** Custom HTML report with Lebane-branded colors, human-readable failure explanations in Spanish, collapsed run history

---

## Test Cases

### TC01 — Login con credenciales válidas
| Field | Value |
|-------|-------|
| **Severity** | Critical |
| **Steps** | 1. Navigate to `/` → 2. Fill email → 3. Fill password → 4. Click "Ingresar" |
| **Expected** | URL changes from `/sign-in` to dashboard |
| **File** | `price-list.spec.ts` |

### TC02 — Crear proyecto con datos completos
| Field | Value |
|-------|-------|
| **Severity** | High |
| **Steps** | 1. Click "Agregar proyecto" → 2. Fill all form fields → 3. Click "Registrar" |
| **Expected** | Redirect to `/proyecto/{id}` |
| **Validation** | URL matches `/proyecto\|primer-proyecto` |
| **Uniqueness** | Project name, business name, DNI include timestamp |
| **File** | `price-list.spec.ts` |

### TC03 — Configurar áreas con Tipologías y guardar lista de precios
| Field | Value |
|-------|-------|
| **Severity** | High |
| **Steps** | 1. Navigate to areas → 2. Fill: price/M², yield, floors, basements, tipologías, units/floor, garages → 3. Click "Guardar" |
| **Expected** | Form saves and shows read-only tabbed view |
| **Validation** | Tab "General" visible with saved data |
| **File** | `price-list.spec.ts` |

### TC04 — Abrir modal de carga de template Base 0
| Field | Value |
|-------|-------|
| **Severity** | Medium |
| **Steps** | 1. Navigate to Base 0 → 2. Verify no-data message → 3. Click "Adicionar Base 0" |
| **Expected** | Upload modal "Cargar template de Base 0" appears |
| **File** | `price-list.spec.ts` |

### TC05 — Modificar precio de unidad
| Field | Value |
|-------|-------|
| **Severity** | High |
| **Steps** | 1. Navigate to Unidades → 2. Click PRECIO UNIDAD cell → 3. Type new value → 4. Press Enter |
| **Expected** | Cell displays the new formatted value |
| **Validation** | `editUnitPrice()` returns the displayed value after Enter |
| **Note** | No success snackbar; validation is via cell content |
| **File** | `price-list.spec.ts` |

### TC06 — Eliminar unidad de la grilla
| Field | Value |
|-------|-------|
| **Severity** | Medium |
| **Steps** | 1. Navigate to Unidades → 2. Pick random unit → 3. Click trash icon → 4. Confirm if prompted |
| **Expected** | Row count decreases by 1; unit name no longer in grid |
| **Validation** | Snackbar "Unidad eliminada de la lista de precios" |
| **File** | `price-list.spec.ts` |

### TC07 — Adicionar unidad a la grilla
| Field | Value |
|-------|-------|
| **Severity** | Medium |
| **Steps** | 1. Navigate to Unidades → 2. Click "Adicionar unidad" → 3. Fill name in new row → 4. Press Enter |
| **Expected** | Snackbar "Unidad creada" |
| **Validation** | Snackbar text contains "creada" |
| **File** | `price-list.spec.ts` |

---

## Additional Coverage

### E2E Fast — Flujo integrado completo
| Step | Description | Snackbar |
|------|-------------|----------|
| 1 | Login + Create unique project | — |
| 2 | Configure areas with typologies | "Areas del proyecto creadas" |
| 3 | Edit unit price + Enter | No snackbar (validated via cell value) |
| 4 | Delete random unit | "Unidad eliminada de la lista de precios" |
| 5 | Add unit with data + Enter | "Unidad creada" |
| 6 | Upload Template de Unidades | "Archivo subido exitosamente" |
| **File** | `e2e-fast.spec.ts` | — |

### Demo Failures — Visualización en reporte
| Test | Failure Type |
|------|-------------|
| Fallo controlado - validación de texto | `expect(title).toBe(...)` mismatch |
| Fallo controlado - elemento ausente | `locator.click()` timeout on non-existent element |
| **File** | `demo-failure.spec.ts` |

---

## Custom Report (`qa/report-generator.ts`)

| Feature | Description |
|---------|-------------|
| **Colors** | Lebane palette: primary `#125bff`, bg `#f4f6f8`, success `#0ba85c`, error `#f44336` |
| **Human explanations** | Spanish explanations for: `expect/toBe`, `TimeoutError`, `locator.click`, navigation errors |
| **Tech detail** | Collapsed behind `<details>` / "Ver detalle tecnico" |
| **Failures section** | Cards with screenshot + human explanation |
| **Run history** | Collapsed accordion "Historial de ejecuciones (N)" |
| **Screenshots** | Embedded via JSON attachments |
| **ANSI stripping** | Error messages cleaned before rendering |
| **npm scripts** | `npm run report` (generate), `npm run test:report` (test + report) |

---

## Template de Unidades

| Field | Description |
|-------|-------------|
| **File** | `qa/template_generico.xlsx` |
| **Generator** | `utils/template-generator.ts` |
| **Format** | 23 columns: Numero, Tipologia, Orientacion, M2, Precio, Moneda, Estado, Piso, etc. |
| **Data** | 6 sample rows |
| **Upload flow** | Areas → Unidades → Templates → "Cargar Template de Unidades" |
| **Snackbar** | "Archivo subido exitosamente" |

---

## Architecture

```
e2e/
├── fixtures/test-data.ts        # Static test constants
├── pages/
│   ├── LoginPage.ts             # Auth
│   ├── ProjectCreatePage.ts     # Project creation form
│   ├── ProjectDashboardPage.ts  # Dashboard + project ID resolution
│   ├── UnitsPage.ts             # Areas config + grid + templates + add/delete/edit units
│   └── Base0Page.ts             # Base 0 template upload (legacy)
├── specs/
│   ├── price-list.spec.ts       # 7 independent test cases
│   ├── e2e-fast.spec.ts         # Integrated E2E flow (1 test, all features)
│   └── demo-failure.spec.ts     # Intentional failures for report demo
├── utils/
│   ├── interceptors.ts          # Intercom widget suppression
│   ├── mui-autocomplete.ts      # MUI Autocomplete helpers
│   └── template-generator.ts    # XLSX template generator
qa/
├── report-generator.ts          # Custom HTML report generator
├── report.html                  # Generated report output
├── last-run.json                # Playwright JSON reporter output
├── run-history.json             # Execution history (last 50 runs)
├── template_generico.xlsx       # Generated units template
├── report-assets/               # Copied screenshots for report
└── test-plan.md                 # This file
```
