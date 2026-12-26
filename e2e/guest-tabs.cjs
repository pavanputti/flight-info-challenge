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
  await account('update', { localId, emailVerified: true, displayName: 'Alex' });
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
      await form.getByRole('heading', { name: 'Welcome, Alex!' }).waitFor();
    }
    await form.goto(root + '/login');
    async function capture(name) {
      await form.bringToFront();
      for (const width of [1366, 390]) {
        await form.setViewportSize({width, height: 900});
        await form.evaluate(() => document.fonts.ready);
        assert.equal(await form.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, name + width);
        await form.screenshot({timeout:30000, animations:'disabled', path: 'views/monster-' + name + '-' + width + '.png'});
      }
      await form.setViewportSize({width:1366,height:900});
    }
    await login();
    await form.locator('.hero a[href="/flight"]').click();
    await form.locator('#airline').waitFor();
    assert.equal(await form.locator('header .brand sub').innerText(), 'guest');
    await capture('guest');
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

    await list.close();
    // The same sign-in page must enforce the server-issued demo role on direct links.
    await form.goto(root + '/admin/dashboard');
    await form.waitForURL(root + '/');
    await form.click('#profile');
    await form.getByRole('button', { name: 'Sign out' }).click();
    await form.waitForURL(root + '/login');
    await form.goto(root + '/admin/reservations');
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
    await form.locator('.metrics a').first().waitFor();
    assert.equal(await form.locator('header .brand sub').innerText(), 'admin');
    assert.equal(await form.locator('header a[href="/flight"], header a[href="/itineraries"]').count(), 0);
    assert.deepEqual(await form.locator('.metrics b').allTextContents(),['24','18','6','2']);
    async function checkAction(label) {
      const button = form.locator('dialog[open] .primary');
      await button.waitFor();
      assert.equal(await button.innerText(), label);
      if (label === 'Reset demo') {
        const box = await form.locator('dialog.confirm').boundingBox();
        assert.ok(box.y > 0 && box.height < form.viewportSize().height / 2);
      }
      await form.mouse.move(0, 0);
      const contrast = await button.evaluate(el => {
        const style = getComputedStyle(el);
        const luminance = color => {
          const [r, g, b] = color.match(/\d+/g).map(Number).map(n => n / 255)
            .map(c => c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
          return 0.2126 * r + 0.7152 * g + 0.0722 * b;
        };
        if (!style.backgroundColor.startsWith('rgb(')) return 0;
        const fg = luminance(style.color), bg = luminance(style.backgroundColor);
        return (Math.max(fg, bg) + 0.05) / (Math.min(fg, bg) + 0.05);
      });
      assert.ok(contrast >= 4.5, label + ' contrast ' + contrast);
    }
    assert.equal(await form.locator('a[href="/admin/activity"]').count(), 0);
    await capture('dashboard');
    for (const theme of ['Dark', 'Light']) {
      await form.click('#appearance');
      await form.locator('.themes button').filter({ hasText: theme }).click();
      await form.locator('.mast button').click();
      await checkAction('Reset demo');
      await form.keyboard.press('Tab');
      assert.ok(await form.locator('.confirm .primary').evaluate(el =>
        el.matches(':focus-visible') && getComputedStyle(el).outlineStyle !== 'none'));
      await form.screenshot({path: 'views/reset-' + theme + '.png', timeout: 30000});
      await form.locator('.confirm .btn').click();
    }
    await form.getByRole('link', {name:/Delivery failed/}).click();
    const search=form.getByRole('searchbox');
    await search.fill('MR-3103');
    await form.locator('.person').click();
    const drawer=form.locator('dialog[open]');
    await drawer.getByRole('heading', {name:'Reservation history'}).waitFor();
    await checkAction('Retry delivery');
    await drawer.getByRole('button',{name:'Retry delivery'}).click();
    await drawer.getByRole('status').filter({hasText:'Retry successful'}).waitFor();
    await form.keyboard.press('Escape');
    await drawer.waitFor({state:'hidden'});
    assert.equal(await search.inputValue(),'MR-3103');
    await form.getByRole('link',{name:'Resort Partners',exact:true}).click();
    await form.locator('.directory section').first().waitFor();
    assert.equal(await form.locator('.directory section').count(),3);
    await form.locator('.directory section').first().getByRole('link',{name:/All reservations/}).click();
    await form.locator('.person').first().waitFor();
    await capture('reservations');
    await form.setViewportSize({width:390,height:844});
    await form.locator('.launch').click();
    await form.locator('.assistant').getByText(/Who needs a reminder/).click();
    await form.locator('.assistant button').filter({hasText:'MR-3102'}).click();
    await checkAction('Send reminder');
    await drawer.getByRole('button',{name:'Send reminder'}).click();
    await drawer.getByRole('status').filter({hasText:'Reminder sent'}).waitFor();
    await form.keyboard.press('Escape');
    await form.locator('header .staff a[href="/admin/dashboard"]').click();
    const recent = form.locator('section').filter({hasText:'Recent activity'}).locator('.line');
    await recent.filter({hasText:'Retry successful'}).waitFor();
    await recent.filter({hasText:'Reminder sent'}).waitFor();
    await form.locator('.mast button').click();
    await checkAction('Reset demo');
    await form.locator('.confirm .primary').click();
    await recent.filter({hasText:'Reminder sent'}).waitFor({state:'hidden'});
    await form.locator('header a[href="/admin/reservations"]').click();
    await search.fill('MR-3104');
    await form.locator('.person').click();
    await checkAction('Forward to resort');
    await form.keyboard.press('Escape');
    await form.locator('header .staff a[href="/admin/dashboard"]').click();
    await language(form,/Español/);
    await form.getByRole('heading',{name:'Actividad reciente'}).waitFor();
    await capture('dashboard-es');
    assert.deepEqual(submissions, ['AC 204A']);
  } finally {
    await browser.close();
  }
}

run().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
