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
    await form.fill('#flightNumber', '204A');
    await form.fill('#arrivalDate', '2099-03-10');
    await form.fill('#arrivalTime', '16:20');
    await form.getByRole('button', { name: 'Submit flight details' }).click();
    await form.locator('#receipt-title').waitFor();
    assert.deepEqual(submissions, ['AC 204A']);
    const flight = list.getByText('AC 204A', { exact: true }).filter({ visible: true });
    await flight.waitFor();
    await list.reload();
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
  } finally {
    await browser.close();
  }
}

run().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
