/* The pickup time: the most delicate part of the order page.
   Thousands of invented visits are played on the real page: time passes, days change, the kitchen changes its mind, and the customer picks times or does nothing.
   After every step, what the customer reads is compared with rules.js. Nothing here depends on how the page's code is written, so that code can be rewritten safely.
   The visits are the same on every run. For more of them: MORE=5 npm test --prefix _tests. To see one, step by step: VISIT=100123 npm test --prefix _tests */
const { describe, test, before, after } = require('node:test'), assert = require('node:assert/strict');
const { start, stop, open, WED, browser, address } = require('./phone');
const { MINUTE, dayOf, minuteOf, moment, clock, sheetText, today, times, meaning, dayMeant, possible, kitchenTookToday, explanation, header, notice } = require('./rules');

const ASK = 'Elige la hora', FIRST_DAY = dayOf(Date.parse('2026-12-22T12:00-07:00')), DAYS = 12, STEPS = 36, TABS = 4;   // a closed Tuesday, a holiday, a weekend and the new year
const CHOICES = { pause: [12, 13, 14, 16, 17, 18, 19, 20, 21, 'rest'], wait: [[30, 45], [45, 60], [60, 90]], close: [13, 14, 15, 17, 18, 19, 20, 21, 'closed'] };

/* ---- Inventing visits */
const dice = seed => () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 2 ** 32; };
function invent(number, kitchenChanges) {
  const roll = dice(number), any = list => list[Math.floor(roll() * list.length)], upTo = n => Math.floor(roll() * n);
  const start = moment(FIRST_DAY + upTo(DAYS), upTo(1440)), kitchen = { pause: null, wait: null, close: null }, steps = [];
  for (let i = 0, t = start; i < STEPS; i++) {
    let minutes = !i ? 0 : roll() < .06 ? upTo(1500) : roll() < .5 ? upTo(12) : upTo(80);
    if (i && roll() < .5) minutes = Math.max(0, minutes + 5 - minuteOf(t + minutes * MINUTE) % 5 + any([-1, 0, 1]));   // half of the times, right when something changes, or one minute before or after
    const step = { minutes, t: t += minutes * MINUTE };
    if (kitchenChanges && i && roll() < .45) {
      const control = any(['pause', 'wait', 'close']); kitchen[control] = roll() < .4 ? null : { value: any(CHOICES[control]), day: dayOf(t) };
      step.sheet = [['Pedidos en línea', 'pause'], ['Tiempo de espera', 'wait'], ['Hora de cierre', 'close']].map(([name, c]) => ({ c: [{ v: name }, { v: sheetText(c, kitchen[c]) }] }));
    }
    step.kitchen = { ...kitchen };
    if (roll() < (i ? .2 : .75)) step.order = true;          // adds a combo, if there is none yet: the time appears on the screen
    if (roll() < .22) step.pick = [roll(), roll() < .5];     // picks one of the times, half of the times one of the first four
    steps.push(step);
  }
  return { number, start, steps };
}

/* ---- Playing them. These two run inside the browser. */
function pretendClock() {
  if (!/^\d+$/.test(window.name)) return;
  let now = +window.name; const timers = [], Real = Date;
  window.Date = class extends Real { constructor(...a) { if (a.length) super(...a); else super(now); } static now() { return now; } };
  window.setInterval = f => timers.push(f);
  window.pass = (minutes, sheet) => { now += minutes * 6e4; if (sheet) window.munozCocina({ status: 'ok', table: { rows: sheet } }); timers.forEach(f => f()); };
}
async function play(visits) {
  const all = [];
  for (const { start, steps } of visits) {
    const frame = document.createElement('iframe'); frame.name = start; frame.src = '/pedir/'; frame.style = 'display:none';   // played, not painted: twice as many visits in the same time
    await new Promise(done => { frame.onload = done; document.body.append(frame); });
    const w = frame.contentWindow, $ = id => w.document.getElementById(id), time = $('time'), shown = e => e.hidden ? '' : e.textContent;
    const look = () => ({ header: [...$('status').childNodes].map(n => n.textContent).join(', '), notice: shown($('closed')), ...($('yours').hidden ? {} : { time: time.selectedOptions[0] ? time.selectedOptions[0].text : 'BLANK', why: shown($('horaErr')), times: [...time.options].map(o => o.text).join('|') }) });
    all.push(steps.map(step => {
      w.pass(step.minutes, step.sheet);
      if (step.order && $('yours').hidden) w.document.querySelector('#menu [data-add=munoz]').click();
      const seen = look();
      if (step.pick && !$('yours').hidden) {
        const o = [...time.options].filter(x => x.value), [where, near] = step.pick, one = o[Math.floor(where * (near ? Math.min(4, o.length) : o.length))];
        time.value = one.value; time.dispatchEvent(new w.Event('change', { bubbles: true })); seen.picked = one.text; seen.after = look();
      }
      return seen;
    }));
    frame.remove();
  }
  return all;
}

