const { chromium } = require('playwright-core');
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');

const root = 'http://127.0.0.1:4200';
const emulator = 'http://127.0.0.1:9099';

async function account(action, body) {
  const res = await fetch(
    emulator + '/identitytoolkit.googleapis.com/v1/accounts:' + action + '?key=demo-cala',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer owner' },
      body: JSON.stringify(body),
    },
  );
  assert.equal(res.status, 200);
  return res.json();
}

async function run() {
  const credentials = { email: randomUUID() + '@example.test', password: randomUUID() };
  const { localId } = await account('signUp', credentials);
  await account('update', { localId, emailVerified: true });
  const browser = await chromium.launch({ channel: 'chrome' });
  try {
    const context = await browser.newContext({ viewport: { width: 1366, height: 900 } });
    context.setDefaultTimeout(12000);
    const submissions = [];
    await context.route('**/*', route => {
      const url = new URL(route.request().url());
      if ([root, emulator].includes(url.origin)) return route.continue();
      if (url.pathname === '/flightInfoChallenge') {
        submissions.push(route.request().postDataJSON().flightNumber);
        return route.fulfill({ json: true, headers: { 'Access-Control-Allow-Origin': '*' } });
      }
      return route.abort();
    });
    const form = await context.newPage();
    async function login() {
      await form.fill('#email', credentials.email);
      await form.fill('#password', credentials.password);
      await form.getByRole('button', { name: 'Sign in', exact: true }).click();
      await form.locator('#profile').or(form.locator('form [role=alert]')).waitFor();
      assert.deepEqual(await form.locator('form [role=alert]').allTextContents(), []);
      await form.waitForURL(root + '/');
    }
    await form.goto(root + '/login');
    await login();
    const list = await context.newPage();
    await list.setViewportSize({ width: 390, height: 844 });
    await list.goto(root + '/itineraries');
    await list.getByRole('heading', { name: 'List of itineraries' }).waitFor();
    await form.goto(root + '/flight');
    await form.selectOption('#airline', { label: 'Air Canada' });
    await form.fill('#flightNumber', '12AB');
    await form.locator('#flightNumber').blur();
    await form.getByText(/Enter 1–4 digits/).waitFor();
    const comment = 'Please meet us outside.';
    await form.fill('#notes', comment);
    async function language(page, option) {
      await page.click('#language');
      await page.getByRole('button', { name: option }).click();
    }
    await language(list, /Español/);
    await form.locator('html[lang="es"] #flightNumber-error').waitFor();
    await form.getByText(/Ingresa de 1 a 4 dígitos/).waitFor();
    await form.getByRole('button', { name: /Hola, soy Mochi/ }).waitFor();
    assert.equal(await form.inputValue('#flightNumber'), '12AB');
    assert.equal(await form.inputValue('#notes'), comment);
    assert.equal(await form.locator('#carrier-code').innerText(), 'AC');
    await language(form, /English/);
    await list.getByRole('heading', { name: 'List of itineraries' }).waitFor();
    assert.equal(await list.locator('html').getAttribute('lang'), 'en');
    await form.fill('#flightNumber', '204A');
    await form.fill('#arrivalDate', '2099-03-10');
    await form.fill('#arrivalTime', '16:20');
    await form.getByRole('button', { name: 'Submit flight details' }).click();
    await form.locator('#receipt-title').waitFor();
    assert.deepEqual(submissions, ['AC 204A']);
    const flight = list.getByText('AC 204A', { exact: true }).filter({ visible: true });
    await flight.waitFor();
    await language(form, /Español/);
    await list.getByRole('heading', { name: 'Lista de itinerarios' }).waitFor();
    await list.locator('article time').filter({ hasText: /marzo/ }).waitFor();
    assert.equal(await list.locator('article .comment').innerText(), comment);
    await list.reload();
    await list.getByRole('heading', { name: 'Lista de itinerarios' }).waitFor();
    await language(list, /English/);
    await form.locator('html[lang="en"] #profile').waitFor();
    await flight.waitFor();
    await form.click('#profile');
    await form.getByRole('button', { name: 'Sign out' }).click();
    await Promise.all([form.waitForURL(root + '/login'), list.waitForURL(root + '/login')]);
    for (const page of [form, list]) {
      await page.locator('#email').waitFor();
      assert.equal(await page.evaluate(uid => localStorage.getItem('cala.arrivals.' + uid), localId), null);
    }
    // Reopen a protected URL to verify sign-out survives a fresh document.
    await form.goto(root + '/itineraries');
    await form.waitForURL(root + '/login');
    await login();
    await form.goto(root + '/itineraries');
    await form.getByRole('heading', { name: 'List of itineraries' }).waitFor();
    assert.equal(await form.getByText('AC 204A', { exact: true }).count(), 0);

    // The same sign-in page must enforce the server-issued demo role on direct links.
    await form.goto(root + '/admin/dashboard');
    await form.waitForURL(root + '/');
    await form.click('#profile');
    await form.getByRole('button', { name: 'Sign out' }).click();
    await form.waitForURL(root + '/login');
    await form.goto(root + '/admin/guests');
    await form.waitForURL(root + '/login');
    const staff = { email: randomUUID() + '@example.test', password: randomUUID() };
    const created = await account('signUp', staff);
    await account('update', {
      localId: created.localId, customAttributes: JSON.stringify({ calaDemoAdmin: true }),
    });
    await form.fill('#email', staff.email);
    await form.fill('#password', staff.password);
    await form.getByRole('button', { name: 'Sign in', exact: true }).click();
    await form.waitForURL(root + '/admin/dashboard');
    await form.getByRole('heading', { name: 'Welcome, Admin!', exact: true }).waitFor();
    await form.getByText('Cala Resort · Operations Dashboard').waitFor();
    await form.getByText('Demo environment · Sample data').waitFor();
    await form.locator('.metrics a').first().waitFor();
    assert.equal(await form.locator('.metrics a').count(), 4);
    assert.equal(await form.locator('header a[href="/flight"], header a[href="/itineraries"]').count(), 0);
    await form.getByRole('link', { name: /Delayed flights/ }).click();
    const search = form.getByRole('searchbox');
    await search.fill('UA785');
    const maya = form.locator('.person').filter({ hasText: 'Maya' });
    await maya.click();
    await form.locator('dialog[open]').getByText(/wheelchair/).waitFor();
    await form.keyboard.press('Escape');
    await form.locator('dialog[open]').waitFor({ state: 'hidden' });
    assert.equal(await search.inputValue(), 'UA785');
    await form.getByRole('link', { name: 'Guests', exact: true }).click();
    await form.locator('.directory a').first().waitFor();
    assert.equal(await form.locator('.directory a').count(), 4);
    await form.locator('.directory a').filter({ hasText: 'Maya' }).click();
    await form.locator('.line').first().click();
    await form.getByRole('button', { name: 'Close details' }).click();
    await form.setViewportSize({ width: 390, height: 844 });
    await form.getByRole('link', { name: 'Transportation', exact: true }).click();
    await maya.click();
    await form.locator('dialog fieldset select').last().selectOption('Rosa');
    await form.keyboard.press('Escape');
    await form.locator('.launch').click();
    await form.locator('.assistant').getByText('Show delayed flights').click();
    await form.locator('.assistant button').filter({ hasText: 'Maya' }).click();
    await form.locator('dialog[open] dd').filter({ hasText: 'Rosa' }).waitFor();
    assert.equal(await form.getByRole('combobox', { name: 'Flight status' }).inputValue(), 'delayed');
    assert.equal(await form.getByRole('combobox', { name: 'Driver' }).inputValue(), 'Rosa');
    assert.deepEqual(submissions, ['AC 204A']);
  } finally {
    await browser.close();
  }
}

run().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
