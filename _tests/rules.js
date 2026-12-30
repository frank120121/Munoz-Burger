/* What is true at Muñoz Burger, written a second time and in a different way than on the pages. The tests compare the two.
   If the owner changes a price, the hours or a rule, change it here too. If nobody decided a change, the page is wrong, not this file. */

const PRICES = { combo: 220, kids: 190, burger: 120, fries: 50, drink: 50, conTodo: 20, cheeseFries: 20, mineral: 10, patty: 30, extra: 10, cup: 20, withoutFries: 50 };

const OPENS = 11 * 60 + 30, CLOSES = 22 * 60;          // 11:30 am to 10:00 pm, in minutes
const CLOSED_DAYS = ['lunes', 'martes'];
const HOLIDAY = '2026-12-25';                          // a special closing date only for the tests: the real ones are in horario.js
const NORMAL_WAIT = [20, 30], PHONE = '631 320 8279';

/* If one of these changes by mistake, orders go to a stranger, ads stop learning, or the kitchen controls stop working, and nobody sees an error. */
const WHATSAPP = '526313208279', GOOGLE_ADS = 'AW-18483619743', ORDER_LABEL = 'AW-18483619743/dEe6CMbH89QdEJ_P1u1E', META_PIXEL = '1643365873765142';
const SHEET_FILE = '1msMPwdyjBV4AikarIUsLGgB8bPBlKx3OufZGbnkxC4M', SOLD_OUT_TAB = '1127102450';

const MINUTE = 6e4, DAY = 864e5, NOGALES = 7 * 60 * MINUTE;   // UTC-7 all year
const WEEKDAYS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const MONTHS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

/* Days are whole numbers and minutes count from midnight, always in Nogales. */
const dayOf = t => Math.floor((t - NOGALES) / DAY), minuteOf = t => Math.floor((t - NOGALES) / MINUTE) % 1440;
const moment = (day, minute) => day * DAY + minute * MINUTE + NOGALES;
const weekday = day => WEEKDAYS[new Date(day * DAY).getUTCDay()];
const opensOn = day => !CLOSED_DAYS.includes(weekday(day)) && new Date(day * DAY).toISOString().slice(0, 10) !== HOLIDAY;
const nextOpen = day => { do day++; while (!opensOn(day)); return day; };

const clock = m => `${m >= 780 ? Math.floor(m / 60) - 12 : Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')} ${m >= 720 ? 'pm' : 'am'}`;
const at = m => (clock(m).startsWith('1:') ? 'la ' : 'las ') + clock(m);   // "la 1:00 pm", "las 8:00 pm"

/* What the kitchen chooses in the sheet, with the text the sheet writes. The day at the end is the only day it counts.
   pause: an hour, or 'rest'. wait: [45, 60]. close: an hour, or 'closed'. */
const forDay = day => { const d = new Date(day * DAY); return ` (solo ${weekday(day).slice(0, 3)} ${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]})`; };
const NORMAL = { pause: 'Normal, sí recibimos', wait: 'Normal, 20 a 30 minutos', close: 'Normal, 10:00 pm' };
const SHEET = {
  pause: v => v === 'rest' ? 'Pausa el resto del día' : `Pausa hasta ${at(v * 60)}`,
  wait: ([from, to]) => `${from} a ${to} minutos`,
  close: v => v === 'closed' ? 'Cerrado por hoy' : `Cerramos a ${at(v * 60)}`
};
const sheetText = (control, choice) => choice ? SHEET[control](choice.value) + forDay(choice.day) : NORMAL[control];

/* The day as it is right now. `kitchen` holds { pause, wait, close }, each one null or { value, day }. */
function today(t, kitchen) {
  const day = dayOf(t), minute = minuteOf(t), chosen = c => kitchen[c] && kitchen[c].day === day ? kitchen[c].value : null;
  const normalDay = opensOn(day), close = normalDay ? chosen('close') : null, pause = chosen('pause');
  const works = normalDay && close !== 'closed', closes = typeof close === 'number' ? close * 60 : CLOSES;
  const [least, most] = chosen('wait') || NORMAL_WAIT, pausedUntil = pause === null ? 0 : pause === 'rest' ? 1440 : pause * 60;
  return { day, minute, normalDay, works, closes, least, most, pausedUntil, paused: minute < pausedUntil,
    open: works && minute >= OPENS && minute < closes, early: closes < CLOSES,
    resumes: works && pausedUntil + most < closes };   // false: when the pause ends it is already too late to order
}

