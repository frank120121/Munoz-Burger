/* Sold out: what the "Disponible" tab of the Google Sheet turns off, and what happens when the sheet does not answer. */
const { describe, test, before, after } = require('node:test'), assert = require('node:assert/strict');
const { start, stop, open, WED } = require('./phone'), { PRICES: P } = require('./rules');

const DRINKS = ['Classic Lemonade', 'Strawberry Lemonade', 'Blue Raspberry Lemonade', 'Blackberry Lemonade', 'Cold Brew Iced Tea', 'Pink Lemonade', '50/50', 'Coca-Cola', 'Coca Zero'];
const visit = (t, ...soldOut) => open(t, { at: WED + ' 19:00', soldOut });
const drinksLeft = p => p.tab.locator('#d0 option:not([disabled])').allTextContents().then(l => l.slice(1));
const fries = p => p.tab.locator('[data-n="0"] [data-f=f]').evaluateAll(l => l.map(e => e.closest('label').innerText.split('\n')[0].trim() + (e.disabled ? ' OFF' : '')));

before(start); after(stop);

describe('Sold out', { concurrency: 4 }, () => {
  test('nothing is sold out: every drink, the most ordered first', async t => { const p = await visit(t); await p.add('Combo Muñoz'); assert.deepEqual(await drinksLeft(p), DRINKS); assert.deepEqual(await fries(p), ['Sí, Con Todo', 'No, sencillas', 'Mejor Cheese Fries']); });
  test('no Classic Lemonade: no lemonade at all, and no 50/50', async t => { const p = await visit(t, 'Classic Lemonade'); await p.add('Combo Muñoz'); assert.deepEqual(await drinksLeft(p), ['Cold Brew Iced Tea', 'Coca-Cola', 'Coca Zero']); });
  test('no Cold Brew: no 50/50 either', async t => { const p = await visit(t, 'Cold Brew Iced Tea'); await p.add('Combo Muñoz'); assert.deepEqual(await drinksLeft(p), DRINKS.filter(d => !['Cold Brew Iced Tea', '50/50'].includes(d))); });

  test('no Cheese Fries: no Con Todo and no cup of cheese, but the burger keeps its cheese', async t => {
    const p = await visit(t, 'Cheese Fries'); await p.add('Combo Muñoz'); assert.deepEqual(await fries(p), ['Papas Con Todo (agotado): queso, aderezo y cebolla asada OFF', 'Papas sencillas', 'Cheese Fries (agotado) OFF']);
    assert.ok(await p.tab.getByRole('button', { name: 'Agregar Vaso de queso' }).isDisabled()); assert.ok(await p.tab.getByRole('button', { name: 'Agregar Vaso de aderezo' }).isEnabled());
    await p.drink(0, 'Coca-Cola'); await p.choose(0, 'Papas sencillas'); await p.name('Ana'); assert.match(await p.send(), /\*1 Combo Muñoz\* \$\d+\n• Papas sencillas\n• Coca-Cola\n/);
  });

  test('no fries: combos and Kids Meal go without them and cost less', async t => {
    const p = await visit(t, 'Papas sencillas'); await p.tab.getByText('Hoy ya no hay papas. Los combos van sin papas').waitFor(); await p.combo('Combo Muñoz', 'Classic Lemonade'); await p.combo('Kids Meal', 'Coca-Cola'); await p.name('Ana');
    assert.match(await p.send(), new RegExp(`\\*1 Combo Muñoz\\* \\$${P.combo - P.withoutFries}\n• Sin papas \\(agotado\\)\n• Classic Lemonade\n\n\\*1 Kids Meal\\* \\$${P.kids - P.withoutFries}\n• Sin papas \\(agotado\\)\n• Coca-Cola\n[^]*Total: \\$${P.combo + P.kids - 2 * P.withoutFries}\\*`));
    await p.tap('¿No quieres combo? Pide por separado'); assert.ok(await p.tab.getByRole('button', { name: 'Papas, agotado' }).isDisabled());
  });

  test('an ingredient is out: the burger goes without it and the kitchen knows why', async t => {
    const p = await visit(t, 'Cebolla', 'Carne extra'); await p.combo('Combo Muñoz', 'Classic Lemonade', 'Sí, Con Todo', 'Sin tomate'); await p.name('Ana'); await p.tab.getByText('Hoy no tenemos cebolla. Va sin eso.').waitFor();
    assert.ok(await p.tab.locator('[data-n="0"] [value=carne]').isDisabled()); assert.match(await p.send(), /\n• Sin tomate\n• Sin cebolla \(agotado\)\n• Papas Con Todo\n/);
  });

  test('no jalapeño: no Jalapeño burger', async t => {
    const p = await visit(t, 'Jalapeño'); assert.ok(await p.tab.getByRole('button', { name: 'Combo Jalapeño, agotado' }).isDisabled()); assert.ok(await p.tab.getByRole('button', { name: 'Agregar Combo Muñoz' }).isEnabled());
  });

  test('no mineral water, no lettuce', async t => {
    const p = await visit(t, 'Agua mineral', 'Lechuga'); await p.combo('Combo Muñoz', 'Classic Lemonade', 'Sí, Con Todo'); assert.ok(await p.tab.locator('[data-n="0"] label', { hasText: 'Con mineral (agotado)' }).locator('input').isDisabled());
    const off = await p.tab.locator('[data-n="0"] [data-f=x]:disabled').evaluateAll(l => l.map(e => e.value)); assert.deepEqual(off, []);   // the extra "verdura" can still be only tomato
    await p.name('Ana'); assert.match(await p.send(), /• Sin lechuga \(agotado\)\n• Papas Con Todo\n• Classic Lemonade\n/);
  });

  test('something runs out while they are ordering', async t => {
    const p = await visit(t); await p.order(); await p.tap('Agregar Vaso de ranch'); await p.tap('Listo'); await p.soldOut('Strawberry Lemonade', 'Vaso de ranch');
    await p.shows({ items: ['open: Combo Muñoz'], warning: 'Se agotó: Vaso de ranch. Lo quitamos de tu pedido.', total: '$' + (P.combo + P.conTodo) });
    assert.match(await p.send(), /^NOT SENT: .*Se agotó: Strawberry Lemonade\. Revisa este pedido\. Elige la bebida\./); await p.drink(0, 'Coca-Cola'); assert.match(await p.send(), /• Papas Con Todo\n• Coca-Cola\n/);
  });

  test('a whole combo runs out while they are ordering', async t => {
    const p = await visit(t); await p.combo('Combo Jalapeño', 'Classic Lemonade', 'Sí, Con Todo'); await p.name('Ana'); await p.soldOut('Jalapeño'); assert.match(await p.send(), /^NOT SENT: Se agotó\. Quítalo para mandar tu pedido\./);
    await p.tap('Quitar'); await p.order(); assert.match(await p.send(), /^\*PEDIDO PARA RECOGER\*[^]*1 Combo Muñoz/);
  });

  test('repeating an order with something that is out', async t => {
    const p = await visit(t); await p.order(); await p.send(); p.google.soldOut = ['Classic Lemonade']; await p.minutes(20 * 60); await p.visit('/pedir/'); await p.tap('Repetir mi último pedido');
    assert.match(await p.send(), /^NOT SENT: .*Se agotó: Strawberry Lemonade\. Revisa este pedido\./); await p.drink(0, 'Cold Brew Iced Tea'); assert.match(await p.send(), /• Cold Brew Iced Tea\n/);
  });

  for (const sheet of ['fails', 'never answers', 'login page', 'error']) test('the sheet has a problem (' + sheet + '): everything can be ordered on a normal day', async t => {
    const p = await open(t, { at: WED + ' 19:00', sheet, soldOut: sheet === 'error' ? [] : ['Classic Lemonade'], kitchen: { pause: 'Pausa el resto del día (solo mié 30 dic)' } });
    await p.shows({ header: 'Abierto ahora, Hasta las 10:00 pm', notice: '' }); await p.order(); assert.match(await p.send(), /\nHora: Lo antes posible \(20 a 30 minutos\)\n/);
  });
});
