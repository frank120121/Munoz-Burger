/* Orders: the totals, the exact WhatsApp message the kitchen reads, what is missing, repeating an order, and adding to one that was already sent. */
const { describe, test, before, after } = require('node:test'), assert = require('node:assert/strict');
const { start, stop, open, WED, TODAY } = require('./phone'), { PRICES: P, NORMAL } = require('./rules');

const SOON = 'Lo antes posible (20 a 30 minutos)', ASK = 'Elige la hora', MUNOZ = P.combo + P.conTodo;
const message = (...lines) => lines.join('\n');
const usual = (time = SOON) => message('*PEDIDO PARA RECOGER*', 'Nombre: Ana', '', `*1 Combo Muñoz* $${MUNOZ}`, '• Papas Con Todo', '• Strawberry Lemonade', '', 'Hora: ' + time, `*Total: $${MUNOZ}*`);
const BOX = '¿Se te olvidó algo?', ADDING = 'Estás agregando a tu pedido';

before(start); after(stop);

describe('Order: the message and the total', { concurrency: 4 }, () => {
  test('a family order', async t => {
    const p = await open(t, { at: WED + ' 19:00', page: '/pedir/?o=google' });
    await p.combo('Combo Muñoz', 'Classic Lemonade', 'Sí, Con Todo');
    await p.combo('Combo Original', 'Strawberry Lemonade', 'No, sencillas');
    await p.combo('Combo Jalapeño', 'Cold Brew Iced Tea', 'Mejor Cheese Fries');
    await p.combo('Kids Meal', 'Coca-Cola');                             // plain fries come selected
    await p.tap('Agregar Vaso de queso'); await p.name('Ana'); await p.time('Hoy a las 8:15 pm'); await p.tab.fill('#extra', 'Con servilletas');
    const total = 3 * P.combo + P.conTodo + P.cheeseFries + P.kids + P.cup;
    await p.shows({ total: '$' + total, why: '', warning: '' });
    assert.equal(await p.send(), message('*PEDIDO PARA RECOGER*', 'Nombre: Ana', '',
      `*1 Combo Muñoz* $${P.combo + P.conTodo}`, '• Papas Con Todo', '• Classic Lemonade', '',
      `*1 Combo Original* $${P.combo}`, '• Papas sencillas', '• Strawberry Lemonade', '',
      `*1 Combo Jalapeño* $${P.combo + P.cheeseFries}`, '• Cheese Fries', '• Cold Brew Iced Tea', '',
      `*1 Kids Meal* $${P.kids}`, '• Papas sencillas', '• Coca-Cola', '',
      `1 Vaso de queso $${P.cup}`, '', 'Nota: Con servilletas', 'Hora: Hoy a las 8:15 pm', `*Total: $${total}*`, 'Origen: Anuncio de Google'));
    assert.equal(await p.counted(), '1 Google, 1 Meta');
  });

  test('every kind of change, in the order the kitchen reads it', async t => {
    const p = await open(t, { at: WED + ' 19:00' });
    await p.combo('Combo Muñoz', 'Strawberry Lemonade', 'Sí, Con Todo', 'Con mineral', 'Sin hielo', '¿Mucha hambre? Hazla triple', 'Sin tomate', 'Sin cebolla', 'Pepinillos', 'Cebolla caramelizada', 'Aderezo');
    await p.tab.fill('#c0', 'Bien dorada'); await p.name('Ana');
    const total = MUNOZ + P.mineral + P.patty + 2 * P.extra;             // caramelized onion is free
    assert.equal(await p.send(), message('*PEDIDO PARA RECOGER*', 'Nombre: Ana', '', `*1 Combo Muñoz* $${total}`, '• Sin cebolla, sin tomate', '• Agregar: cebolla caramelizada, pepinillos', '• Extra: carne, aderezo',
      '• Otro cambio: Bien dorada', '• Papas Con Todo', '• Strawberry Lemonade con mineral, sin hielo', '', 'Hora: ' + SOON, `*Total: $${total}*`));
  });

  test('what is free and what is charged once', async t => {
    const p = await open(t, { at: WED + ' 19:00' });
    await p.combo('Combo Original', 'Pink Lemonade', 'No, sencillas', 'Lechuga', 'Tomate'); await p.shows({ total: '$' + (P.combo + P.extra) });   // lettuce and tomato: one charge
    await p.combo('Combo Jalapeño', '50/50', 'No, sencillas', 'Ketchup', 'Mostaza', 'Cebolla caramelizada'); await p.shows({ total: '$' + (2 * P.combo + P.extra) });
  });

  test('mineral water: only with lemonades', async t => {
    const p = await open(t, { at: WED + ' 19:00' }), offered = () => p.tab.locator('[data-n="0"]').getByText('Con mineral').count();
    await p.combo('Kids Meal', 'Pink Lemonade', 'Con mineral'); await p.shows({ total: '$' + (P.kids + P.mineral) });
    for (const drink of ['Cold Brew Iced Tea', 'Coca-Cola', 'Coca Zero']) { await p.drink(0, drink); assert.equal(await offered(), 0, drink); await p.shows({ total: '$' + P.kids }); }
    await p.drink(0, '50/50'); assert.equal(await offered(), 1); await p.name('Ana'); assert.match(await p.send(), /• Papas sencillas\n• 50\/50\n/);
  });

  test('changes that contradict each other: the last one wins', async t => {
    const p = await open(t, { at: WED + ' 19:00' });
    await p.combo('Combo Muñoz', 'Classic Lemonade', 'No, sencillas', 'Sin queso', 'Sin cebolla'); await p.name('Ana');
    await p.choose(0, 'Queso'); assert.match(await p.send(), /• Sin cebolla\n• Extra: queso\n• Papas sencillas/);
    await p.choose(0, 'Solo carne y queso'); assert.match(await p.send(), /Combo Muñoz\* \$\d+\n• Solo carne y queso\n• Extra: queso\n• Papas/);
  });

  test('equal products go together, and things sold separately', async t => {
    const p = await open(t, { at: WED + ' 19:00' }); await p.order(); await p.tap('Agregar otro igual');
    await p.tap('¿No quieres combo? Pide por separado'); await p.tap('Agregar Hamburguesa Muñoz'); await p.tap('Agregar Papas'); await p.tap('Agregar Bebida'); await p.drink(4, 'Coca Zero');
    const total = 2 * MUNOZ + P.burger + P.fries + P.drink;
    assert.equal(await p.send(), message('*PEDIDO PARA RECOGER*', 'Nombre: Ana', '', `*2 Combo Muñoz* $${2 * MUNOZ}`, '• Papas Con Todo', '• Strawberry Lemonade', '', `*1 Hamburguesa Muñoz* $${P.burger}`, '',
      `*1 Papas* $${P.fries}`, '• Papas sencillas', '', `*1 Bebida* $${P.drink}`, '• Coca Zero', '', 'Hora: ' + SOON, `*Total: $${total}*`));
  });

  test('everything that can be removed or added to each burger, with its price', async t => {
    const p = await open(t, { at: WED + ' 19:00' }), ten = '+$' + P.extra, only = 'Solo carne y queso';
    const options = n => p.tab.locator(`[data-n="${n}"] details fieldset`).evaluateAll(l => l.map(f => f.querySelector('legend').textContent + ': ' + [...f.querySelectorAll('label')].map(o => [...o.children].slice(1).map(c => c.textContent).join(' ')).join(', ')));
    for (const name of ['Combo Muñoz', 'Combo Original', 'Combo Jalapeño', 'Kids Meal']) await p.add(name);
    assert.deepEqual(await options(0), [`Quitar: Sin cebolla, Sin tomate, Sin aderezo, Sin queso, Sin lechuga, ${only}`, `Agregar: Cebolla caramelizada Gratis, Pepinillos ${ten}, Jalapeño ${ten}, Ketchup Gratis, Mostaza Gratis`, `Porción extra: Onion smash ${ten}, Queso ${ten}, Verdura ${ten}, Aderezo ${ten}`]);
    assert.deepEqual(await options(1), [`Quitar: Sin pepinillos, Sin cebolla, Sin mostaza, Sin queso, Sin ketchup, ${only}`, `Agregar: Cebolla caramelizada Gratis, Lechuga ${ten}, Tomate ${ten}, Aderezo ${ten}, Jalapeño ${ten}`, `Porción extra: Onion smash ${ten}, Queso ${ten}, Pepinillos ${ten}`]);
    assert.deepEqual(await options(2), [`Quitar: Sin cebolla, Sin aderezo, Sin queso, Sin jalapeño, ${only}`, `Agregar: Cebolla caramelizada Gratis, Pepinillos ${ten}, Lechuga ${ten}, Tomate ${ten}, Ketchup Gratis, Mostaza Gratis`, `Porción extra: Onion smash ${ten}, Queso ${ten}, Jalapeño ${ten}, Aderezo ${ten}`]);
    assert.deepEqual(await options(3), ['Quitar: Sin queso']); assert.equal(await p.tab.locator('.item .triple em', { hasText: '+$' + P.patty }).count(), 3);
  });

  test('where the customer came from', async t => {
    await Promise.all([['?o=maps', 'Google Maps'], ['?o=meta', 'Anuncio de Facebook o Instagram'], ['?o=redes', 'Facebook o Instagram'], ['?gclid=abc', 'Anuncio de Google'], ['?fbclid=abc', 'Facebook o Instagram']].map(async ([link, origin]) => {
      const p = await open(t, { at: WED + ' 19:00', page: '/pedir/' + link }); await p.order(); assert.equal(await p.send(), usual() + '\nOrigen: ' + origin);
    }));
  });

  test('a link with a combo opens the form with it', async t => {
    for (const [link, name] of [['munoz', 'Combo Muñoz'], ['original', 'Combo Original'], ['jalapeno', 'Combo Jalapeño'], ['kids', 'Kids Meal']]) {
      const p = await open(t, { at: WED + ' 19:00', page: '/pedir/?c=' + link }); await p.shows({ items: ['open: ' + name] });
    }
  });
});

