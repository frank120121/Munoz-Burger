# Muñoz Burger, munozburger.com

Static site on GitHub Pages. No framework and no build step. **Merging to `main` publishes the live site.** This repo is public: never commit customer data, sales figures, ad costs, internal policies or credentials.

## How to work with the owner (Francisco)
- Talk to him in simple English. All site and customer copy is in Mexican Spanish, informal (tú).
- Start from the latest `origin/main` on a new branch. Test, show him a preview, and wait for a clear yes before merging to `main`. Each publish needs its own yes.
- After merging, wait for the Pages deploy to finish and check the live page. Browsers can keep the old page for about 10 minutes.
- His time zone is America/Hermosillo (UTC-7 all year).

## Business facts
- Pickup and dine-in, Av. Álvaro Obregón 4257, Nuevo Nogales, Heroica Nogales, Sonora 84093. Phone and WhatsApp 631 320 8279.
- Open Wednesday to Sunday, 11:30 am to 10:00 pm. Closed Monday and Tuesday.
- Copy rules: say "carne 100% Sonorense, siempre fresca, nunca congelada". No discounts, promotions or offers. The home page sells combos, not individual items. Do not change payment wording without asking him.
- Lemonades use real yellow lemon squeezed to order.

## Files
- `index.html`: home page.
- `pedir/index.html`: order form. Menu, prices and logic are in its script (`PRODUCTOS`, `BEBIDAS`, `PAPAS`, `EXTRAS`, `OPCIONES`, `VASOS`). If a price changes, update the home page too.
- `privacidad/index.html`: privacy notice and the switch that turns off ad cookies. Update it if data use changes.
- `assets/js/horario.js`: hours, and `CERRADO` for special closing dates.
- `assets/js/origen.js`: where the customer came from, for the `Origen:` line.
- `assets/js/meta.js`: Meta pixel (PageView, and Contact on send).
- `assets/js/agotado.js`: reads sold-out products from a Google Sheet.
- `sw.js`: only removes an old cached version of the site. Do not delete it.

## Order form rules
- The order is sent as a prefilled WhatsApp message. Order of lines per item: Sin, Agregar, Extra, Otro cambio, papas, bebida. The kitchen depends on this format.
- Drink, fries (on combos) and name are required. Paid options are never preselected.
- Combos ask "¿Tus papas van a ser Con Todo?". Kids Meal shows a simple list with plain fries selected.
- "Hazla triple" is one extra patty, +$30, without extra cheese. The message says `Extra: carne`.
- Caramelized onion, ketchup and mustard are free add-ons. Lettuce plus tomato is one $10 charge.
- Con mineral is +$10, except on Cold Brew and sodas.
- Pickup times refresh while the page is open and are checked again on send. Never move a customer to another day without asking. Each option's value is its real date and minute (`2026-12-31 780`) or `ya`; compare values, never the text, and write the message from `horas`.
- Only a sent order counts as a conversion. WhatsApp questions do not.
- After sending, for 3 hours, the page offers "Agregar a mi pedido". That message starts with `*AGREGAR A MI PEDIDO*` and is not counted as a conversion. The limit also applies while the page stays open: after it, what they were adding becomes a new order, the page asks for the pickup time, and it counts as a conversion.
- `BEBIDAS`, `PAPAS` and `VASOS` positions are saved in customers' phones (`munoz-pedido` in localStorage). Do not reorder or remove entries. Change the `ORDEN_` lists to change what is shown first.
- A complete item shrinks to a short row (name, summary, price) when the customer taps "Listo", taps "Agregar otro combo", adds or duplicates an item, or moves to another item. Never while they are choosing in it. Incomplete, sold-out or unread-notice items stay open. The state is `corto` and is not saved in the phone.
- On touch screens never focus a `<select>` from code: iPhone opens the menu by itself.

## Sold out (Agotado)
- The sheet has Producto and Disponible (Sí or No). Names must match exactly. If the sheet does not load, everything shows as available.
- Classic Lemonade out: all lemonades and 50/50 are out. Cold Brew out: 50/50 is out.
- Cheese Fries out: Con Todo and Vaso de queso are out (same cheese). `Queso` is only the burger cheese.
- Papas sencillas out: no fries at all. Combos and Kids Meal are still sold, without fries, for $50 less.
- An ingredient that is out: the burger goes without it and the message says `(agotado)`. Jalapeño out also turns off the Jalapeño burger.

## Links with a source
`?o=google`, `?o=maps`, `?o=meta` (Meta ad), `?o=redes` (Instagram or Facebook, not an ad). `?c=munoz`, `original`, `jalapeno` or `kids` opens the form with that combo. Google click IDs and `fbclid` are detected without a tag.

## Check before showing a preview
- Totals and the full WhatsApp message, with several items.
- Missing drink, fries and name. Repeat order. Adding to a sent order. Sold-out cases, and the sheet failing to load.
- Phone at 320 and 390 px, and desktop. No JavaScript errors. A touch device with no menus opening by themselves.
- Do not send test orders on the live site: they count as conversions in Google Ads and Meta.
