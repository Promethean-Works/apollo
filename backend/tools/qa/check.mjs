// QA harness: loads a served page in a headless browser, drives it, captures
// screenshots + report.json under qa/out/<label>/. Modelled on the kayak game's
// qa/qa-check.mjs (apollo has nothing equivalent yet).
//
// usage:
//   node check.mjs <url> <label> [--quick]
//
//   url        page to load (e.g. http://127.0.0.1:4851/ or a built game index)
//   label      short name for qa/out/<label>/
//   --quick    shorter hold times (faster smoke check)
//
// Writes qa/out/<label>/report.json and one PNG per shot. Exits 0 when the
// page loads and every asserted test passes, 1 otherwise.
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';

const [url, label] = process.argv.slice(2);
const quick = process.argv.includes('--quick');

if (!url || !label) {
  console.error('usage: node check.mjs <url> <label> [--quick]');
  process.exit(2);
}

const safeLabel = label.replace(/[^\w.-]/g, '_');
const outDir = path.resolve(`qa/out/${safeLabel}`);
fs.mkdirSync(outDir, { recursive: true });

const report = {
  label, url, ready: false, readyMs: null,
  console: [], pageErrors: [], failedRequests: [], tests: [], shots: [],
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const browser = await chromium.launch({
  headless: true,
  args: ['--ignore-gpu-blocklist', '--enable-gpu'],
});
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });

page.on('console', (m) => {
  if (report.console.length < 200)
    report.console.push(`[${m.type()}] ${m.text()}`.slice(0, 400));
});
page.on('pageerror', (e) => {
  report.pageErrors.push(String(e.stack || e).slice(0, 1200));
});
page.on('response', (r) => {
  if (r.status() >= 400) report.failedRequests.push(`${r.status()} ${r.url()}`);
});

const state = () =>
  page
    .evaluate(() => {
      const k = window.__kayak;
      if (!k) return null;
      return JSON.parse(JSON.stringify(typeof k === 'function' ? k() : k));
    })
    .catch((e) => ({ error: String(e) }));

const shot = async (name, note) => {
  const f = path.join(outDir, `${name}.png`);
  await page.screenshot({ path: f });
  report.shots.push({ file: path.relative(process.cwd(), f), note });
};

const hold = async (key, ms) => {
  await page.keyboard.down(key);
  await sleep(ms);
  await page.keyboard.up(key);
};

const test = (name, before, after, pass, detail) =>
  report.tests.push({ name, pass, detail, before, after });

let fps = [];
try {
  const t0 = Date.now();
  await page.goto(url, { waitUntil: 'load', timeout: 60000 });
  report.ready = await page
    .waitForFunction(() => window.__ready === true, null, { timeout: 90000 })
    .then(() => true, () => false);
  report.readyMs = Date.now() - t0;
  await sleep(1500);
  report.stateAfterLoad = await page
    .evaluate(() => (window.__kayak ? window.__kayak.state : null))
    .catch(() => null);
  await shot('01-load', 'page loaded');

  // em dash sweep across UI text surfaces, like the kayak game's QA.
  const emTexts = [];
  const grabText = async (tag) => {
    emTexts.push([
      tag,
      await page.evaluate(() => document.body.innerText + '\n' + document.title).catch(() => ''),
    ]);
  };
  await grabText('title');
  await page.mouse.click(640, 360).catch(() => {});
  await sleep(500);
  report.stateAfterClick = await page
    .evaluate(() => (window.__kayak ? window.__kayak.state : null))
    .catch(() => null);
  await shot('02-click', 'after first click');
  const emBad = emTexts.filter(([, t]) => t.includes('—'));
  test('no em dashes in UI text', emTexts.map((e) => e[0]), emBad.map((e) => e[0]), emBad.length === 0, emBad.length ? `em dash in: ${emBad.map((e) => e[0]).join(', ')}` : 'clean');

  // Movement smoke test only if __kayak exposes state (a game page).
  const a = await state();
  if (a && !a.error) {
    await hold('w', quick ? 4000 : 8000);
    const b = await state();
    const moved = Math.hypot(b.position.x - a.position.x, b.position.z - a.position.z);
    test('W moves forward', a, b, moved > 2, `moved ${moved.toFixed(2)} m`);
    await shot('03-move', 'after holding W');

    for (let i = 0; i < 4; i++) { await hold('a', 250); await sleep(900); }
    const c = await state();
    const dl = c.heading - b.heading;
    test('A turns', b, c, Math.abs(dl) > 0.1, `heading change ${dl.toFixed(3)} rad`);
  }

  for (let i = 0; i < 5; i++) {
    await sleep(1000);
    const s = await state();
    if (s?.fps) fps.push(s.fps);
  }
  report.fps = fps;
  report.finalState = await state();
} catch (e) {
  report.fatal = String(e.stack || e);
} finally {
  await browser.close();
  fs.writeFileSync(path.join(outDir, 'report.json'), JSON.stringify(report, null, 2) + '\n');
  const passed = report.tests.every((t) => t.pass) && !report.fatal && report.pageErrors.length === 0;
  console.log(`QA ${label}: ${report.tests.length} tests, ${report.tests.filter((t) => t.pass).length} passed, fps ${JSON.stringify(fps)}`);
  process.exit(passed ? 0 : 1);
}
