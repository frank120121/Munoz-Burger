/* De dónde llegó el cliente. Se agrega al final del pedido de WhatsApp.
   Se marca con ?o= en el enlace (google, maps, meta, redes). Los clics de anuncios de Google
   (gclid) y de Facebook o Instagram (fbclid) se reconocen solos. Dura mientras la pestaña siga abierta. */
window.ORIGEN = (function () {
  const NOMBRES = new Map([['google', 'Anuncio de Google'], ['maps', 'Google Maps'], ['meta', 'Anuncio de Facebook o Instagram'], ['redes', 'Facebook o Instagram']]);
  const u = new URL(location.href), p = u.searchParams;
  let o = p.get('o');
  if (!NOMBRES.has(o)) o = ['gclid', 'gbraid', 'wbraid'].some(k => p.has(k)) ? 'google' : p.has('fbclid') ? 'redes' : null;
  try { if (o) sessionStorage.setItem('munoz-origen', o); else o = sessionStorage.getItem('munoz-origen'); } catch (e) {}
  // Se quita la marca de la dirección para que no viaje si el cliente comparte el enlace
  if (p.has('o')) { p.delete('o'); try { history.replaceState(null, '', u); } catch (e) {} }
  return NOMBRES.get(o) || '';
})();
