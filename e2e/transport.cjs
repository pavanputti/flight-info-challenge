const { chromium } = require('playwright-core');
const assert = require('node:assert/strict');
const { mkdirSync } = require('node:fs');

// Use only the built app and fictional data. No Firebase login is required.
async function run() {
  const browser = await chromium.launch({ channel: 'chrome' });
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    reducedMotion: 'reduce',
  });
  context.setDefaultTimeout(10000);
  const root = 'http://127.0.0.1:4200';
  const submissions = [];
  await context.route('**/*', (route) => {
    const url = route.request().url();
    if (url.includes('flightInfoChallenge')) submissions.push(url);
    return url.startsWith(root + '/') ? route.continue() : route.abort();
  });
  const click = (page, name) =>
    page.getByRole('button', { name, exact: true }).click();
  const check = (page, text) =>
    page.locator('.detail').getByText(text, { exact: false }).first().waitFor();
  const capture = async (page, name) => {
    await page.bringToFront();
    assert.ok(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    await page.screenshot({
      path: 'views/' + name + '.png',
      fullPage: true,
      timeout: 30000,
    });
  };
  mkdirSync('views', { recursive: true });
  try {
    const home = await context.newPage();
    await home.goto(root);
    async function open(page, selector) {
      const next = context.waitForEvent('page');
      await page.locator(selector).click();
      return next;
    }
    await home.locator('footer').waitFor();
    assert.equal(await home.locator('footer a[href="/transport"]').count(), 0);
    const driver = await context.newPage();
    await driver.emulateMedia({ colorScheme: 'dark' });
    await driver.goto(root + '/transport');
    const guest = await open(driver, 'a.open');
    await check(driver, 'Alex Rivera');
    await driver.locator('.sim[open]').waitFor();
    await capture(driver, 'driver');
    await check(guest, 'Alex Rivera');
    assert.equal(
      await guest.locator('.detail').getByText('45 min delay').count(),
      0,
    );
    await guest.locator('.sim[open]').waitFor();
    await guest.locator('summary').click();
    assert.equal(await guest.locator('.sim[open]').count(), 0);
    await guest.locator('summary').click();
    await click(guest, '45 min delay');
    await check(driver, /3:40\s*PM/);
    await driver
      .locator('.bell')
      .filter({ hasText: /Alerts\s*1/ })
      .click();
    await driver
      .locator('#alerts')
      .getByText(/2:55\s*PM/)
      .first()
      .waitFor();
    assert.equal(await driver.locator('audio, .delay-sound').count(), 0);
    await capture(driver, 'driver-alert');
    const scheme = (page) =>
      page.locator('body').evaluate((el) => getComputedStyle(el).colorScheme);
    const choose = async (page, label) => {
      await page.locator('#appearance').click();
      await page.locator('.themes button').filter({ hasText: label }).click();
    };
    assert.equal(await scheme(driver), 'light');
    await choose(driver, 'System');
    assert.equal(await scheme(driver), 'dark');
    await driver.emulateMedia({ colorScheme: 'light' });
    assert.equal(await scheme(driver), 'light');
    await choose(driver, 'Dark');
    assert.equal(await scheme(driver), 'dark');
    await guest.waitForFunction(
      () => getComputedStyle(document.body).colorScheme === 'dark',
    );
    await capture(driver, 'driver-dark');
    await click(driver, 'Acknowledge · AA 204');
    await driver
      .locator('.bell')
      .filter({ hasText: /Alerts\s*0/ })
      .click();
    await click(guest, '20 min early');
    await check(driver, /2:35\s*PM/);
    await click(guest, 'Landed');
    await check(driver, 'Landed');
    await click(guest, 'On time');
    await check(driver, 'On time');
    await click(driver, 'Start drive');
    await check(guest, 'Driver en route');
    await click(guest, 'I missed my flight');
    await click(guest, 'I’ll update later');
    await check(guest, 'Pickup remains on hold');
    await check(driver, 'On hold');
    assert.equal(await driver.locator('.detail button').count(), 0);
    await click(guest, 'Use replacement flight DL 618');
    await check(driver, 'DL 618');
    for (const name of [
      'Start drive',
      'Arrived at airport',
      'Guest picked up',
      'Dropped off at Cala',
    ]) {
      await click(driver, name);
    }
    await check(guest, 'Trip complete');
    await click(guest, '+ Add sample itinerary');
    await check(driver, 'Jamie Lee');
    await click(guest, 'Diverted');
    await check(driver, 'Diverted');
    await click(guest, 'Cancelled');
    await check(driver, 'Cancelled');
    await click(driver, 'Reset demo');
    await click(driver, 'Reset both views');
    await check(guest, 'Alex Rivera');
    await guest.setViewportSize({ width: 390, height: 844 });
    await capture(guest, 'guest-dark-mobile');
    await guest.reload();
    await check(guest, 'Alex Rivera');
    assert.equal(await scheme(guest), 'dark');
    await guest.emulateMedia({ colorScheme: 'dark' });
    await choose(guest, 'Light');
    assert.equal(await scheme(guest), 'light');
    await guest.emulateMedia({ colorScheme: 'light' });
    await choose(guest, 'System');
    await capture(guest, 'guest-mobile');
    await guest.locator('.layout select').selectOption('1');
    await check(guest, 'Maya Chen');
    await guest.locator('.switch a').first().click();
    await check(guest, 'Maya Chen');
    await guest.setViewportSize({ width: 320, height: 700 });
    await capture(guest, 'driver-mobile');
    await guest.locator('#language').click();
    await guest.locator('button[lang="es"]').click();
    await choose(guest, 'Oscuro');
    await guest.locator('#appearance').focus();
    await guest.keyboard.press('Enter');
    await guest.locator('.themes').waitFor();
    await capture(guest, 'appearance-es');
    await guest.keyboard.press('Escape');
    assert.ok(
      await guest
        .locator('#appearance')
        .evaluate((el) => el === document.activeElement),
    );
    await guest.locator('#language').click();
    await guest.locator('button[lang="en"]').click();
    await guest.goto(root + '/login');
    await guest.locator('input[type="password"]').first().waitFor();
    await capture(guest, 'login-dark-narrow');
    await guest.setViewportSize({ width: 390, height: 844 });
    await capture(guest, 'login-dark-mobile');
    await guest.setViewportSize({ width: 1440, height: 900 });
    await capture(guest, 'login-dark');
    assert.deepEqual(submissions, []);
    console.log('Two-tab pickup demo passed');
  } catch (error) {
    await Promise.all(
      context
        .pages()
        .map((p, i) =>
          p.screenshot({ path: 'views/error-' + i + '.png', fullPage: true }),
        ),
    );
    throw error;
  } finally {
    await browser.close();
  }
}
run().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
