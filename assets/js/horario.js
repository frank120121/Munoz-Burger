/* Horario de Muñoz Burger. Lo usan la página principal y la de pedidos.
   CERRADO: fechas especiales en que no abren, formato 'AAAA-MM-DD'.
   Los teléfonos guardan este archivo hasta 4 horas: si lo cambias, sube el número ?v= en las páginas que lo cargan. */
window.HORARIO = (function () {
  const CERRADO = ['2026-12-25'];
  const ABRE = 690, CIERRA = 1320, DAY = 864e5;             // 11:30 am y 10:00 pm, en minutos
  const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
  const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
  const ahora = () => new Date(Date.now() - 7 * 3600e3);    // Nogales, Sonora: UTC-7 todo el año
  const min = d => d.getUTCHours() * 60 + d.getUTCMinutes();
  const fecha = d => d.toISOString().slice(0, 10);
  const normal = d => ![1, 2].includes(d.getUTCDay()) && !CERRADO.includes(fecha(d));
  const texto = t => { const h = Math.floor(t / 60); return (h > 12 ? h - 12 : h) + ':' + String(t % 60).padStart(2, '0') + (h >= 12 ? ' pm' : ' am'); };
  const las = t => (Math.floor(t / 60) === 13 ? 'la ' : 'las ') + texto(t);   // la 1:00 pm, las 8:00 pm

  /* Cocina: lo que cambian solo por hoy en la pestaña Cocina de la hoja de Google (la misma hoja de agotado.js).
     Cada opción dice su día: "45 a 60 minutos (solo mié 30 dic)". Si es de otro día, o la hoja no carga, todo sigue normal. */
  const HOJA = '1msMPwdyjBV4AikarIUsLGgB8bPBlKx3OufZGbnkxC4M', ESPERA = [20, 30];
  const limpio = t => String(t == null ? '' : t).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').trim().toLowerCase();
  let cocina = {}, avisar = () => {}, ultima = 0;
  const opcion = renglon => { const n = ahora(), v = cocina[renglon] || ''; return v.endsWith(`(solo ${limpio(DIAS[n.getUTCDay()]).slice(0, 3)} ${n.getUTCDate()} ${MESES[n.getUTCMonth()]})`) ? v : ''; };
  const minuto = v => { const h = v.match(/(\d+):(\d\d) (am|pm)/); return h ? (h[1] % 12 + (h[3] === 'pm' ? 12 : 0)) * 60 + +h[2] : 0; };
  // Minuto en que cierran hoy. 0: hoy ya no abren.
  function cierra() {
    const v = normal(ahora()) ? opcion('hora de cierre') : '', t = minuto(v);
    return t > ABRE && t < CIERRA ? t : v.startsWith('cerrado') ? 0 : CIERRA;
  }
  // Minutos que tarda un pedido, de tanto a tanto.
  function espera() {
    const t = (opcion('tiempo de espera').match(/^(\d+) a (\d+) min/) || []).slice(1).map(Number);
    return t[0] >= 5 && t[0] < t[1] && t[1] <= 180 ? t : ESPERA;
  }
  // Minuto en que vuelven a recibir pedidos para hoy. 0: no hay pausa. 1440: ya no reciben hasta mañana.
  function pausa() {
    const v = opcion('pedidos en linea'), t = v.startsWith('pausa') ? minuto(v) || 1440 : 0;
    return min(ahora()) >= t ? 0 : t < cierra() - espera()[1] ? t : 1440;
  }

  const abreDia = d => normal(d) && !(fecha(d) === fecha(ahora()) && !cierra());
  const abierto = () => { const n = ahora(); return abreDia(n) && min(n) >= ABRE && min(n) < cierra(); };
  function proximo(desdeHoy) {
    const n = ahora(); let k = desdeHoy ? 0 : 1;
    while (k < 60 && !abreDia(new Date(+n + k * DAY))) k++;
    const d = new Date(+n + k * DAY);
    return { k, texto: k === 0 ? 'hoy' : k === 1 ? 'mañana' : k < 7 ? 'el ' + DIAS[d.getUTCDay()] : 'el ' + d.getUTCDate() + '/' + (d.getUTCMonth() + 1) };
  }
  function estado() {
    const c = cierra(); if (abierto()) return ['Abierto ahora', 'Hasta ' + las(c)];
    const p = proximo(min(ahora()) < ABRE);
    return ['Cerrado ahora', 'Abrimos ' + p.texto + ', 11:30 am' + (!p.k && c < CIERRA ? ' a ' + texto(c) : '')];
  }

  window.munozCocina = r => {
    if (!r || r.status === 'error' || !r.table) return;
    const c = {}; r.table.rows.forEach(f => { if (f.c && f.c[0] && f.c[1]) c[limpio(f.c[0].v)] = limpio(f.c[1].v); });
    if (JSON.stringify(c) !== JSON.stringify(cocina)) { cocina = c; avisar(); }
  };
  function cargar() {
    if (Date.now() - ultima < 20e3) return; ultima = Date.now();
    const s = document.createElement('script'); s.async = true; s.onload = s.onerror = () => s.remove();
    s.src = 'https://docs.google.com/spreadsheets/d/' + HOJA + '/gviz/tq?sheet=Cocina&range=A1:B20&headers=0&tqx=responseHandler:munozCocina&t=' + Date.now();
    document.head.append(s);
  }
  function empezar(f) {   // f: qué hacer cuando la cocina cambia algo
    avisar = f; cargar();
    setInterval(() => { if (!document.hidden) cargar(); }, 60e3);   // revisa cada minuto mientras la página está a la vista
    document.addEventListener('visibilitychange', () => { if (!document.hidden) cargar(); });
  }
  return { ABRE, CIERRA, ahora, min, abreDia, abierto, proximo, estado, cierra, espera, pausa, texto, las, empezar };
})();