/* ---- Judging them, with the rules */
const say = t => new Date(t - 7 * 60 * MINUTE).toUTCString().slice(0, 17) + clock(minuteOf(t));
function judge({ number, steps }, seen, wrong, met) {
  let chosen = null, everPicked = false, shownBefore = null, asking = null;   // chosen: the time the customer picked. shownBefore: the one the page put by itself. asking: the day it started asking for a time, and if it was because of the kitchen
  steps.forEach(({ t, kitchen }, i) => {
    const s = seen[i], d = today(t, kitchen), hit = what => { met[what] = (met[what] || 0) + 1; };
    const tell = (rule, expected, found) => (wrong[rule] = wrong[rule] || []).push(`Visit ${number}, step ${i + 1}: ${say(t)}. The kitchen has ${Object.keys(kitchen).map(c => sheetText(c, kitchen[c])).join(', ')}.
      The customer's time is ${chosen === null ? 'not picked' : chosen === 'soon' ? 'as soon as possible' : say(chosen)}. The page shows "${s.time}"${s.why && `, "${s.why}"`}.${found === undefined ? '' : `\n      It says: ${JSON.stringify(found)}`}${expected === undefined ? '' : `\n      It should be: ${JSON.stringify(expected)}`}`);

    if (s.header !== header(t, kitchen)) tell('the header is wrong', header(t, kitchen), s.header);
    if (s.notice !== notice(t, kitchen)) tell('the notice at the top is wrong', notice(t, kitchen), s.notice);
    if (d.works && d.paused && d.resumes) { hit('pause with a time to come back'); if (!/^Lo antes posible/.test(times(moment(d.day, d.pausedUntil), kitchen)[0]) && d.pausedUntil >= 690) tell('says to come back at a time when it still cannot take the order'); }
    if (d.works && d.early) hit('closing early'); if (d.normalDay && !d.works) hit('closed for today'); if (d.most > 30) hit('longer wait');
    if (s.time === undefined) return;                     // no order yet, so the time is not on the screen

    const list = times(t, kitchen), short = l => l.length > 4 ? l.slice(0, 3).concat('...', l.slice(-1)) : l, offered = s.times.split('|').filter(x => x !== ASK), own = offered.filter(x => !list.includes(x));
    if (offered.filter(x => list.includes(x)).join() !== list.join()) tell('the list of times is wrong', short(list), short(offered));
    if (own.length > 1 || (own.length && own[0] !== s.time)) tell('the list has times that do not belong', undefined, own);
    const asks = s.time === ASK, shown = asks ? null : meaning(s.time, t);
    if (!asks && (shown === null || !possible(shown, t, kitchen))) tell('shows a time the kitchen cannot make');
    if (s.why !== (asks ? explanation(t, kitchen) : '')) tell('the red text under the time is wrong', asks ? explanation(t, kitchen) : '');

    const took = kitchenTookToday(t, kitchen), first = dayMeant(meaning(list[0], t), t);
    if (chosen !== null) {
      if (possible(chosen, t, kitchen)) { hit('a chosen time that is still good'); if (asks) tell('refuses a time that is still good'); else if (shown !== chosen) tell('CHANGED THE TIME WITHOUT ASKING'); }
      else { hit('a chosen time that is gone'); if (!asks) tell('KEEPS A TIME THAT IS GONE'); chosen = null; asking = { day: d.day }; }
    } else {
      const back = asking && asking.kitchen && asking.day === d.day && first === d.day;   // there are times for today again, and nobody had picked: the first one returns by itself
      const moved = shownBefore !== null && !possible(shownBefore, t, kitchen) && dayMeant(shownBefore, t) !== first;
      const must = took || (asking && !back) || (!asking && moved);
      if (must) hit(took ? 'the kitchen took away today' : asking ? 'still asking' : 'the day changed'); else if (back) hit('back to normal');
      if (must && !asks) tell('MOVED TO ANOTHER DAY WITHOUT ASKING'); if (!must && asks) tell('asks for a time without a reason');
      if (!must && !asks && dayMeant(shown, t) !== (back || shownBefore === null ? first : dayMeant(shownBefore, t))) tell('MOVED TO ANOTHER DAY WITHOUT ASKING');
      if (asks) asking = asking && !took && !back ? asking : { day: d.day, kitchen: took && !everPicked }; else asking = null;
    }
    shownBefore = asks ? null : shown;
    if (s.picked) { chosen = meaning(s.picked, t); everPicked = true; asking = null; if (s.after.time !== s.picked || s.after.why) tell('does not take the time the customer picks', s.picked); }
  });
}

