import * as fs from 'fs';
import * as path from 'path';

interface TestResult {
  title: string;
  status: 'passed' | 'failed' | 'skipped' | 'timedOut' | 'interrupted';
  duration: number;
  error?: { message?: string; stack?: string };
  screenshotPath?: string;
}

interface RunEntry {
  date: string;
  total: number;
  passed: number;
  failed: number;
  skipped: number;
  duration: number;
  tests: TestResult[];
}

interface PWSpec {
  title: string;
  file: string;
  tests: {
    status: 'expected' | 'unexpected' | 'skipped';
    expectedStatus: string;
    results: {
      status: string;
      duration: number;
      errors: { message?: string; stack?: string }[];
      attachments: { name: string; path?: string; contentType?: string }[];
    }[];
  }[];
}

interface PWSuite {
  title: string;
  file?: string;
  specs?: PWSpec[];
  suites?: PWSuite[];
}

interface PlaywrightJSON {
  suites: PWSuite[];
  stats: {
    startTime: string;
    duration: number;
    expected: number;
    unexpected: number;
    skipped: number;
    flaky: number;
  };
  errors: any[];
}

const RUN_HISTORY_FILE = path.resolve(__dirname, '../qa/run-history.json');
const REPORT_FILE = path.resolve(__dirname, '../qa/report.html');
const ASSETS_DIR = path.resolve(__dirname, '../qa/report-assets');
const TEST_RESULTS_DIR = path.resolve(__dirname, '../test-results');

interface FlattenedTest {
  title: string;
  status: string;
  duration: number;
  errors: any[];
  attachments: { name: string; path?: string; contentType?: string }[];
}

function flattenTests(suite: PWSuite, parentTitle = ''): FlattenedTest[] {
  const results: FlattenedTest[] = [];
  const currentPrefix = parentTitle
    ? suite.title
      ? `${parentTitle} › ${suite.title}`
      : parentTitle
    : suite.title || '';

  if (suite.specs) {
    for (const spec of suite.specs) {
      for (const test of spec.tests || []) {
        const result = test.results?.[0];
        const t = currentPrefix ? `${currentPrefix} › ${spec.title}` : spec.title;
        const status = test.status === 'expected' ? 'passed'
          : test.status === 'unexpected' ? 'failed'
          : test.status || 'unknown';
        results.push({
          title: t,
          status,
          duration: result?.duration || 0,
          errors: result?.errors || [],
          attachments: result?.attachments || [],
        });
      }
    }
  }

  for (const child of suite.suites || []) {
    results.push(...flattenTests(child, currentPrefix));
  }

  return results;
}

