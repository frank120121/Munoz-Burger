/* A pretend phone. It opens the real pages of this project with a pretend clock, a pretend Google Sheet and a pretend WhatsApp.
   Nothing leaves this computer: the browser is told not to load anything from outside, so no order is sent and no conversion is counted. */
const { chromium } = require('playwright');
const assert = require('node:assert/strict'), http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const { HOLIDAY, NORMAL, WHATSAPP, ORDER_LABEL, SHEET_FILE, SOLD_OUT_TAB } = require('./rules');

const SITE = path.join(__dirname, '..');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.png': 'image/png', '.ico': 'image/x-icon', '.woff2': 'font/woff2' };

/* The days most tests use. The kitchen's choices end with the day they were made. */
const TUE = '2026-12-29', WED = '2026-12-30', THU = '2026-12-31', TODAY = ' (solo mié 30 dic)', YESTERDAY = ' (solo mar 29 dic)';

let server, browser, address, started;
function serve(request, response) {
  let file = path.join(SITE, decodeURIComponent(new URL(request.url, 'http://x').pathname));
  if (file.endsWith(path.sep)) file += 'index.html';
  const head = { 'cache-control': 'max-age=600', 'content-type': TYPES[path.extname(file)] || 'application/octet-stream', 'content-security-policy': "default-src 'self' 'unsafe-inline' data:" + (request.headers['sec-fetch-dest'] === 'iframe' ? '' : ' https://docs.google.com') };
  if (request.url === '/empty') { response.writeHead(200, { ...head, 'content-type': 'text/html' }); return response.end('<!DOCTYPE html><title>Empty</title>'); }
  if (!fs.existsSync(file)) { response.writeHead(404, head); return response.end(); }
  let body = fs.readFileSync(file);
  if (file.endsWith('horario.js')) {   // the tests use their own closing date, so the real list can change at any time
    const list = /const CERRADO = \[[^\]]*\]/; assert.match(String(body), list, 'horario.js no longer has the list CERRADO as the tests know it. Update _tests/phone.js.');
    body = String(body).replace(list, `const CERRADO = ['${HOLIDAY}']`);
  }
  response.writeHead(200, head); response.end(body);
}
const start = () => started = started || (async () => {   // only when a test needs it: that way "npm test -- --test-name-pattern=..." also ends in the files where no test has that name
  server = http.createServer(serve); await new Promise(done => server.listen(0, '127.0.0.1', done));
  address = 'http://127.0.0.1:' + server.address().port;
  browser = await chromium.launch({ proxy: { server: 'http://127.0.0.1:9', bypass: '127.0.0.1' } });   // a second lock: any outside address goes to a door that does not exist
})();
async function stop() { if (browser) await browser.close(); if (server) server.close(); }

/* What the pretend Google Sheet answers. "no Cocina tab" is what Google does when the tab does not exist: it sends the first tab. */
const row = (...cells) => ({ c: cells.map(v => v == null ? null : { v }) });
const answer = (name, rows) => ({ contentType: 'text/javascript', body: `/*O_o*/\n${name}(${JSON.stringify({ version: '0.6', status: 'ok', table: { cols: [], rows } })});` });
function sheetAnswer(sheet, tab) {
  const products = sheet.soldOut.map(n => row(n, 'No')), k = sheet.kitchen;
  if (sheet.mode === 'login page') return { contentType: 'text/html', body: '<!DOCTYPE html><html><body>Sign in</body></html>' };
  if (tab !== 'Cocina') return answer('munozHoja', products);
  if (sheet.mode === 'error') return { contentType: 'text/javascript', body: 'munozCocina({"version":"0.6","status":"error","errors":[{"reason":"invalid_query"}]});' };
  if (sheet.mode === 'no Cocina tab') return answer('munozCocina', [row('Producto', 'Disponible'), row('Classic Lemonade', 'Sí'), ...products]);
  return answer('munozCocina', [row('Cocina: controles de la página'), row(), row('Pedidos en línea', k.pause), row(null, ''), row('Tiempo de espera', k.wait), row(null, ''), row('Hora de cierre', k.close)]);
}

