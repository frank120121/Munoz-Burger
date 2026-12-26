/* Productos agotados. Se leen de una hoja de Google con las columnas Producto y Disponible (Sí o No).
   HOJA: el identificador de la hoja, la parte del enlace entre /d/ y /edit. Vacío: todo disponible. PESTANA: el número gid.
   Si la hoja no carga, el formulario muestra todo como disponible. */
window.AGOTADO = (function () {
  const HOJA = '1msMPwdyjBV4AikarIUsLGgB8bPBlKx3OufZGbnkxC4M', PESTANA = '1127102450';
  const limpio = t => String(t == null ? '' : t).normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase();
  let fuera = new Set(), avisar = () => {}, ultima = 0;
  function poner(nombres) {
    const n = new Set(nombres.map(limpio));
    if (n.size === fuera.size && [...n].every(x => fuera.has(x))) return;
    fuera = n; avisar();
  }
  window.munozHoja = r => {
    if (!r || r.status === 'error' || !r.table) return;
    poner(r.table.rows.filter(f => f.c && f.c[0] && f.c[1] && ['no', 'false', 'agotado'].includes(limpio(f.c[1].v))).map(f => f.c[0].v));
  };
  function cargar() {
    if (!HOJA || Date.now() - ultima < 20e3) return; ultima = Date.now();
    const s = document.createElement('script'); s.async = true; s.onload = s.onerror = () => s.remove();
    s.src = 'https://docs.google.com/spreadsheets/d/' + HOJA + '/gviz/tq?gid=' + PESTANA + '&headers=1&tqx=responseHandler:munozHoja&t=' + Date.now();
    document.head.append(s);
  }
  return {
    es: nombre => fuera.has(limpio(nombre)), poner,
    empezar(f) {
      avisar = f; cargar();
      setInterval(() => { if (!document.hidden) cargar(); }, 60e3);   // revisa cada minuto mientras la página está a la vista
      document.addEventListener('visibilitychange', () => { if (!document.hidden) cargar(); });
    }
  };
})();