function stripAnsi(s: string): string {
  return s.replace(/\u001b\[[\d;]*m/g, '');
}

function sanitizeFilename(name: string): string {
  return name.replace(/[/<>:"\\|?*]/g, '_').substring(0, 100);
}

function findScreenshot(testTitle: string): string | undefined {
  if (!fs.existsSync(TEST_RESULTS_DIR)) return undefined;
  const sanitized = sanitizeFilename(testTitle).toLowerCase().replace(/\s+/g, '-').substring(0, 60);
  const dirs = fs.readdirSync(TEST_RESULTS_DIR, { withFileTypes: true })
    .filter(d => d.isDirectory() && d.name.toLowerCase().includes(sanitized.substring(0, 30)));

  for (const dir of dirs) {
    const dirPath = path.join(TEST_RESULTS_DIR, dir.name);
    const pngFiles = fs.readdirSync(dirPath).filter(f => f.endsWith('.png') && !f.includes('differ'));
    if (pngFiles.length > 0) {
      return path.join(dirPath, pngFiles[0]);
    }
  }
  return undefined;
}

function extractScreenshotFromAttachments(attachments: { name: string; path?: string; contentType?: string }[]): string | undefined {
  for (const a of attachments || []) {
    if (a.name === 'screenshot' && a.path && fs.existsSync(a.path)) {
      return a.path;
    }
  }
  return undefined;
}

function loadHistory(): RunEntry[] {
  if (fs.existsSync(RUN_HISTORY_FILE)) {
    return JSON.parse(fs.readFileSync(RUN_HISTORY_FILE, 'utf-8'));
  }
  return [];
}

function generateReport(): void {
  const jsonPath = path.resolve(__dirname, '../qa/last-run.json');
  if (!fs.existsSync(jsonPath)) {
    console.error('No last-run.json found. Run tests with JSON reporter first.');
    process.exit(1);
  }

  const raw = JSON.parse(fs.readFileSync(jsonPath, 'utf-8')) as PlaywrightJSON;
  const history = loadHistory();

  if (!fs.existsSync(ASSETS_DIR)) fs.mkdirSync(ASSETS_DIR, { recursive: true });

  const allTests = flattenTests({ suites: raw.suites as PWSuite[] });
  const tests: TestResult[] = allTests.map(t => {
    const result: TestResult = {
      title: t.title,
      status: t.status as TestResult['status'],
      duration: t.duration,
    };
    // Strip ANSI codes from errors
    const cleanErrors = t.errors.map((e: any) => ({
      message: e.message ? stripAnsi(e.message) : undefined,
      stack: e.stack ? stripAnsi(e.stack) : undefined,
    }));
    if (cleanErrors.length > 0) {
      const e = cleanErrors[0];
      result.error = {
        message: e.message?.split('\n')[0] || e.message || undefined,
        stack: e.stack || undefined,
      };
    }
    // Find screenshot from attachments in JSON
    let screenshotPath: string | undefined;
    for (const a of t.attachments) {
      if (a.name === 'screenshot' && a.path && fs.existsSync(a.path)) {
        screenshotPath = a.path;
        break;
      }
    }
    // Fallback: try directory scan
    if (!screenshotPath) {
      screenshotPath = findScreenshot(t.title);
    }
    if (screenshotPath) {
      const ext = path.extname(screenshotPath);
      const destName = `${sanitizeFilename(t.title)}${ext}`;
      const destPath = path.join(ASSETS_DIR, destName);
      try {
        fs.copyFileSync(screenshotPath, destPath);
        result.screenshotPath = `report-assets/${destName}`;
      } catch { /* ignore */ }
    }
    return result;
  });

  const stats = raw.stats;
  const entry: RunEntry = {
    date: stats.startTime,
    total: stats.expected + stats.unexpected,
    passed: stats.expected,
    failed: stats.unexpected,
    skipped: stats.skipped,
    duration: stats.duration,
    tests,
  };
  history.push(entry);

  // Keep last 50 runs
  const trimmed = history.slice(-50);
  fs.writeFileSync(RUN_HISTORY_FILE, JSON.stringify(trimmed, null, 2));

  // Generate HTML
  const passed = entry.passed;
  const failed = entry.failed;
  const total = entry.total;
  const passRate = total > 0 ? ((passed / total) * 100).toFixed(1) : '0.0';
  const now = new Date(entry.date).toLocaleString('es-AR', { timeZone: 'UTC' });

  function humanExplanation(errMsg: string, testTitle: string): string {
    const lower = (errMsg || '').toLowerCase();

    if (lower.includes('timeout') && lower.includes('locator.click')) {
      const match = errMsg.match(/getByRole\('(\w+)',\s*\{ name: '([^']+)' \}\)/) || errMsg.match(/getByText\('([^']+)'\)/) || errMsg.match(/getByTestId\('([^']+)'\)/);
      const elemName = match ? match[1] + (match[2] ? ` "${match[2]}"` : '') : 'un elemento';
      return `No se pudo hacer clic en ${elemName} porque no aparecio en la pantalla dentro del tiempo de espera. Es posible que la pagina no haya cargado correctamente, que el elemento este oculto o que no exista en esta vista.`;
    }

    if (lower.includes('timeout')) {
      return 'La prueba supero el tiempo maximo de espera. La pagina o un elemento tardo demasiado en cargar. Puede deberse a una lentitud del servidor, un error de red o que la interfaz no respondio como se esperaba.';
    }

    if (lower.includes('expect') && lower.includes('tobe')) {
      const expected = errMsg.match(/Expected:\s*"([^"]*)"/);
      const received = errMsg.match(/Received:\s*"([^"]*)"/);
      const exp = expected ? `"${expected[1]}"` : 'un valor especifico';
      const rec = received ? `"${received[1]}"` : 'otro valor';
      return `La prueba esperaba encontrar ${exp} pero en su lugar obtuvo ${rec}. Esto generalmente indica que el contenido de la pagina no es el correcto, posiblemente porque la navegacion no llego al destino esperado o los datos mostrados no coinciden.`;
    }

    if (lower.includes('locator') && (lower.includes('not found') || lower.includes('no element'))) {
      return 'La prueba intento interactuar con un elemento que no existe en la pagina. Puede que la pagina no haya cargado completamente, que el elemento haya sido eliminado o que el selector utilizado no sea el correcto.';
    }

    if (lower.includes('navigation') || lower.includes('net::err_') || lower.includes('failed to navigate')) {
      return 'Ocurrio un error de navegacion. La pagina no pudo cargarse debido a un problema de red, un enlace roto o un error del servidor.';
    }

    return 'Ocurrio un error inesperado durante la ejecucion de la prueba. Revise el detalle tecnico y la captura de pantalla para identificar el problema.';
  }

  const historyRows = trimmed.map((r, i) => {
    const d = new Date(r.date).toLocaleString('es-AR', { timeZone: 'UTC' });
    const rate = r.total > 0 ? ((r.passed / r.total) * 100).toFixed(0) : '0';
    const bar = r.total > 0 ? ((r.passed / r.total) * 100).toFixed(0) : 0;
    const failCls = r.failed > 0 ? 'fail' : '';
    const barCls = r.failed > 0 ? 'bar-fill-warn' : 'bar-fill';
    return `<tr>
      <td class="text-muted">#${i + 1}</td>
      <td class="text-muted">${d}</td>
      <td>${r.total}</td>
      <td class="text-green">${r.passed}</td>
      <td class="${failCls}">${r.failed}</td>
      <td><div class="bar"><div class="${barCls}" style="width:${bar}%"></div></div></td>
    </tr>`;
  }).join('');

  function buildFailureCard(t: TestResult): string {
    const screenshotBlock = t.screenshotPath
      ? `<div class="screenshot"><img src="${t.screenshotPath}" alt="Screenshot"/> <div class="screenshot-caption">Captura de pantalla al momento del error</div></div>`
      : '';
    const errMsg = t.error?.message?.substring(0, 2000) || t.error?.stack?.substring(0, 2000) || 'Unknown error';
    const explanation = humanExplanation(errMsg, t.title);
    return `<div class="failure">
      <div class="failure-head">
        <span class="failure-title">${escapeHtml(t.title)}</span>
        <span class="badge badge-red">FALLO</span>
      </div>
      <div class="failure-body">
        <div class="explanation">
          <div class="explanation-icon">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
          </div>
          <div class="explanation-text">${escapeHtml(explanation)}</div>
        </div>
        <details class="tech-detail">
          <summary>Ver detalle tecnico</summary>
          <div class="error-block">${escapeHtml(errMsg)}</div>
        </details>
        ${screenshotBlock}
      </div>
    </div>`;
  }

  const failureCards = tests.filter(t => t.status === 'failed').map(buildFailureCard).join('');

  const testRows = tests.map(t => {
    const cls = t.status === 'passed' ? 'row-pass' : t.status === 'failed' ? 'row-fail' : '';
    const label = t.status === 'passed' ? 'PASS' : t.status === 'failed' ? 'FAIL' : 'SKIP';
    const badgeCls = t.status === 'passed' ? 'badge-green' : t.status === 'failed' ? 'badge-red' : 'badge-gray';
    const dur = (t.duration / 1000).toFixed(1);
    const detailId = sanitizeFilename(t.title);

    let detailHtml = '';
    if (t.error) {
      const errMsg = escapeHtml(t.error.message || t.error.stack || '');
      const screenshotBlock = t.screenshotPath
        ? `<div class="screenshot"><img src="${t.screenshotPath}" alt="Screenshot"/></div>`
        : '';
      detailHtml = `<tr class="detail-row" id="detail-${detailId}">
        <td colspan="4">
          <div class="error-block">${errMsg}</div>
          ${screenshotBlock}
        </td>
      </tr>`;
    }

    return `<tr class="${cls}" onclick="toggleDetail('${detailId}')">
      <td class="test-name">${escapeHtml(t.title)}</td>
      <td class="text-muted" style="text-align:right">${dur}s</td>
      <td style="text-align:right"><span class="badge ${badgeCls}">${label}</span></td>
      <td class="chevron"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="9 18 15 12 9 6"/></svg></td>
    </tr>${detailHtml}`;
  }).join('');

  const totalTime = (entry.duration / 1000).toFixed(1);

  const html = `<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Lebane E2E - Reporte de pruebas</title>
<style>
*{margin:0;padding:0;box-sizing:border-box}
body{font-family:Inter,'Plus Jakarta Sans',-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;background:#f4f6f8;color:#505664;padding:32px 16px;-webkit-font-smoothing:antialiased}
.wrap{max-width:800px;margin:0 auto}

/* header */
.hdr{border-bottom:1px solid #e6ebef;padding-bottom:16px;margin-bottom:24px}
.hdr h1{font-size:20px;font-weight:600;color:#181a21}
.hdr .hdr-row{display:flex;align-items:center;justify-content:space-between;margin-top:4px}
.hdr .meta{font-size:13px;color:#888e9e}
.hdr .meta span{margin-right:16px}
.hdr .run-badge{display:inline-flex;align-items:center;gap:6px;font-size:12px;font-weight:600;padding:4px 10px;border-radius:6px}
.run-badge.ok{background:#e2fdf0;color:#0ba85c}
.run-badge.fail{background:#fee8e7;color:#f44336}

/* summary */
.summary{display:flex;gap:12px;margin-bottom:28px}
.stat{flex:1;background:#fff;border:1px solid #e6ebef;border-radius:10px;padding:18px 12px;text-align:center}
.stat .val{font-size:30px;font-weight:700;letter-spacing:-0.02em;line-height:1.1}
.stat .lbl{font-size:11px;text-transform:uppercase;letter-spacing:0.05em;color:#888e9e;margin-top:6px}
.stat.pass .val{color:#0ba85c}
.stat.fail .val{color:#f44336}
.stat.rate .val{color:#125bff}

/* failures */
.failures{margin-bottom:28px}
.failure{background:#fff;border:1px solid #fccfcf;border-radius:10px;margin-bottom:10px;overflow:hidden}
.failure-head{display:flex;align-items:center;justify-content:space-between;padding:14px 16px;background:#fee8e7;border-bottom:1px solid #fccfcf}
.failure-title{font-size:13px;font-weight:600;color:#b71c1c;word-break:break-word;flex:1;margin-right:12px;line-height:1.4}
.failure-body{padding:16px}

/* human explanation */
.explanation{display:flex;gap:10px;background:#f0f7ff;border:1px solid #c8dfff;border-radius:8px;padding:12px 14px;margin-bottom:12px}
.explanation-icon{flex-shrink:0;color:#125bff;margin-top:1px}
.explanation-text{font-size:13px;line-height:1.6;color:#1a3a6b}

/* tech detail collapsed */
.tech-detail{margin-bottom:12px}
.tech-detail summary{font-size:12px;color:#125bff;cursor:pointer;font-weight:500;padding:4px 0}
.tech-detail summary:hover{color:#0546d8}
.error-block{font-family:'SF Mono',Consolas,Monaco,'Courier New',monospace;font-size:12px;line-height:1.6;color:#b71c1c;background:#fee8e7;padding:12px;border-radius:6px;white-space:pre-wrap;word-break:break-word;border:1px solid #fccfcf;margin-top:8px}
.screenshot{margin-top:4px}
.screenshot img{max-width:100%;max-height:400px;border-radius:6px;border:1px solid #e6ebef;cursor:pointer;transition:opacity .15s;display:block}
.screenshot img:hover{opacity:.9}
.screenshot-caption{font-size:11px;color:#888e9e;margin-top:4px}

/* history accordion */
.hist-wrap{margin-bottom:28px}
.hist-toggle{display:flex;align-items:center;justify-content:space-between;width:100%;background:#fff;border:1px solid #e6ebef;border-radius:10px;padding:12px 16px;cursor:pointer;font-size:13px;font-weight:600;color:#505664;transition:background .1s}
.hist-toggle:hover{background:#f4f6f8}
.hist-toggle .hist-arrow{transition:transform .2s;color:#888e9e}
.hist-toggle.open .hist-arrow{transform:rotate(180deg)}
.hist-content{overflow:hidden;max-height:0;transition:max-height .3s ease}
.hist-content.open{max-height:600px}
.hist-tbl{width:100%;border-collapse:collapse;background:#fff;border:1px solid #e6ebef;border-radius:0 0 10px 10px;overflow:hidden;font-size:13px;border-top:none}
.hist-tbl th{background:#f4f6f8;padding:10px 14px;text-align:left;font-weight:600;color:#656e83;font-size:11px;text-transform:uppercase;letter-spacing:0.04em;border-bottom:1px solid #e6ebef}
.hist-tbl td{padding:10px 14px;border-bottom:1px solid #f4f6f8}
.hist-tbl tr:last-child td{border-bottom:none}
.bar{width:60px;height:6px;background:#e6ebef;border-radius:3px;overflow:hidden}
.bar-fill{height:100%;background:#0ba85c;border-radius:3px;transition:width .3s}
.bar-fill-warn{height:100%;background:#f5ad03;border-radius:3px;transition:width .3s}

/* test list */
.test-list{background:#fff;border:1px solid #e6ebef;border-radius:10px;overflow:hidden}
.test-list table{width:100%;border-collapse:collapse}
.test-list th{padding:12px 16px;text-align:left;font-weight:600;color:#656e83;font-size:11px;text-transform:uppercase;letter-spacing:0.04em;border-bottom:1px solid #e6ebef;background:#f4f6f8}
.test-list td{padding:12px 16px;border-bottom:1px solid #f4f6f8;font-size:13px}
.test-list tr:last-child td{border-bottom:none}
.test-list tr{cursor:pointer;transition:background .1s}
.test-list tr:hover{background:#f8f9fb}
.test-list tr.row-fail{background:#fff5f5}
.test-list tr.row-fail:hover{background:#fee8e7}
.test-name{font-weight:500;word-break:break-word;color:#181a21}
.detail-row td{padding:0 16px 16px;background:#f8f9fb;border-bottom:1px solid #e6ebef}
.detail-row .error-block{margin-bottom:0}
.chevron{width:20px;color:#ccd2db;text-align:right}
tr.active .chevron svg{transform:rotate(90deg)}

/* badges */
.badge{display:inline-block;padding:2px 8px;border-radius:4px;font-size:11px;font-weight:600;letter-spacing:0.03em}
.badge-green{background:#e2fdf0;color:#0ba85c;border:1px solid #a2f8ce}
.badge-red{background:#fee8e7;color:#f44336;border:1px solid #f9948f}
.badge-gray{background:#f4f6f8;color:#888e9e;border:1px solid #e6ebef}

/* utilities */
.text-muted{color:#888e9e}
.text-green{color:#0ba85c}
.fail{color:#f44336}

@media(max-width:600px){
  body{padding:16px 12px}
  .summary{flex-wrap:wrap;gap:6px}
  .stat{min-width:calc(33% - 6px);padding:14px 8px}
  .stat .val{font-size:24px}
}
</style>
</head>
<body>
<div class="wrap">

<div class="hdr">
  <div style="display:flex;align-items:center;justify-content:space-between">
    <h1>Lebane E2E</h1>
    <span class="run-badge ${failed > 0 ? 'fail' : 'ok'}">${failed > 0 ? 'Fallos detectados' : 'Todo correcto'}</span>
  </div>
  <div class="hdr-row">
    <div class="meta">
      <span>${now}</span>
      <span>${total} pruebas</span>
      <span>${totalTime}s</span>
    </div>
  </div>
</div>

<div class="summary">
  <div class="stat pass"><div class="val">${passed}</div><div class="lbl">Exitosas</div></div>
  <div class="stat fail"><div class="val">${failed}</div><div class="lbl">Fallidas</div></div>
  <div class="stat rate"><div class="val">${passRate}%</div><div class="lbl">Aprobacion</div></div>
</div>

${failed > 0 ? `<div class="failures"><div style="font-size:13px;font-weight:600;text-transform:uppercase;letter-spacing:0.04em;color:#888e9e;margin-bottom:10px">Fallos (${failed})</div>${failureCards}</div>` : ''}

<div class="hist-wrap">
  <button class="hist-toggle" onclick="toggleHistory()">
    <span>Historial de ejecuciones (${trimmed.length})</span>
    <svg class="hist-arrow" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="6 9 12 15 18 9"/></svg>
  </button>
  <div class="hist-content" id="histContent">
    <table class="hist-tbl">
      <thead><tr><th>#</th><th>Fecha</th><th>Total</th><th>Exitosas</th><th>Fallidas</th><th>Tasa</th></tr></thead>
      <tbody>${historyRows}</tbody>
    </table>
  </div>
</div>

<div>
  <div style="font-size:13px;font-weight:600;text-transform:uppercase;letter-spacing:0.04em;color:#888e9e;margin-bottom:10px">Detalle de pruebas</div>
  <div class="test-list">
    <table>
      <thead><tr><th>Prueba</th><th style="text-align:right">Duracion</th><th style="text-align:right">Estado</th><th></th></tr></thead>
      <tbody>${testRows}</tbody>
    </table>
  </div>
</div>

</div>

<script>
function toggleDetail(id) {
  var el = document.getElementById('detail-' + id);
  if (el) el.style.display = (el.style.display === 'none' || el.style.display === '') ? 'table-row' : 'none';
}
function toggleHistory() {
  var content = document.getElementById('histContent');
  var btn = document.querySelector('.hist-toggle');
  content.classList.toggle('open');
  btn.classList.toggle('open');
}
</script>
</body>
</html>`;

  fs.writeFileSync(REPORT_FILE, html, 'utf-8');
  console.log(`Reporte generado: ${REPORT_FILE}`);
  console.log(`  Pruebas: ${total} | ✅ ${passed} | ❌ ${failed} | ⏭️ ${entry.skipped}`);
  console.log(`  Historial: ${trimmed.length} ejecuciones`);
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

generateReport();
