/* Kitchen controls: what the staff changes only for today in the "Cocina" tab of the Google Sheet. pickup-time.test.js covers every hour and mix; here each control is tried the way a customer lives it. */
const { describe, test, before, after } = require('node:test'), assert = require('node:assert/strict');
const { start, stop, open, WED, TODAY, YESTERDAY } = require('./phone'), { NORMAL } = require('./rules');

const SOON = 'Lo antes posible (20 a 30 minutos)', ASK = 'Elige la hora', OPEN = 'Abierto ahora, Hasta las 10:00 pm', CLOSED = 'Cerrado ahora, Abrimos mañana, 11:30 am';
const UNTIL_8 = 'Pausa hasta las 8:00 pm' + TODAY, REST = 'Pausa el resto del día' + TODAY, SLOW = '45 a 60 minutos' + TODAY, CLOSE_8 = 'Cerramos a las 8:00 pm' + TODAY, SHUT = 'Cerrado por hoy' + TODAY;
const CALL = ' Si es para hoy, llámanos al 631 320 8279.';
const PAUSED_8 = 'Pausamos los pedidos en línea hasta las 8:00 pm. Intenta de nuevo a esa hora o pide para otro día.' + CALL, PAUSED = 'Por hoy ya no recibimos pedidos en línea. Puedes pedir para otro día.' + CALL;
const CLOSED_NOW = 'Ahorita estamos cerrados. Abrimos mañana, 11:30 am. Puedes mandar tu pedido desde ahora y te lo confirmamos al abrir.', NO_MORE = 'Para hoy ya no hay horas disponibles. Elige una hora de otro día.';
const visit = (t, kitchen = {}, time = '19:00', more = {}) => open(t, { at: `${WED} ${time}`, kitchen, ...more });

before(start); after(stop);

