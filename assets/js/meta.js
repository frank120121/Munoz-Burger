/* Pixel de Meta. Registra visitas y el toque en "Mandar por WhatsApp". No manda nombre, teléfono ni pedido.
   autoConfig en false evita que Meta registre por su cuenta botones y contenido de la página.
   Si la persona apagó las cookies de anuncios en /privacidad/, no se carga nada. */
window.META = (function () {
  let apagado = false;
  try { apagado = !!localStorage.getItem('munoz-sin-anuncios'); } catch (e) {}
  if (apagado) return { contacto() {} };
  const ID = '1643365873765142';
  !function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?
  n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;
  n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;
  t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,
  document,'script','https://connect.facebook.net/en_US/fbevents.js');
  fbq('set', 'autoConfig', false, ID);
  fbq('init', ID);
  fbq('track', 'PageView');
  return { contacto() { fbq('track', 'Contact'); } };
})();
