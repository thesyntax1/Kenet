import { chromium } from 'playwright';
import { mkdir } from 'node:fs/promises';

const base = process.env.PREVIEW_URL ?? 'http://127.0.0.1:4173';
const out = 'ui-preview';
await mkdir(out, { recursive: true });

const browser = await chromium.launch();
const context = await browser.newContext({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 1,
  isMobile: true,
  hasTouch: true,
  colorScheme: 'dark',
  locale: 'tr-TR',
});
const page = await context.newPage();
const shot = async (name) => {
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(450);
  await page.screenshot({ path: `${out}/${name}.png`, fullPage: false });
};

await page.goto(base, { waitUntil: 'networkidle' });
await page.waitForTimeout(700);
await shot('01-onboarding');

// Onboarding akışını gerçek kullanıcı gibi tamamla.
for (let i = 0; i < 2; i += 1) {
  await page.getByRole('button', { name: 'Devam' }).click();
  await page.waitForTimeout(200);
}
await page.getByRole('button', { name: 'Başlayalım' }).click();
await page.getByLabel('İsim ya da takma ad').fill('Deniz');
await page.getByRole('button', { name: 'Devam' }).click();
await page.getByRole('button', { name: /Sosyal Cesaret/ }).click();
await page.getByRole('button', { name: 'Devam' }).click();
await page.getByRole('button', { name: /Dengeli/ }).click();
await page.getByRole('button', { name: 'Devam' }).click();
await page.waitForTimeout(250);
await shot('02-onboarding-final');
await page.getByRole('button', { name: 'İlk kutumu aç' }).click();
await page.waitForTimeout(4200);
await shot('03-task');
await page.locator('.task-journal__summary').click();
await page.waitForTimeout(350);
await shot('08-task-journal');

await page.goto(`${base}/`, { waitUntil: 'networkidle' });
await page.waitForTimeout(500);
await shot('04-home');
await page.locator('.more-tools__summary').click();
await page.waitForTimeout(350);
await shot('09-home-tools');

await page.goto(`${base}/koleksiyon`, { waitUntil: 'networkidle' });
await page.waitForTimeout(500);
await shot('05-collection');

await page.goto(`${base}/profil`, { waitUntil: 'networkidle' });
await page.waitForTimeout(500);
await shot('06-profile');

for (const [route, name] of [
  ['/kesfet', '10-explore'],
  ['/hikaye', '11-story'],
  ['/kitap', '12-book'],
  ['/ayarlar', '13-settings'],
  ['/muze', '14-museum'],
  ['/ozet', '15-summary'],
]) {
  await page.goto(`${base}${route}`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(450);
  await shot(name);
}

// Açılmamış kutu: CTA ve hero'nun ilk bakıştaki dengesi.
await page.goto(`${base}/`, { waitUntil: 'networkidle' });
await page.evaluate(() => {
  const raw = localStorage.getItem('kutucuk-state-v1');
  if (!raw) return;
  const parsed = JSON.parse(raw);
  const state = parsed.state ?? parsed;
  const days = Object.keys(state.days ?? {}).sort();
  const today = days[days.length - 1];
  if (today && state.days[today]) {
    state.days[today].status = 'yeni';
    delete state.days[today].openedAt;
  }
  localStorage.setItem('kutucuk-state-v1', JSON.stringify(parsed));
});
await page.reload({ waitUntil: 'networkidle' });
await page.waitForTimeout(500);
await shot('16-home-unopened');

// Masaüstü çerçevesi.
const savedState = await context.storageState();
const desktop = await browser.newContext({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 1, colorScheme: 'dark', locale: 'tr-TR', storageState: savedState });
const desktopPage = await desktop.newPage();
await desktopPage.goto(`${base}/`, { waitUntil: 'networkidle' });
await desktopPage.evaluate(() => document.fonts.ready);
await desktopPage.waitForTimeout(500);
await desktopPage.screenshot({ path: `${out}/17-desktop-home.png`, fullPage: false });
await desktop.close();

// Kutlama anı.
await page.goto(`${base}/gorev`, { waitUntil: 'networkidle' });
await page.waitForTimeout(500);
const done = page.getByRole('button', { name: /Yaptım/ });
if (await done.count()) {
  await done.first().click();
  await page.waitForTimeout(900);
  await shot('18-celebration');
}

// Uzun sayfanın tamamı, taşma ve ritmi kontrol etmek için.
await page.goto(`${base}/`, { waitUntil: 'networkidle' });
await page.waitForTimeout(400);
await page.screenshot({ path: `${out}/07-home-full.png`, fullPage: true });

console.log('screenshots ready');
await browser.close();
