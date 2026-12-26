/* Horario de Muñoz Burger. Lo usan la página principal y la de pedidos.
   CERRADO: fechas especiales en que no abren, formato 'AAAA-MM-DD'. */
window.HORARIO = (function () {
  const CERRADO = ['2026-12-25', '2027-01-01'];
  const ABRE = 690, CIERRA = 1320, DAY = 864e5;             // 11:30 am y 10:00 pm, en minutos
  const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
  const ahora = () => new Date(Date.now() - 7 * 3600e3);    // Nogales, Sonora: UTC-7 todo el año
  const min = d => d.getUTCHours() * 60 + d.getUTCMinutes();
  const abreDia = d => ![1, 2].includes(d.getUTCDay()) && !CERRADO.includes(d.toISOString().slice(0, 10));
  const abierto = () => { const n = ahora(); return abreDia(n) && min(n) >= ABRE && min(n) < CIERRA; };
  function proximo(desdeHoy) {
    const n = ahora(); let k = desdeHoy ? 0 : 1;
    while (k < 60 && !abreDia(new Date(+n + k * DAY))) k++;
    const d = new Date(+n + k * DAY);
    return { k, texto: k === 0 ? 'hoy' : k === 1 ? 'mañana' : k < 7 ? 'el ' + DIAS[d.getUTCDay()] : 'el ' + d.getUTCDate() + '/' + (d.getUTCMonth() + 1) };
  }
  function estado() {
    if (abierto()) return ['Abierto ahora', 'Hasta las 10:00 pm'];
    return ['Cerrado ahora', 'Abrimos ' + proximo(min(ahora()) < ABRE).texto + ', 11:30 am'];
  }
  return { ABRE, CIERRA, ahora, min, abreDia, abierto, proximo, estado };
})();
