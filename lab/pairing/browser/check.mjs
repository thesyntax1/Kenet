// Browser test only. Launch an isolated copy of the real loopback CLI. Never
// accept a URL, reuse a running preview, or send decisions to another session.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { appendFileSync, mkdirSync, mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { createInterface } from 'node:readline';
import { isDeepStrictEqual } from 'node:util';
import { chromium } from 'playwright-core';

const windows = process.platform === 'win32';
const evidence = process.env.KENET_LAB_SCREENSHOTS;
const desktop = { width: 1280, height: 830 };
const mobile = { width: 390, height: 844 };
let stage = 'Başlangıç';

async function exercise(browser, origin) {
  const context = await browser.newContext({ viewport: desktop, locale: 'tr-TR', serviceWorkers: 'block' });
  context.setDefaultTimeout(20_000);
  const expected = [], requests = [];
  let external = false, scriptError = false;
  context.on('page', page => page.on('pageerror', () => { scriptError = true; }));
  await context.route('**/*', route => {
    if (new URL(route.request().url()).origin === origin) return route.continue();
    external = true;
    return route.abort();
  });
  context.on('request', req => {
    const path = new URL(req.url()).pathname;
    if (path.startsWith('/api/')) requests.push(`${req.method()} ${path.slice(5)}`);
  });
  const page = await context.newPage();
  const button = name => page.getByRole('button', { name, exact: true });
  const text = id => page.locator('#' + id).innerText();
  const state = (phase, timeout) => page.locator(`body[data-phase="${phase}"]`).waitFor({ timeout });
  const network = (...actions) => assert.deepEqual(requests.splice(0), actions);
  async function capture(name) {
    await page.evaluate(() => document.fonts.ready);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    if (evidence) await page.screenshot({ path: join(evidence, name + '.png'), fullPage: true, animations: 'disabled' });
  }
  async function record(status, reference) {
    const shown = await text('reference');
    assert.match(shown, /^#[A-F0-9]{8}$/);
    if (reference) assert.equal(shown, reference);
    const approved = status === 'verified';
    const entry = { trial: expected.length + 1, status, approved, reference: shown.slice(1) };
    if (approved) {
      assert.match(await text('headline'), /^[1-9][0-9]? açık görev$/);
      entry.openTasks = Number(await page.locator('#headline strong').innerText());
      assert.equal(await text('progress'), '4 / 4');
    } else assert.equal(await page.locator('#headline strong').count(), 0);
    expected.push(entry);
  }

  stage = 'Başlangıç ve gönderilmeyen taslak';
  await page.goto(origin);
  await button('İsteği hazırla').waitFor();
  assert.equal(await text('badge'), 'İzin kapalı');
  await button('Taslağı gör').click();
  const draft = new URL(await page.locator('#draft a').getAttribute('href'));
  assert.equal(draft.protocol, 'mailto:');
  assert.equal(draft.pathname, 'privacy@arena.ai');
  assert.equal(draft.searchParams.get('body').replaceAll('\r\n', '\n'), await page.locator('#mail-body').textContent());
  await page.keyboard.press('Escape'); // Do not open a mail client.
  network();

  stage = 'Geciken hazırlık yanıtı sırasında iptal';
  // Keep the browser on its cancellable preparing screen until the real
  // server has accepted the cancellation. No races against a fast machine.
  const startURL = origin + '/api/istek';
  await page.route(startURL, async route => {
    try {
      const response = await route.fetch({ maxRedirects: 0 });
      assert.equal(response.status(), 200);
      await button('İptal et').click();
      await state('cancelled');
      await route.fulfill({ response });
    } catch { await route.abort(); }
  }, { times: 1 });
  const [late] = await Promise.all([page.waitForResponse(startURL), button('İsteği hazırla').click()]);
  assert.equal(await late.finished(), null);
  await state('cancelled');
  await record('cancelled');
  network('POST istek', 'POST iptal');
  await capture('01-iptal');

  stage = 'İkinci sekme ve ret';
  await button('Yeni prova').click();
  await page.setViewportSize(mobile);
  await button('İsteği hazırla').dblclick();
  await state('waiting');
  const first = await text('reference');
  const other = await context.newPage();
  await other.goto(origin);
  await other.locator('#prepare').click();
  await other.locator('body[data-phase="busy"]').waitFor();
  assert.equal(await other.locator('#reference').innerText(), '');
  await other.close();
  await button('Reddet').click();
  await state('declined');
  await record('declined', first);
  network('POST istek', 'POST istek', 'POST reddet');
  await capture('02-ret');

  stage = 'Onaysız gerçek süre sonu';
  await button('Yeni prova').click();
  await page.setViewportSize(desktop);
  await button('İsteği hazırla').click();
  await state('waiting');
  const unanswered = await text('reference');
  const started = performance.now();
  await state('expired', 80_000);
  assert.ok(performance.now() - started >= 57_000);
  await record('expired', unanswered);
  assert.equal(requests.shift(), 'POST istek');
  assert.ok(requests.length && requests.splice(0).every(action => action === 'GET durum'));
  await capture('03-sure-sonu');

  stage = 'Çift tıklama, kayıp yanıt ve durum sorgusu';
  await button('Yeni prova').click();
  await button('İsteği hazırla').click();
  await state('waiting');
  const reference = await text('reference');
  await page.locator('#approve:enabled').waitFor();
  await capture('04-onay-bekliyor');
  let delivered;
  await page.route(origin + '/api/onay', async route => {
    try {
      const response = await route.fetch({ maxRedirects: 0 });
      if (response.ok()) delivered = await response.json();
    } catch { delivered = undefined; }
    await route.abort(); // The read has finished. Drop only its HTTP reply.
  }, { times: 1 });
  await button('Bir kez izin ver').dblclick();
  await state('lost');
  assert.equal(delivered?.status, 'verified');
  assert.equal(await page.locator('#headline strong').count(), 0);
  await capture('05-yanit-kaybi');
  await button('Durumu kontrol et').click();
  await state('verified');
  await record('verified', reference);
  const { trial, ...verified } = expected.at(-1);
  assert.ok(isDeepStrictEqual(verified, delivered));
  network('POST istek', 'POST onay', 'GET durum');
  await capture('06-dogrulandi');

  stage = 'Sekme geçmişi ve gizlilik';
  await button('İşlem geçmişi').click();
  assert.deepEqual(await page.locator('#events code').allTextContents(), expected.map(r => '#' + r.reference).reverse());
  assert.doesNotMatch(await text('events'), /açık görev/);
  await capture('07-gecmis');
  await page.reload();
  await state('ready');
  assert.equal(await page.locator('#events li').count(), 0);
  assert.equal(await page.evaluate(() => localStorage.length + sessionStorage.length), 0);
  await context.close();
  network();
  assert.ok(!scriptError && !external);
  return expected;
}

async function check() {
  if (evidence) mkdirSync(evidence);
  const temp = mkdtempSync(join(tmpdir(), 'kenet-lab-'));
  const env = { PATH: dirname(process.execPath), TEMP: temp, TMP: temp, TMPDIR: temp, PORT: '0' };
  if (windows) Object.assign(env, { SystemRoot: process.env.SystemRoot, WINDIR: process.env.WINDIR });
  const server = spawn(process.execPath, [join(import.meta.dirname, '../serve.mjs')], {
    cwd: temp, env, stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true
  });
  const closed = once(server, 'close');
  const terminal = createInterface({ input: server.stdout });
  const lines = [];
  terminal.on('line', line => lines.push(line));
  let browser, expected, version, diagnostics = false;
  server.stderr.on('data', () => { diagnostics = true; });
  try {
    try {
      const [start] = await Promise.race([
        once(terminal, 'line', { signal: AbortSignal.timeout(15_000) }),
        closed.then(() => { throw Error('Yerel panel açılamadı.'); })
      ]);
      const match = /^Kenet · İzin provası · Yerel · Port (\d+)$/.exec(start);
      assert.ok(match);
      stage = 'Tarayıcı açılışı';
      browser = await chromium.launch(windows ? { channel: 'msedge' } : { executablePath: process.env.KENET_CHROMIUM });
      version = browser.version();
      assert.match(version, /^\d+(?:\.\d+){3}$/);
      expected = await exercise(browser, 'http://127.0.0.1:' + match[1]);
      stage = 'Geçici dosyaların temizlenmesi';
      assert.deepEqual(readdirSync(temp), []);
    } finally {
      server.kill();
      await Promise.all([closed, browser?.close()]);
    }
    stage = 'Tarayıcı ile terminalin eşleşmesi';
    assert.equal(diagnostics, false);
    assert.equal(lines.length, expected.length + 1);
    const prefix = 'Kenet · Atlas · ';
    for (const [index, line] of lines.slice(1).entries()) {
      assert.ok(line.startsWith(prefix) && isDeepStrictEqual(JSON.parse(line.slice(prefix.length)), expected[index]));
    }
    return { version, ...expected.at(-1) };
  } finally { rmSync(temp, { recursive: true, force: true, maxRetries: 3 }); }
}

try {
  const { version, reference, openTasks } = await check();
  console.log(`Kenet Lab · Otomatik prova · ${version} · Atlas #${reference} · ${openTasks} açık görev (sentetik)`);
  if (process.env.GITHUB_ACTIONS === 'true') {
    assert.ok(windows && evidence);
    appendFileSync(process.env.GITHUB_OUTPUT, `edge=${version}\nreference=${reference}\nopen_tasks=${openTasks}\n`);
  }
} catch (error) {
  if (process.env.GITHUB_ACTIONS !== 'true') throw error;
  // No raw browser logs, request headers, clipboard, IPC or server output in CI.
  const line = /check\.mjs:(\d+):/.exec(error.stack)?.[1] ?? '1';
  console.error(`::error file=lab/pairing/browser/check.mjs,line=${line}::Kenet Lab · ${stage} sınaması geçmedi.`);
  process.exitCode = 1;
}