describe('Order: what is missing, and how the form behaves', { concurrency: 4 }, () => {
  test('without a drink, fries or a name it is not sent, and the page says why', async t => {
    const p = await open(t, { at: WED + ' 19:00' }); await p.add('Combo Muñoz');
    assert.equal(await p.send(), 'NOT SENT: Elige la bebida. Elige tus papas.'); await p.drink(0, 'Strawberry Lemonade');
    assert.equal(await p.send(), 'NOT SENT: Elige tus papas.'); await p.choose(0, 'Sí, Con Todo');
    assert.equal(await p.send(), 'NOT SENT: Escribe tu nombre para identificar tu pedido.'); assert.equal(await p.counted(), '0 Google, 0 Meta');
    await p.name('Ana'); assert.equal(await p.send(), usual()); assert.equal(await p.counted(), '1 Google, 1 Meta');
    const q = await open(t, { at: WED + ' 19:00' }); await q.add('Kids Meal'); await q.name('Ana'); assert.equal(await q.send(), 'NOT SENT: Elige la bebida.');   // its fries come selected
  });

  test('on a phone no menu opens by itself', async t => {
    const p = await open(t, { at: WED + ' 19:00' }), focused = () => p.tab.evaluate(() => document.activeElement.tagName);   // on iPhone a focused menu opens
    await p.add('Combo Muñoz'); assert.notEqual(await focused(), 'SELECT'); await p.send(); assert.notEqual(await focused(), 'SELECT');
    await p.add('Kids Meal'); assert.notEqual(await focused(), 'SELECT');
  });

  test('nothing that costs more comes selected', async t => {
    const p = await open(t, { at: WED + ' 19:00' }); await p.add('Combo Muñoz'); await p.shows({ total: '$' + P.combo });
    assert.equal(await p.tab.locator('.item input:checked').count(), 0); await p.add('Kids Meal'); await p.shows({ total: '$' + (P.combo + P.kids) });
    assert.equal(await p.tab.locator('[data-n="1"] input:checked').count(), 1);   // only the plain fries
  });

  test('a complete product becomes a short row, but never while choosing in it', async t => {
    const p = await open(t, { at: WED + ' 19:00' }); await p.combo('Combo Muñoz', 'Strawberry Lemonade', 'Sí, Con Todo', 'Sin cebolla'); await p.shows({ items: ['open: Combo Muñoz'] });
    await p.tap('Listo'); await p.shows({ items: [`Combo Muñoz, $${MUNOZ}, Con Todo, Strawberry Lemonade, 1 cambio`] });
    await p.add('Combo Original'); await p.add('Kids Meal'); await p.drink(2, 'Coca-Cola');
    await p.shows({ items: [`Combo Muñoz, $${MUNOZ}, Con Todo, Strawberry Lemonade, 1 cambio`, 'open: Combo Original', 'open: Kids Meal'] });   // the second one is not complete: it stays open
    await p.tab.locator('[data-n="0"] [data-abrir]').tap(); await p.shows({ items: ['open: Combo Muñoz', 'open: Combo Original', `Kids Meal, $${P.kids}, Sencillas, Coca-Cola`] });
  });

  test('a question on WhatsApp is not an order', async t => {
    const p = await open(t, { at: WED + ' 19:00' }); await p.tab.getByRole('link', { name: 'Escríbenos por WhatsApp' }).tap();
    await p.shows({ sent: '' }); assert.equal(await p.counted(), '0 Google, 0 Meta');
  });

  test('with ad cookies off, the order works and Meta gets nothing', async t => {
    const p = await open(t, { at: WED + ' 19:00', page: '/privacidad/' }); await Promise.all([p.tab.waitForEvent('load'), p.tap('Apagar cookies de anuncios')]);
    await p.tab.getByText('Las cookies de anuncios están apagadas').waitFor(); await p.visit('/pedir/'); await p.order(); assert.equal(await p.send(), usual());
    assert.equal(await p.tab.evaluate(() => typeof fbq), 'undefined'); assert.equal(await p.tab.evaluate(() => dataLayer.some(a => a[0] === 'consent' && a[2].ad_storage === 'denied')), true);
  });
});

