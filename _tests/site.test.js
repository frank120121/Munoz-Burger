/* Every page: it fits, it has no errors, and what is written in more than one place says the same thing. */
const { describe, test, after } = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const { stop, open, TUE, WED, TODAY, SITE } = require('./phone'), { PRICES: P, PHONE, WHATSAPP, GOOGLE_ADS, META_PIXEL, OPENS, CLOSES, CLOSED_DAYS, HOLIDAY, clock, header } = require('./rules');

const PAGES = ['/', '/pedir/', '/privacidad/'], read = file => fs.readFileSync(path.join(SITE, file), 'utf8'), html = page => read(page + 'index.html');
const flat = text => text.replace(/\s+/g, ' ');

after(stop);

describe('Every page', { concurrency: 4 }, () => {
  const fits = async p => assert.equal(await p.tab.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0, 'the page moves sideways');
  for (const [name, size] of [['a small phone', { width: 320, height: 568 }], ['a phone', { width: 390 }], ['a computer', { width: 1366, height: 768, computer: true }]]) test('fits on ' + name + ', with no errors and no missing files', async t => {
    for (const page of PAGES) await fits(await open(t, { at: WED + ' 19:00', page, ...size }));
    const p = await open(t, { at: WED + ' 18:20', kitchen: { wait: '60 a 90 minutos' + TODAY, close: 'Cerramos a las 8:00 pm' + TODAY }, ...size }); await p.add('Combo Muñoz'); await p.choose(0, 'Sin cebolla'); await p.send(); await fits(p);   // the longest texts, with everything open and in red
    await p.drink(0, 'Blue Raspberry Lemonade'); await p.choose(0, 'Sí, Con Todo'); await p.name('Ana'); await p.send(); await p.leave(); await p.comeBack(); await p.tap('Agregar a mi pedido'); await fits(p);
  });

  test('every link, picture and file of the site that a page mentions exists', () => {
    const check = (where, file) => assert.ok(fs.existsSync(path.join(SITE, file.endsWith('/') ? file + 'index.html' : file)), `${where} mentions ${file}, and it does not exist`);
    for (const page of PAGES) for (const [, a, b] of html(page).matchAll(/(?:href|src)="(\/[^"#?]*)|url\(["']?(\/[^"')?]*)/g)) check(page, a || b);
    for (const file of ['index.html', 'pedir/index.html', 'privacidad/index.html', 'manifest.json']) for (const [used] of read(file).matchAll(/\/assets\/[\w./-]+/g)) check(file, used);   // also the picture shown when someone shares the link, the ones for Google, and the icons
  });

  test('the home page says if they are open', async t => {
    const none = { pause: null, wait: null, close: null };
    await Promise.all([WED + ' 09:00', WED + ' 11:30', WED + ' 21:59', WED + ' 22:00', TUE + ' 15:00', '2027-01-03 23:00', HOLIDAY + ' 15:00'].map(async at => { const p = await open(t, { at, page: '/' }); await p.shows({ header: header(Date.parse(at.replace(' ', 'T') + ':00-07:00'), none) }); }));
    const p = await open(t, { at: WED + ' 17:00', page: '/', kitchen: { pause: 'Pausa el resto del día' + TODAY } }); await p.shows({ header: 'Abierto ahora, Hasta las 10:00 pm' });
    await p.kitchen({ close: 'Cerramos a las 8:00 pm' + TODAY }); await p.shows({ header: 'Abierto ahora, Hasta las 8:00 pm' }); await p.kitchen({ close: 'Cerrado por hoy' + TODAY }); await p.shows({ header: 'Cerrado ahora, Abrimos mañana, 11:30 am' });
  });
});

describe('The same thing in every place', () => {
  const home = flat(html('/')), facts = JSON.parse(home.match(/<script type="application\/ld\+json">(.*?)<\/script>/)[1]);

  test('the prices on the home page are the ones of the order form', () => {   // order.test.js checks the form with the same list
    const prices = name => { const m = home.match(new RegExp(`<li><span>${name}.*?</span><b>\\+?\\$(\\d+)</b>`)); return m && +m[1]; };
    for (const text of [`Elige tu combo, $${P.combo}<`, `Combo de $${P.combo} `, `Combo con papas y bebida por $${P.combo}.`, `Kids Meal, $${P.kids}<`, `Con mineral, +$${P.mineral}<`]) assert.ok(home.includes(text), `The home page should say "${text.replace('<', '')}"`);
    assert.deepEqual(Object.fromEntries(['Con Todo', 'Cheese Fries', 'Vaso de queso', 'Carne', 'Queso', 'Pepinillos', 'Jalapeño', 'Onion Smash', 'Verdura'].map(n => [n, prices(n)])),
      { 'Con Todo': P.conTodo, 'Cheese Fries': P.cheeseFries, 'Vaso de queso': P.cup, Carne: P.patty, Queso: P.extra, Pepinillos: P.extra, Jalapeño: P.extra, 'Onion Smash': P.extra, Verdura: P.extra });
    assert.equal(facts.priceRange, `$${P.kids}–$${P.combo + P.conTodo}`);
  });

  test('the hours on the home page are the real ones', () => {
    const from = clock(OPENS), to = clock(CLOSES), t24 = m => `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`; assert.deepEqual(CLOSED_DAYS, ['lunes', 'martes'], 'The closed days changed: update this test and the text of the home page');
    for (const text of [`Miércoles a domingo</th><td>${from} a ${to}<`, 'Lunes y martes</th><td>Cerrado<', `Abrimos de miércoles a domingo, de ${from} a ${to}. Lunes y martes cerramos.`]) assert.ok(home.includes(text), `The home page should say "${text}"`);
    assert.deepEqual(facts.openingHoursSpecification.map(h => [h.dayOfWeek.join(), h.opens, h.closes]), [['Wednesday,Thursday,Friday,Saturday,Sunday', t24(OPENS), t24(CLOSES)]]);
  });

  test('every phone and WhatsApp link has the right number, and every page tells Google and Meta about the visit', () => {
    for (const page of PAGES) {
      const h = html(page), all = pattern => [...new Set([...h.matchAll(pattern)].map(m => m[1]))].join();
      for (const [what, found, right] of [['phone links', all(/tel:([^"']+)/g), '+' + WHATSAPP], ['WhatsApp links', all(/[?&]phone=(\d+)/g), WHATSAPP], ['written numbers', all(/\b(\d{3} \d{3} \d{4})\b/g), PHONE]]) assert.ok(!found || found === right, `${page} has ${what} with ${found}`);
      assert.ok(h.includes(`gtag/js?id=${GOOGLE_ADS}"`) && h.includes(`gtag('config', '${GOOGLE_ADS}')`) && h.includes('src="/assets/js/meta.js'), page + ' lost the Google or the Meta tag');
    }
    assert.ok(read('assets/js/meta.js').includes(`ID = '${META_PIXEL}'`), 'the Meta pixel is another one');
  });

  test('every page loads the same version of each script', () => {   // phones keep a script for 4 hours: a page with an old number would use an old script
    const seen = {}; for (const page of PAGES) for (const [, file, version = ''] of html(page).matchAll(/src="\/assets\/js\/([\w.-]+)(?:\?v=(\d+))?"/g)) (seen[file] = seen[file] || new Set()).add(version);
    assert.ok(seen['horario.js'], 'no page loads horario.js'); for (const [file, versions] of Object.entries(seen)) assert.equal(versions.size, 1, `${file} is loaded with different numbers: ${[...versions].map(v => '?v=' + v).join(', ')}`);
  });

  test('a page saved in a phone can use the new horario.js', () => {   // pages saved hours ago still call these. Add to the list, never remove
    const box = { window: {} }; vm.runInNewContext(read('assets/js/horario.js'), box); const H = box.window.HORARIO;
    for (const name of ['ahora', 'min', 'abreDia', 'abierto', 'proximo', 'estado', 'cierra', 'espera', 'pausa', 'texto', 'las', 'empezar']) assert.equal(typeof H[name], 'function', `HORARIO.${name} is missing`);
    assert.deepEqual([H.ABRE, H.CIERRA], [OPENS, CLOSES]);
  });

  test('the special closing dates are well written', () => {
    const dates = [...read('assets/js/horario.js').match(/const CERRADO = \[([^\]]*)\]/)[1].matchAll(/['"]([^'"]*)['"]/g)].map(m => m[1]);
    for (const d of dates) assert.ok(/^\d{4}-\d\d-\d\d$/.test(d) && !isNaN(Date.parse(d)) && new Date(d).toISOString().slice(0, 10) === d, `"${d}" is not a date like 2026-12-25, so the site would open that day`);
  });

  test('the old version of the site is still removed from phones', () => { assert.match(read('sw.js'), /registration\.unregister\(\)/); for (const page of PAGES) assert.doesNotMatch(html(page), /serviceWorker\.register/); });
});