describe('Kitchen: pausing the orders', { concurrency: 4 }, () => {
  test('a customer who arrives during a pause can only choose another day', async t => {
    const p = await visit(t, { pause: UNTIL_8 }); await p.shows({ header: OPEN, notice: PAUSED_8 }); await p.order(); await p.shows({ time: ASK, why: 'Pausamos los pedidos hasta las 8:00 pm. Elige una hora de otro día.' });
    assert.match(await p.send(), /^NOT SENT/); assert.equal(await p.counted(), '0 Google, 0 Meta'); assert.deepEqual((await p.times()).slice(0, 2), [ASK, 'Mañana a las 12:00 pm']);
    await p.time('Mañana a las 1:00 pm'); assert.match(await p.send(), /\nHora: Mañana a las 1:00 pm\n/); assert.equal(await p.counted(), '1 Google, 1 Meta');
  });

  test('the notice has a phone number to tap, big enough for a finger, on one line', async t => {
    for (const pause of [UNTIL_8, REST]) for (const width of [320, 390]) {
      const p = await visit(t, { pause }, '19:00', { width }), link = p.tab.locator('#closed a'); assert.equal(await link.getAttribute('href'), 'tel:+526313208279'); assert.equal(await link.innerText(), '631 320 8279');
      const box = await link.evaluate(a => ({ lines: a.getClientRects().length, height: a.getBoundingClientRect().height })); assert.equal(box.lines, 1); assert.ok(box.height >= 44, 'only ' + box.height + ' px tall');
      await p.tab.evaluate(() => document.addEventListener('click', e => e.preventDefault())); await link.tap(); assert.equal(await p.counted(), '0 Google, 0 Meta');
    }
  });

  test('the pause starts and ends while they are ordering', async t => {
    const p = await visit(t); await p.order(); await p.kitchen({ pause: REST }); await p.shows({ notice: PAUSED, time: ASK, why: NO_MORE, total: '$240' }); assert.match(await p.send(), /^NOT SENT/);
    await p.kitchen({ pause: NORMAL.pause }); await p.shows({ notice: '', time: SOON, why: '' }); assert.match(await p.send(), /\nHora: Lo antes posible \(20 a 30 minutos\)\n/);
  });

  test('the pause ends by itself at its time', async t => { const p = await visit(t, { pause: UNTIL_8 }, '19:50'); await p.order(); await p.minutes(9); await p.shows({ time: ASK }); await p.minutes(2); await p.shows({ notice: '', time: SOON, why: '' }); });

  test('they had chosen a time for today: it asks for another, and keeps the new one when the pause ends', async t => {
    const p = await visit(t); await p.order('Hoy a las 8:30 pm'); await p.kitchen({ pause: REST }); await p.shows({ time: ASK, why: NO_MORE }); await p.time('Mañana a las 2:00 pm');
    await p.kitchen({ pause: NORMAL.pause }); await p.shows({ time: 'Mañana a las 2:00 pm', why: '' }); assert.equal((await p.times())[0], SOON); assert.match(await p.send(), /\nHora: Mañana a las 2:00 pm\n/);
  });

  test('the pause arrives while the time menu is open', async t => { const p = await visit(t); await p.order(); await p.tab.focus('#time'); await p.kitchen({ pause: UNTIL_8 }); await p.shows({ notice: PAUSED_8 }); assert.match(await p.send(), /^NOT SENT: Pausamos los pedidos/); });

  test('someone who already ordered can still add to the order', async t => {
    const p = await visit(t); await p.order(); await p.send(); await p.leave(); await p.comeBack(); await p.kitchen({ pause: REST, wait: SLOW }); await p.shows({ notice: '' }); await p.tap('Agregar a mi pedido');
    await p.combo('Kids Meal', 'Classic Lemonade'); assert.match(await p.send(), /^\*AGREGAR A MI PEDIDO\*/); await p.leave(); await p.comeBack(); await p.tap('Hacer un pedido nuevo'); await p.shows({ notice: PAUSED }); await p.order(); await p.shows({ time: ASK, why: NO_MORE });
  });

  test('someone who did not send it finds the pause', async t => { const p = await visit(t); await p.order(); await p.send(); await p.leave(); await p.comeBack(); await p.kitchen({ pause: UNTIL_8 }); await p.tap('No lo mandé, volver a mi pedido'); await p.shows({ notice: PAUSED_8, time: ASK }); assert.match(await p.send(), /^NOT SENT/); });

  test('a link with a combo, and repeating the last order', async t => {
    const p = await visit(t, { pause: UNTIL_8 }, '19:00', { page: '/pedir/?c=munoz' }); await p.shows({ items: ['open: Combo Muñoz'], time: ASK });
    const last = { items: [{ k: 'munoz', d: 1, m: false, h: false, f: 1, x: [], s: [], c: '' }], sides: [0, 0, 0], name: 'Ana', t: Date.parse(WED + 'T10:00-07:00') - 864e5, suma: false };
    const q = await visit(t, { pause: UNTIL_8 }, '19:00', { saved: { 'munoz-pedido': last } }); await q.tap('Repetir mi último pedido'); await q.shows({ time: ASK }); assert.match(await q.send(), /^NOT SENT/);
  });
});

describe('Kitchen: longer wait and closing early', { concurrency: 4 }, () => {
  test('a longer wait changes the notice, the first times and the message', async t => {
    const p = await visit(t, { wait: SLOW }); await p.shows({ notice: 'Ahorita los pedidos tardan de 45 a 60 minutos.' }); await p.order(); assert.deepEqual((await p.times()).slice(0, 2), ['Lo antes posible (45 a 60 minutos)', 'Hoy a las 8:00 pm']); assert.match(await p.send(), /\nHora: Lo antes posible \(45 a 60 minutos\)\n/);
  });
  test('the wait grows and the time they chose is too soon', async t => { const p = await visit(t, {}, '18:15'); await p.order('Hoy a las 6:45 pm'); await p.kitchen({ wait: SLOW }); await p.shows({ time: ASK, why: 'Esa hora ya no está disponible. Elige otra.' }); assert.equal((await p.times())[2], 'Hoy a las 7:30 pm'); });
  test('a long wait near closing time', async t => { const p = await visit(t, { wait: '60 a 90 minutos' + TODAY }, '20:35'); await p.shows({ notice: 'Ahorita los pedidos tardan de 60 a 90 minutos y cerramos a las 10:00 pm. Para ver si alcanzamos a preparar el tuyo, llámanos al 631 320 8279.' }); await p.order(); await p.shows({ time: ASK, why: NO_MORE }); });
  test('closing early at 8:00', async t => {
    const p = await visit(t, {}, '17:00'); await p.order('Hoy a las 8:30 pm'); await p.kitchen({ close: CLOSE_8 }); await p.shows({ header: 'Abierto ahora, Hasta las 8:00 pm', notice: 'Hoy cerramos a las 8:00 pm.', time: ASK, why: 'Hoy cerramos a las 8:00 pm. Elige otra hora.' }); assert.equal((await p.times()).pop(), 'Hoy a las 7:45 pm');
    await p.minutes(180); await p.shows({ header: CLOSED, notice: CLOSED_NOW });
  });
  test('closed for today', async t => { const p = await visit(t, { close: SHUT }); await p.shows({ header: CLOSED, notice: CLOSED_NOW }); await p.order(); await p.shows({ time: ASK, why: NO_MORE }); assert.match(await p.send(), /^NOT SENT/); });
  test('two controls together, and before opening', async t => {
    const p = await visit(t, { close: CLOSE_8, wait: SLOW }, '17:00'); await p.shows({ notice: 'Hoy cerramos a las 8:00 pm. Ahorita los pedidos tardan de 45 a 60 minutos.' });
    const q = await visit(t, { close: 'Cerramos a las 5:00 pm' + TODAY, wait: SLOW }, '09:00'); await q.shows({ header: 'Cerrado ahora, Abrimos hoy, 11:30 am a 5:00 pm' }); await q.order(); const l = await q.times(); assert.deepEqual([l[0], l[l.length - 1]], ['Hoy a las 12:30 pm', 'Hoy a las 4:45 pm']);
  });
});

