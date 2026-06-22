# Lebane — Price List QA Automation

Automatización E2E del módulo de lista de precios de la plataforma **Lebane**, construida con **Playwright + TypeScript** siguiendo el patrón **Page Object Model (POM)**.

## Tecnologías

| Tecnología | Versión | Uso |
|---|---|---|
| [Playwright](https://playwright.dev/) | 1.61 | Framework de testing E2E multiplataforma |
| [TypeScript](https://www.typescriptlang.org/) | 5.x | Tipado estático y POO |
| [dotenv](https://github.com/motdotla/dotenv) | 17.x | Variables de entorno (URL, credenciales) |
| [Page Object Model](https://playwright.dev/docs/pom) | — | Patrón de diseño para separar selectores de tests |
| [MUI DataGrid](https://mui.com/x/react-data-grid/) | — | Grilla virtualizada que requiere manejo especial de scroll |

## Agentes y Skills Utilizados

Este proyecto se desarrolló usando **opencode**, un asistente de IA que opera dentro del entorno de desarrollo. opencode dispone de **agentes especializados** (subagentes) que se invocan según la tarea:

### Agentes

| Agente | Cuándo se usó |
|---|---|
| **`explore`** | Para explorar la estructura del proyecto, buscar archivos por patrón (`*.ts`), encontrar selectores en el DOM, y analizar el código existente antes de hacer cambios. |
| **`general`** | Para tareas multi-paso complejas: instalar dependencias, reescribir Page Objects, depurar fallos de virtualización de la grilla, y coordinar cambios en varios archivos a la vez. |

### Skill

| Skill | Uso |
|---|---|
| **`customize-opencode`** | Se carga automáticamente cuando se edita la configuración del propio agente (`opencode.json`, `.opencode/`). No se utilizó en este proyecto porque no se modificó la configuración de opencode. |

### Flujo de trabajo

1. Se le indicó a opencode el objetivo: automatizar los 7 casos de prueba (TC01–TC07) del módulo de lista de precios.
2. El agente **`explore`** analizó la aplicación (login, sidebar, formularios, grilla MUI DataGrid) y mapeó los selectores.
3. opencode creó los Page Objects (LoginPage, ProjectCreatePage, UnitsPage) y los utilities (mui-autocomplete, interceptors).
4. A través de iteraciones conversacionales, se refinaron selectores, se manejó la virtualización de la grilla (scrollIntoView para filas fuera del viewport), y se solucionaron problemas de carga de template y modales.
5. Se agregó seguridad vía `.env` para ocultar credenciales y URL.
6. Se configuró `.gitignore` y se subió a GitHub.

## Requisitos Cubiertos (TC01–TC07)

| # | Consigna | Estado |
|---|---|---|
| 1 | Login + creación de proyecto con todos los campos obligatorios | ✅ |
| 2 | Navegación por sidebar (Comercial → Unidades) | ✅ |
| 3 | Configuración de áreas (precio m², pisos, tipologías, unidades/piso) | ✅ |
| 4 | Carga de template de unidades desde archivo `.xlsx` | ✅ |
| 5 | Adición de unidad manual con nombre numérico | ✅ |
| 6 | Edición de precio de unidad (click en celda → Enter) | ✅ |
| 7 | Eliminación fila por fila hasta vaciar la grilla | ✅ |

## Requisitos

- Node.js 18+
- Git

## Cómo Ejecutar

```bash
# 1. Clonar
git clone https://github.com/Guido31s/Lebane-ET.git
cd Lebane-ET

# 2. Instalar dependencias
npm install

# 3. Crear archivo .env (usar .env.example como referencia)
cp .env.example .env
# Editar .env con las credenciales reales

# 4. Ejecutar test
npx playwright test

# 5. Ejecutar solo el spec principal
npx playwright test e2e/specs/full-suite.spec.ts

# 6. Ver navegador (modo headed)
npx playwright test --headed

# 7. Test + reporte custom
npm run test:report

# 8. Solo generar reporte (desde última ejecución)
npm run report
```

El reporte custom se genera en `qa/report.html` con colores de la plataforma Lebane, explicaciones de fallo en español e historial de ejecuciones.

## Estructura del Proyecto

```
e2e/
├── fixtures/test-data.ts       # Credenciales desde .env
├── pages/
│   ├── LoginPage.ts            # Login (email + password)
│   ├── ProjectCreatePage.ts    # Creación de proyecto (formulario completo)
│   └── UnitsPage.ts            # Sidebar, áreas, grilla, template, CRUD
├── specs/
│   └── full-suite.spec.ts      # Flujo integrado único (TC01 a TC07)
├── utils/
│   ├── interceptors.ts         # Ocultar widget Intercom
│   └── mui-autocomplete.ts     # Helper para MUI Autocomplete
qa/
├── report-generator.ts         # Generador de reporte visual custom
├── last-run.json               # Última ejecución (JSON)
├── run-history.json            # Historial de ejecuciones
└── report.html                 # Reporte generado
```

## Notas Técnicas

- **Virtualización de grilla**: MUI DataGrid solo renderiza las filas visibles. Los métodos `editUnitPrice` y `deleteUnit` usan `scrollIntoView` nativo antes de interactuar.
- **Intercom**: El widget de Intercom se oculta automáticamente al inicio del test para evitar que intercepte clicks.
- **Template**: Se utiliza `template_ejemplo_01 (1).xlsx` (999 filas, 23 columnas) ubicado en la raíz del proyecto.
- **Autocomplete MUI**: Los campos de tipo autocomplete se manejan con `selectAutocompleteByDataCy`, que abre el dropdown y selecciona la opción por texto.
- **Un solo test secuencial**: Todo el flujo corre en un único `test()` con una sola sesión de navegador (un login).