describe('After sending the order', { concurrency: 4 }, () => {
  const send = async (t, options = {}, time) => { const p = await open(t, { at: WED + ' 18:00', ...options }); await p.order(time); await p.send(); await p.leave(); await p.comeBack(); return p; };
  const kids = message('*AGREGAR A MI PEDIDO*', 'Nombre: Ana', '', `*1 Kids Meal* $${P.kids}`, '• Papas sencillas', '• Classic Lemonade', '', `*Total de lo que agrego: $${P.kids}*`);

  test('they can add what they forgot, and it does not count as another order', async t => {
    const p = await send(t); await p.shows({ sent: BOX, section: '', total: '' }); await p.tap('Agregar a mi pedido'); await p.combo('Kids Meal', 'Classic Lemonade');
    await p.shows({ sent: ADDING, section: 'Lo que vas a agregar', time: '', total: '$' + P.kids }); assert.equal(await p.send(), kids); assert.equal(await p.counted(), '1 Google, 1 Meta');
  });

  test('they did not send it: the order comes back with its time', async t => {
    const p = await send(t, {}, 'Hoy a las 7:00 pm'); await p.minutes(15); await p.tap('No lo mandé, volver a mi pedido'); await p.shows({ time: 'Hoy a las 7:00 pm', why: '', sent: '' });
    assert.equal(await p.send(), usual('Hoy a las 7:00 pm')); await p.leave(); await p.comeBack(31); await p.tap('No lo mandé, volver a mi pedido');
    await p.shows({ time: ASK, why: 'Esa hora ya no está disponible. Elige otra.' }); assert.match(await p.send(), /^NOT SENT/);
  });

  test('2 hours 59 minutes later they can still add', async t => {
    const p = await send(t); await p.tap('Agregar a mi pedido'); await p.combo('Kids Meal', 'Classic Lemonade'); await p.minutes(178.5); assert.equal(await p.send(), kids);
  });

  test('after 3 hours it is a new order: it asks for the time and counts', async t => {
    const p = await send(t, {}, 'Hoy a las 6:45 pm'); await p.minutes(170); await p.tap('Agregar a mi pedido'); await p.combo('Kids Meal', 'Classic Lemonade'); await p.minutes(12);
    assert.match(await p.send(), /^NOT SENT: Ya pasaron más de 3 horas desde tu pedido\. Esto va como pedido nuevo/); await p.shows({ sent: '', section: 'Tu pedido', time: ASK });
    await p.time('Hoy a las 9:45 pm'); assert.match(await p.send(), /^\*PEDIDO PARA RECOGER\*\nNombre: Ana\n\n\*1 Kids Meal\*[^]*\nHora: Hoy a las 9:45 pm\n/); assert.equal(await p.counted(), '2 Google, 2 Meta');
  });

  test('after 3 hours with the page open, or the next day, the box is gone', async t => {
    const p = await send(t); await p.minutes(177); await p.shows({ sent: BOX }); await p.minutes(4); await p.shows({ sent: '' }); assert.ok(await p.tab.getByText('Repetir mi último pedido').isVisible());
    const q = await send(t); await q.leave(); await q.comeBack(19 * 60); await q.shows({ sent: '' }); await q.combo('Combo Original', 'Classic Lemonade', 'Sí, Con Todo');
    await q.shows({ section: 'Tu pedido', time: SOON, why: '' }); assert.match(await q.send(), /^\*PEDIDO PARA RECOGER\*/);
  });

  test('only a cup of sauce is not a new order', async t => {
    const p = await send(t); await p.tap('Agregar a mi pedido'); await p.tap('Agregar Vaso de queso'); await p.minutes(181); await p.tap('Mandar por WhatsApp');
    await p.shows({ sent: '', section: '', warning: 'Ya pasaron más de 3 horas desde tu pedido y ya no se le puede agregar. Haz un pedido nuevo.' }); assert.equal(p.messages.length, 1);
  });

  test('a new order starts clean: the time picked for the last one does not count', async t => {
    const p = await send(t, {}, 'Hoy a las 6:45 pm'); await p.minutes(60); await p.tap('Hacer un pedido nuevo'); await p.combo('Combo Muñoz', 'Classic Lemonade', 'Sí, Con Todo'); await p.shows({ time: SOON, why: '', sent: '' });
    await p.kitchen({ pause: 'Pausa el resto del día' + TODAY }); await p.shows({ time: ASK }); await p.kitchen({ pause: NORMAL.pause }); await p.shows({ time: SOON, why: '' });   // they had picked nothing for this one
  });

  test('repeating the last order the next day', async t => {
    const p = await send(t); await p.minutes(20 * 60); await p.visit('/pedir/'); await p.shows({ sent: '' }); await p.tap('Repetir mi último pedido');
    await p.shows({ items: [`Combo Muñoz, $${MUNOZ}, Con Todo, Strawberry Lemonade`], time: SOON, why: '' }); assert.equal(await p.send(), usual());
  });

  test('the page is closed and opened again', async t => {
    const p = await send(t); await p.minutes(120); await p.visit('/pedir/'); await p.shows({ sent: BOX }); await p.minutes(62); await p.visit('/pedir/'); await p.shows({ sent: '' });
  });

  /* Phones save the position of each drink, fries and cup in its list, not its name. If someone reorders those lists, people would repeat an order they never made. */
  test('orders saved in phones long ago still mean the same', async t => {
    const drinks = ['Classic Lemonade', 'Strawberry Lemonade', 'Blackberry Lemonade', 'Blue Raspberry Lemonade', 'Pink Lemonade', 'Cold Brew Iced Tea', '50/50', 'Coca-Cola', 'Coca Zero'], fries = ['Papas sencillas', 'Papas Con Todo', 'Cheese Fries'];
    const saved = { items: drinks.map((_, d) => ({ k: 'munoz', d, m: false, h: false, f: d % 3, x: d ? [] : [0], s: d ? [] : [2], c: '' })), sides: [1, 2, 3], name: 'Ana' };   // the oldest version saved changes as numbers too, and no date
    const p = await open(t, { at: WED + ' 18:00', saved: { 'munoz-pedido': saved } }); await p.tap('Repetir mi último pedido'); const text = await p.send();
    assert.match(text, /\*1 Combo Muñoz\* \$\d+\n• Sin cebolla\n• Extra: carne\n• Papas sencillas\n• Classic Lemonade\n/);
    drinks.forEach((name, d) => assert.ok(text.includes(`• ${fries[d % 3]}\n• ${name}\n`), `drink ${d} with fries ${d % 3} is no longer ${name} with ${fries[d % 3]}`));
    assert.ok(text.includes(`1 Vaso de queso $${P.cup}\n2 Vaso de aderezo $${2 * P.cup}\n3 Vaso de ranch $${3 * P.cup}\n`), 'the cups changed position');
  });
});