describe('Kitchen: nothing stays on by mistake', { concurrency: 4 }, () => {
  const normal = async p => { await p.shows({ header: OPEN, notice: '' }); await p.order(); await p.shows({ time: SOON, why: '' }); };
  test('choices from yesterday that are still in the sheet', async t => normal(await visit(t, { pause: 'Pausa el resto del día' + YESTERDAY, wait: '45 a 60 minutos' + YESTERDAY, close: 'Cerrado por hoy' + YESTERDAY })));
  test('a choice from the same day of another month', async t => normal(await visit(t, { pause: 'Pausa el resto del día (solo lun 30 nov)', close: 'Cerrado por hoy (solo mié 30 sep)' })));
  test('the page stays open until the next day', async t => { const p = await visit(t, { pause: REST, wait: SLOW, close: CLOSE_8 }); await p.leave(); await p.comeBack(18 * 60); await normal(p); });
  test('there is no Cocina tab', async t => { const p = await visit(t, { pause: REST }, '19:00', { sheet: 'no Cocina tab', soldOut: ['Blackberry Lemonade'] }); await normal(p); assert.ok(await p.tab.locator('#d0 option', { hasText: 'Blackberry Lemonade (agotado)' }).isDisabled()); });
  test('empty cells and texts changed by hand', async t => { const p = await visit(t, { pause: 'Pausado', wait: '', close: null }); for (const [control, text] of [['wait', '90 a 10 minutos' + TODAY], ['wait', 'mucho' + TODAY], ['close', 'Cerramos a las 11:00 pm' + TODAY], ['close', 'Cerramos a las 9:00 am' + TODAY], ['pause', '<b onclick=1>x</b>' + TODAY]]) { await p.kitchen({ [control]: text }); await p.shows({ header: OPEN, notice: '' }); } await normal(p); });
  test('the sheet stops answering during a pause: the pause still ends at its time', async t => { const p = await visit(t, { pause: UNTIL_8 }); p.google.mode = 'fails'; await p.minutes(3); await p.shows({ notice: PAUSED_8 }); await p.minutes(60); await p.shows({ notice: '' }); });
  test('the page reads the sheet once a minute, only while someone is looking', async t => {
    const p = await visit(t), fiveMinutes = async () => { const n = p.google.reads; await p.tab.clock.runFor(300e3); await p.minutes(0); return p.google.reads - n; };
    assert.equal(await fiveMinutes(), 10); await p.leave(); assert.equal(await fiveMinutes(), 0); const n = p.google.reads; await p.comeBack(); assert.equal(p.google.reads - n, 2);   // two tabs each time
  });
  test('sold out and kitchen changes at the same time', async t => { const p = await visit(t, { wait: SLOW }, '19:00', { soldOut: ['Cebolla'] }); await p.order(); assert.match(await p.send(), /• Sin cebolla \(agotado\)\n• Papas Con Todo\n• Strawberry Lemonade\n\nHora: Lo antes posible \(45 a 60 minutos\)\n/); });
});
