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

// Uzun sayfanın tamamı, taşma ve ritmi kontrol etmek için.
await page.goto(`${base}/`, { waitUntil: 'networkidle' });
await page.waitForTimeout(400);
await page.screenshot({ path: `${out}/07-home-full.png`, fullPage: true });

console.log('screenshots ready');
await browser.close();
