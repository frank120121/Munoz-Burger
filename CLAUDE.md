# Muñoz Burger, munozburger.com

Static site on GitHub Pages. No framework and no build step. **Merging to `main` publishes the live site.** This repo is public: never commit customer data, sales figures, ad costs, internal policies or credentials.

## How to work with the owner (Francisco)
- Talk to him in simple English. All site and customer copy is in Mexican Spanish, informal (tú).
- Start from the latest `origin/main` on a new branch. Run the tests, show him a preview, and wait for a clear yes before merging to `main`. Each publish needs its own yes.
- After merging, wait for the Pages deploy to finish and check the live page. Browsers can keep the old page for about 10 minutes.
- His time zone is America/Hermosillo (UTC-7 all year).

## Business facts
- Pickup and dine-in, Av. Álvaro Obregón 4257, Nuevo Nogales, Heroica Nogales, Sonora 84093. Phone and WhatsApp 631 320 8279.
- Open Wednesday to Sunday, 11:30 am to 10:00 pm. Closed Monday and Tuesday.
- Copy rules: say "carne 100% Sonorense, siempre fresca, nunca congelada". No discounts, promotions or offers. The home page sells combos, not individual items. Do not change payment wording without asking him.
- Lemonades use real yellow lemon squeezed to order.
- Link to write a Google review: https://g.page/r/Cd-TaUIihPVgEBM/review (no page uses it yet).

## Files
- `index.html`: home page.
- `pedir/index.html`: order form. Menu, prices and logic are in its script (`PRODUCTOS`, `BEBIDAS`, `PAPAS`, `EXTRAS`, `OPCIONES`, `VASOS`). If a price changes, update the home page too.
- `privacidad/index.html`: privacy notice and the switch that turns off ad cookies. Update it if data use changes.
- `assets/js/horario.js`: hours, `CERRADO` for special closing dates, and what the kitchen changed for today (the `Cocina` tab).
- `assets/js/origen.js`: where the customer came from, for the `Origen:` line.
- `assets/js/meta.js`: Meta pixel (PageView, and Contact on send).
- `assets/js/agotado.js`: reads sold-out products from a Google Sheet.
- `sw.js`: only removes an old cached version of the site. Do not delete it.
- `_tests/`: the tests. GitHub Pages does not publish folders that start with `_`.
- `assets/images/logo/munoz-burger-logo.png`: the large original logo. No page uses it: keep it to make other sizes. Any other picture that no page uses can go.
- `www.munozburger.com` and `http://` go to `https://munozburger.com`. That is set in Cloudflare (a `www` record and "Always Use HTTPS"), not here.
- Phones and Cloudflare keep files in `assets/` for up to 4 hours. When a script there changes, raise its `?v=` number in every page that loads it (`horario.js?v=2`), and keep the old functions working: a page saved in a phone can load the new file. Publish the script first, then the pages that need it.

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

## Kitchen controls (Cocina)
- A tab named `Cocina` in the same Google Sheet. Column A has the names `Pedidos en línea`, `Tiempo de espera` and `Hora de cierre`. Column B has the choice. The lists of choices are in hidden columns.
- Every choice ends with its day: `45 a 60 minutos (solo mié 30 dic)`. The site ignores it on any other day, so nothing stays on by mistake. No tab, no sheet, or a text the site does not know: a normal day.
- `Pausa hasta las 8:00 pm` or `Pausa el resto del día`: no pickup times for today. Orders for another day and "Agregar a mi pedido" still go out.
- `45 a 60 minutos` changes the "Lo antes posible" text, the first pickup time, and the last moment to order (closing time minus the longest wait).
- `Cerramos a las 8:00 pm` changes the header on both pages and the last pickup time. `Cerrado por hoy` closes the whole day.
- When the kitchen takes away today's times, the page asks for a new time. It never picks another day by itself.
- Anyone can read the sheet, so no private notes in it. Only the staff can edit it: "Anyone with the link" must be Viewer.

## Links with a source
`?o=google`, `?o=maps`, `?o=meta` (Meta ad), `?o=redes` (Instagram or Facebook, not an ad). `?c=munoz`, `original`, `jalapeno` or `kids` opens the form with that combo. Google click IDs and `fbclid` are detected without a tag.

## Tests
- `npm test --prefix _tests` runs all of them in about a minute. Everything must pass before every preview and before every publish. GitHub also runs them on every push and shows a red X if something broke, but it only warns: it does not stop a publish.
- They use the real pages in a pretend phone, with a pretend clock, Google Sheet and WhatsApp. Nothing leaves the computer, so no order is sent and no conversion is counted.
- `pickup-time.test.js` plays thousands of invented visits: days pass, the kitchen changes its mind, the customer picks times. It compares every screen with `rules.js`, which has the prices, the hours and the pickup-time rules written a second time. It does not depend on how `hora()` is written, so that code can be rewritten safely.
- `order.test.js`: totals, the exact WhatsApp message, missing answers, repeating, and adding to a sent order. `sold-out.test.js`: the sheet. `kitchen.test.js`: the kitchen controls. `site.test.js`: every page at 320 and 390 px and on a computer, and the same prices and hours in every place.
- Only some of them, while working: `npm test --prefix _tests -- order.test.js`, or `npm test --prefix _tests -- --test-name-pattern="Kids Meal"`.
- A test fails: fix the page. Change a test or `rules.js` only when Francisco decided a change, and tell him. Never remove a test to make the rest pass.
- A new rule, or a bug that was fixed, needs its own test. Break it on purpose once, to see the test fail.
- On a computer without Playwright: `npm install --prefix _tests`, then `npx --prefix _tests playwright install chromium`.

## Check before showing a preview
- The tests pass.
- Look at the change yourself on a phone screen and on a computer. The tests do not judge how it looks.
- The tests do not cover a real iPhone or Android, WhatsApp really opening, the real Google Sheet, or Google and Meta receiving the conversions.
- Do not send test orders on the live site: they count as conversions in Google Ads and Meta.