async function until(what, check, limit = 10e3) {
  for (const end = Date.now() + limit; ;) { const r = await check(); if (r) return r; if (Date.now() > end) throw new Error('Waited too long: ' + what); await new Promise(d => setTimeout(d, 15)); }
}

/* Opens a page. at: '2026-12-30 19:00' in Nogales. sheet: 'works', 'fails', 'never answers', 'login page', 'error' or 'no Cocina tab'.
   saved: what the phone already keeps from another visit. `t` is the running test: when it ends, the phone closes and any page error makes it fail. */
async function open(t, { at, page = '/pedir/', kitchen = {}, soldOut = [], sheet = 'works', width = 390, height = 844, computer = false, zone = 'America/Hermosillo', saved = {} }) {
  await start();
  const context = await browser.newContext({ viewport: { width, height }, isMobile: !computer, hasTouch: !computer, locale: 'es-MX', timezoneId: zone, serviceWorkers: 'block' });
  const tab = await context.newPage(), messages = [], problems = [], google = { mode: sheet, kitchen: { ...NORMAL, ...kitchen }, soldOut, reads: 0 };
  context.setDefaultTimeout(10e3);
  tab.on('pageerror', e => { if (!(google.mode === 'login page' && /Unexpected token '<'/.test(e.message))) problems.push('page error: ' + e.message); });
  tab.on('response', r => { if (r.url().startsWith(address) && r.status() >= 400) problems.push('missing file: ' + new URL(r.url()).pathname); });
  await context.route(/^https:\/\/docs\.google\.com\//, r => {
    const url = new URL(r.request().url()), which = url.searchParams.get('sheet') || url.searchParams.get('gid'); google.reads++;
    if (!url.pathname.includes(`/d/${SHEET_FILE}/`) || !['Cocina', SOLD_OUT_TAB].includes(which)) problems.push('the page reads another Google Sheet: ' + url);
    return google.mode === 'fails' ? r.abort() : google.mode === 'never answers' ? null : r.fulfill(sheetAnswer(google, which));
  });
  await context.route(/whatsapp/, r => {   // like the real thing: WhatsApp opens and the page stays
    const url = new URL(r.request().url()); if (url.searchParams.get('phone') !== WHATSAPP) problems.push('WhatsApp opens with another number: ' + url.searchParams.get('phone'));
    messages.push(url.searchParams.get('text')); return r.fulfill({ status: 204 });
  });
  await context.addInitScript(keep => {
    let away = false; Object.defineProperty(document, 'hidden', { get: () => away });
    window.leave = yes => { away = yes; if (yes) document.activeElement.blur(); document.dispatchEvent(new Event('visibilitychange')); };
    for (const k in keep) if (localStorage.getItem(k) === null) localStorage.setItem(k, typeof keep[k] === 'string' ? keep[k] : JSON.stringify(keep[k]));
  }, saved);
  t.after(async () => { await context.close(); assert.deepEqual(problems, []); });
  await tab.clock.install({ time: new Date(at.replace(' ', 'T') + ':00-07:00') });

  const settled = () => google.mode === 'never answers' || until('the page reads the sheet', () => tab.evaluate(() => !document.querySelector('script[src*="docs.google.com"]')));
  const visit = async where => { await tab.goto(address + where, { waitUntil: google.mode === 'never answers' ? 'domcontentloaded' : 'load' }); await settled(); };
  const press = async what => { if (computer) await what.click(); else await what.tap(); };
  const item = n => tab.locator(`.item[data-n="${n}"]`);

  const p = {
    tab, messages, visit, google,
    tap: name => press(tab.getByRole('button', { name, exact: true }).or(tab.locator('summary', { hasText: name })).last()),
    /* Marks options of one product by the words on the screen. Opens "Quitar o agregar ingredientes" when they are inside. */
    async choose(n, ...words) {
      for (const w of words) {
        const option = item(n).getByText(w, { exact: true }).first();
        if (!await option.isVisible()) await press(item(n).locator('summary'));
        await press(option);
      }
    },
    drink: (n, name) => tab.locator('#d' + n).selectOption({ label: name }),
    async add(name) { if (await tab.locator('#mas').isVisible()) await p.tap('Agregar otro combo'); await p.tap('Agregar ' + name); return await tab.locator('.item').count() - 1; },
    async combo(name, drink, ...options) { const n = await p.add(name); await p.drink(n, drink); await p.choose(n, ...options); return n; },
    name: text => tab.fill('#name', text),
    /* The usual order: one Combo Muñoz, Strawberry Lemonade, fries Con Todo, for Ana. */
    async order(time) { await p.combo('Combo Muñoz', 'Strawberry Lemonade', 'Sí, Con Todo'); await p.name('Ana'); if (time) await p.time(time); },
    async time(text) { await tab.locator('#time').selectOption({ label: text }); await tab.locator('#time').blur(); },
    times: () => tab.locator('#time option').allTextContents(),
    /* Taps "Mandar por WhatsApp". Returns the message, or 'NOT SENT: ' and what the page says. */
    async send() {
      const before = messages.length; await p.tap('Mandar por WhatsApp');
      const said = () => tab.evaluate(() => [...document.querySelectorAll('.err')].filter(e => e.getClientRects().length && e.textContent.trim()).map(e => e.textContent.trim()).join(' '));
      let calm = 0; return until('the order goes out or the page says why not', async () => { if (messages.length > before) return messages[messages.length - 1]; const why = await said(); return why && ++calm > 12 ? 'NOT SENT: ' + why : ''; });
    },
    /* Time passes with the page open. */
    async minutes(n) { await tab.clock.fastForward(n * 60e3); await settled(); },
    /* The staff changes the sheet, and the page reads it within a minute. */
    async kitchen(changes) { Object.assign(google.kitchen, changes); await p.minutes(1.02); },
    async soldOut(...names) { google.soldOut = names; await p.minutes(1.02); },
    leave: () => tab.evaluate(() => leave(true)),
    async comeBack(minutes = 0) { if (minutes) await tab.clock.fastForward(minutes * 60e3); await tab.evaluate(() => leave(false)); await settled(); },
    /* What the customer sees right now. */
    see: () => tab.evaluate(() => {
      const g = id => document.getElementById(id), seen = e => !!e && e.getClientRects().length > 0, text = e => seen(e) ? e.innerText.replace(/\s*\n\s*/g, ', ').trim() : '', time = g('time');
      return { header: text(g('status')), notice: text(g('closed')), time: seen(time) ? (time.selectedOptions[0] || { text: 'BLANK' }).text : '', why: text(g('horaErr')), total: seen(g('bar')) ? text(g('total')) : '',
        sent: text(g('yaT')), section: text(g('yoursT')), warning: text(g('aviso')), items: [...document.querySelectorAll('.item')].map(i => i.classList.contains('corto') ? text(i.querySelector('button')).replace(/, Editar$/, '') : 'open: ' + text(i.querySelector('h3'))) };
    }),
    /* Checks only what is named: await p.shows({ time: 'Lo antes posible (20 a 30 minutos)', why: '' }) */
    async shows(expected) {
      const now = async () => { const s = await p.see(); return Object.fromEntries(Object.keys(expected).map(k => [k, s[k]])); };
      let last; await until('', async () => { last = await now(); return JSON.stringify(last) === JSON.stringify(expected); }, 1500).catch(() => {});
      assert.deepEqual(last, expected);
    },
    /* How many orders were reported to Google Ads and to Meta since the page loaded. */
    counted: () => tab.evaluate(label => [dataLayer.filter(a => a[0] === 'event' && a[1] === 'conversion' && a[2].send_to === label).length + ' Google', (window.fbq ? fbq.queue.filter(a => a[0] === 'track' && a[1] === 'Contact').length : 0) + ' Meta'].join(', '), ORDER_LABEL)
  };
  await visit(page);
  return p;
}

module.exports = { start, stop, open, until, TUE, WED, THU, TODAY, YESTERDAY, SITE, browser: () => browser, address: () => address };