async function compare(from, howMany, kitchenChanges, mustMeet) {
  const only = +process.env.VISIT, more = +process.env.MORE || 1, wrong = {}, met = {};
  const visits = Array.from({ length: howMany * more }, (_, i) => invent(from + i, kitchenChanges)).filter(v => !only || v.number === only);
  await Promise.all(Array.from({ length: TABS }, async () => {
    const context = await browser().newContext({ viewport: { width: 800, height: 900 }, serviceWorkers: 'block' }); await context.addInitScript(pretendClock);
    const tab = await context.newPage(); await tab.goto(address() + '/empty');
    for (let some; (some = visits.splice(0, 20)).length;) (await tab.evaluate(play, some.map(({ start, steps }) => ({ start, steps: steps.map(({ minutes, sheet, order, pick }) => ({ minutes, sheet, order, pick })) })))).forEach((seen, i) => {
      judge(some[i], seen, wrong, met);
      if (only) some[i].steps.forEach((s, n) => console.log(`${n + 1}. ${say(s.t)} | ${Object.keys(s.kitchen).map(c => sheetText(c, s.kitchen[c])).join(', ')} | ${seen[n].time === undefined ? 'no order yet' : `"${seen[n].time}" ${seen[n].why}`}${seen[n].picked ? ` -> picks "${seen[n].picked}"` : ''}`));
    });
    await context.close();
  }));
  const report = Object.entries(wrong).map(([rule, examples]) => `\n  ${rule}\n    ${examples.length} times. For example:\n      ${examples[0]}`).join('\n');
  assert.ok(!report, `The page and the rules do not agree:\n${report}\n\n  To see one of these visits step by step: VISIT=(its number) npm test --prefix _tests\n`);
  if (!only && more >= 1) for (const what of mustMeet) assert.ok(met[what] >= 30, `The test itself is not working: it met "${what}" only ${met[what] || 0} times.`);
}

before(start); after(stop);

describe('Pickup time, invented visits', () => {
  test('normal days', () => compare(1, 600, false, ['a chosen time that is still good', 'a chosen time that is gone', 'the day changed', 'still asking']));
  test('days when the kitchen pauses, takes longer or closes early', () => compare(100001, 1400, true, ['a chosen time that is still good', 'a chosen time that is gone', 'the day changed', 'still asking', 'the kitchen took away today', 'back to normal', 'pause with a time to come back', 'closing early', 'closed for today', 'longer wait']));
});

describe('Pickup time, one by one', { concurrency: 3 }, () => {
  test('a time for tomorrow is the same date after midnight', async t => {
    const p = await open(t, { at: WED + ' 22:05' }); await p.order('Mañana a las 1:00 pm'); await p.leave(); await p.comeBack(10 * 60);
    await p.shows({ time: 'Hoy a las 1:00 pm', why: '' }); assert.match(await p.send(), /\nHora: Hoy a las 1:00 pm\n/);
  });
  test('a time that passed is never moved to another day', async t => {
    const p = await open(t, { at: WED + ' 21:50' }); await p.order('Mañana a las 1:00 pm'); await p.leave(); await p.comeBack(24 * 60);
    await p.shows({ time: ASK, why: 'Esa hora ya no está disponible. Elige otra.' }); assert.match(await p.send(), /^NOT SENT: Esa hora ya no/); assert.equal(await p.counted(), '0 Google, 0 Meta');
  });
  test('a chosen time stays while there are 20 minutes left', async t => {
    const p = await open(t, { at: WED + ' 20:30' }); await p.order('Hoy a las 9:45 pm'); await p.minutes(46);
    await p.shows({ time: 'Hoy a las 9:45 pm', why: '' }); await p.minutes(10); await p.shows({ time: ASK, why: 'Esa hora ya no está disponible. Elige otra.' });
  });
  test('the time is checked again when the order is sent', async t => {
    const p = await open(t, { at: WED + ' 19:00' }); await p.order('Hoy a las 7:30 pm'); await p.tab.focus('#time'); await p.minutes(40);   // with the time menu open the page does not touch it
    await p.shows({ time: 'Hoy a las 7:30 pm' }); assert.match(await p.send(), /^NOT SENT: Esa hora ya no/); await p.shows({ time: ASK });
    await p.time('Hoy a las 8:15 pm'); assert.match(await p.send(), /\nHora: Hoy a las 8:15 pm\n/);
  });
  test('a phone set to another time zone shows Nogales time', async t => {
    const p = await open(t, { at: WED + ' 19:00', zone: 'Asia/Tokyo' }); await p.order();
    await p.shows({ header: 'Abierto ahora, Hasta las 10:00 pm', time: 'Lo antes posible (20 a 30 minutos)' }); assert.equal((await p.times())[1], 'Hoy a las 7:30 pm');
  });
});