/* The times a customer can choose from, in order. */
function times(t, kitchen) {
  const d = today(t, kitchen), quarters = (from, to) => { const l = []; for (let m = 0; m <= to; m += 15) if (m >= from) l.push(m); return l; };
  const soon = d.open && !d.paused && d.minute + d.most < d.closes ? [`Lo antes posible (${d.least} a ${d.most} minutos)`] : [];
  const forToday = d.works && !d.paused && d.minute + d.most < d.closes - 15 ? quarters(Math.max(d.minute, OPENS) + d.most, d.closes - 15) : [];
  if (forToday.length) return [...soon, ...forToday.map(m => 'Hoy a las ' + clock(m))];
  const next = nextOpen(d.day), name = next === d.day + 1 ? 'Mañana' : 'El ' + weekday(next);
  return [...soon, ...quarters(OPENS + 30, CLOSES - 15).map(m => `${name} a las ${clock(m)}`)];
}

/* What a customer understands when reading a time: 'soon', or an exact moment. The same words mean another day after midnight. */
function meaning(text, t) {
  if (/^Lo antes posible/.test(text)) return 'soon';
  const m = text.match(/^(Hoy|Mañana|El (.+)) a las (\d+):(\d\d) (am|pm)$/); if (!m) return null;
  let day = dayOf(t); if (m[1] === 'Mañana') day++; else if (m[2]) do day++; while (weekday(day) !== m[2]);
  return moment(day, (m[3] % 12 + (m[5] === 'pm' ? 12 : 0)) * 60 + +m[4]);
}
const dayMeant = (choice, t) => choice === 'soon' ? dayOf(t) : dayOf(choice);

/* Can the kitchen still have it ready for that moment? */
function possible(choice, t, kitchen) {
  const d = today(t, kitchen);
  if (choice === 'soon') return d.open && !d.paused && d.minute + d.most < d.closes;
  if (dayOf(choice) !== d.day) return choice > t;
  return d.works && !d.paused && minuteOf(choice) >= Math.max(d.minute, OPENS) + d.least && minuteOf(choice) <= d.closes - 15;
}

/* On a normal day there would still be times for today, and the kitchen took them away. */
function kitchenTookToday(t, kitchen) {
  const d = today(t, kitchen), first = times(t, kitchen)[0];
  return d.normalDay && d.minute < CLOSES - NORMAL_WAIT[1] && meaning(first, t) !== 'soon' && dayMeant(meaning(first, t), t) !== d.day;
}

/* The red text under the time, when the page asks for another one. */
function explanation(t, kitchen) {
  const d = today(t, kitchen);
  if (kitchenTookToday(t, kitchen)) return d.paused && d.resumes ? `Pausamos los pedidos hasta ${at(d.pausedUntil)}. Elige una hora de otro día.` : 'Para hoy ya no hay horas disponibles. Elige una hora de otro día.';
  return d.works && d.early ? `Hoy cerramos a ${at(d.closes)}. Elige otra hora.` : 'Esa hora ya no está disponible. Elige otra.';
}

/* The text in the header, on the home page and on the order page. */
function header(t, kitchen) {
  const d = today(t, kitchen); if (d.open) return 'Abierto ahora, Hasta ' + at(d.closes);
  if (d.works && d.minute < OPENS) return `Cerrado ahora, Abrimos hoy, ${clock(OPENS)}${d.early ? ' a ' + clock(d.closes) : ''}`;
  const next = nextOpen(d.day); return `Cerrado ahora, Abrimos ${next === d.day + 1 ? 'mañana' : 'el ' + weekday(next)}, ${clock(OPENS)}`;
}

/* The notice at the top of the order page. */
function notice(t, kitchen) {
  const d = today(t, kitchen), slow = `Ahorita los pedidos tardan de ${d.least} a ${d.most} minutos`;
  if (d.works && d.paused && d.minute < d.closes) return (d.resumes ? `Pausamos los pedidos en línea hasta ${at(d.pausedUntil)}. Intenta de nuevo a esa hora o pide para otro día.` : 'Por hoy ya no recibimos pedidos en línea. Puedes pedir para otro día.') + ` Si es para hoy, llámanos al ${PHONE}.`;
  if (!d.open) return `Ahorita estamos cerrados. ${header(t, kitchen).replace('Cerrado ahora, ', '')}. Puedes mandar tu pedido desde ahora y te lo confirmamos al abrir.`;
  if (d.minute >= d.closes - 30) return `Ya casi cerramos por hoy. Para ver si alcanzamos a preparar tu pedido, llámanos al ${PHONE}.`;
  if (d.minute >= d.closes - d.most) return `${slow} y cerramos a ${at(d.closes)}. Para ver si alcanzamos a preparar el tuyo, llámanos al ${PHONE}.`;
  return [d.early && `Hoy cerramos a ${at(d.closes)}.`, d.most > NORMAL_WAIT[1] && slow + '.'].filter(Boolean).join(' ');
}

module.exports = { PRICES, OPENS, CLOSES, CLOSED_DAYS, HOLIDAY, PHONE, WHATSAPP, GOOGLE_ADS, ORDER_LABEL, META_PIXEL, SHEET_FILE, SOLD_OUT_TAB, NORMAL, MINUTE, dayOf, minuteOf, moment, clock, at, sheetText,
  today, times, meaning, dayMeant, possible, kitchenTookToday, explanation, header, notice };
