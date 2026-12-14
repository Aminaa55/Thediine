# The Diine — Catering Website & Order Management System

Website and order management for The Diine, a home-catering business in Egypt.
Replaces manual order-taking over Instagram DMs.

## Status

**Customer site complete, admin nearly so.** Homepage, menu, product pages, the
four-step event journey, the cart and both checkouts work against the real
catalogue, with event food priced by guest count. Admin covers the day's work:
orders, statuses, payment verification, the kitchen list, the menu itself, and
Settings -- the business's own rules, editable without a developer. Analytics is
what remains.

| | |
|---|---|
| [`docs/spec.html`](docs/spec.html) | **Product specification (rev 3)** — source of truth for scope and business rules |
| [`docs/plan.html`](docs/plan.html) | Original plan — still current for stack, costs and build phases |
| [`docs/source-menu-full-buffet.pdf`](docs/source-menu-full-buffet.pdf) | Menu as supplied (image-only, no text layer) |
| [`prisma/schema.prisma`](prisma/schema.prisma) | Data model |
| [`prisma/catalogue.ts`](prisma/catalogue.ts) | The menu as data — readable, reviewable |
| [`src/app`](src/app) | Customer website — home, menu, product, cart, checkout |
| [`preview/index.html`](preview/index.html) | Static clickable preview of the site, for review before deployment |
| [`preview/admin.html`](preview/admin.html) | Static clickable preview of the admin dashboard, on sample orders and the real menu |

## The catalogue

À la carte, plus finger food. Every dish is an individual product; the only
packages are the five finger food packages, each a product with a fixed price
for a guest count.

| Category | Products | Price rows |
|---|---:|---:|
| Main Courses | 25 | 25 |
| Side Dishes | 20 | 28 |
| Finger Food | 15 | 21 |
| Frozen & Ready to Cook | 20 | 20 |
| Salads | 8 | 8 |
| Desserts | 23 | 24 |
| Kahk | 11 | 11 |
| **Total** | **122** | **137** |

Finger Food is the menu supplied in November 2026, in two sections. **By the
kilo & by the piece** is the priced list: nine products, four of them sold by
filling (salty profiteroles, sambousak, mini soirée buns, and mini pizza by
topping). **Packages** are five: 50 guests at 40,000 EGP, 70 guests at
56,000, and three seafood packages, for 50, 70 and 100 guests at 70,000, 98,000
and 140,000 (split into separate packages in December 2026) — each a product at its fixed price whose sections (buns, sticks, cups, kobeba & hawawshi,
desserts) the customer fills from the finger food pool: the same number per
section as the package carries, chosen from what the menu pages list for that
section. Smoked salmon and shrimps are offered only in the seafood package.
The candy bar carries no prices and is a fourth quoted extra on the event
journey, beside décor, setup and staff. Nothing in Finger Food follows the
event guest-count ladder: a customer orders more kilos, or the package sized
for the table.

Frozen & Ready to Cook is the Arabic "أكل جاهز على التسوية" list, translated:
twenty priced dishes, sold frozen for the customer to cook — béchamel, lasagna,
goulash trays, kofta, chicken, hawawshi, kobeba, mombar. The bakes are sold as
a big tray, the meat and chicken by the kilo, stuffed pigeon as 3 pairs, and
three dishes by the piece. Sambousak and vegetable spring rolls are on the list
without a price and are left out until one is given. Several dishes also exist
on the cooked menu at other prices; the frozen versions are separate products.
Like Finger Food, nothing here follows the event ladder.

Kahk (December 2026) is sold by the kilo, plus two assorted boxes, and is
announced to customers once in a pop-up. Price revisions to dishes a deployed
database already holds are applied once, on the next deployment, by
`prisma/revisions.ts`; everything else in `bootstrap.ts` still only adds.

Prices and portions are the confirmed revision supplied by the business.
Seven dishes sell by size rather than at one price — Mahshi, Noodles, Spring
Rolls, Cream Spinach with Chicken, Lasagna, Negresco and Tres Leches — and where
the portion differs by size it is stated in the size's own name, because a size
carries no unit of its own. Eleven main courses carry required accompaniment
choices; all cost 0 EGP, per instruction. Verified end to end against a real
PostgreSQL instance.

Six dishes have been retired (archived, never deleted, so past orders still read
correctly): Vine Leaves, 12 Lotus Cinnabons, Lotus Brownies, Profiteroles with
Kunafa & Pistachio Sauce, Mini Bites Baklava with Lotus, and the Bonbon Chocolate
Box. Warak 3enab remains, as a size under Mahshi.

## Confirmed business rules

| | Normal | Event |
|---|---|---|
| Minimum notice | 48h, via a daily cut-off | 5 days |
| Daily capacity | 3 orders (pickup included) | manual confirm; Block Day / Keep Day Open |
| Free cancellation until | 24h before | 48h before |
| Late cancellation | 20%, calculated and recorded | 20%, calculated and recorded |
| Minimum order value | none | none |

Event food is **priced by guest count**, separately from normal orders — see
below. Events take a maximum of **100 guests**, enforced by the shared validator used by
both the browser and the server, and backed by the editable `event_max_guests`
setting. A normal order and an event request can exist **at the same time** in one cart,
as separate sections with separate rules — they never merge, and each checks out
under its own terms. Serving setup (returnable or disposable) is chosen on every
order. Payment is
recorded, never processed: cash and InstaPay live, card structured but off.
InstaPay verification is separate from order confirmation, and payment status is
independent of order status. Customers cannot self-cancel. English at launch,
with an Arabic field on every name and description.

## Event pricing

An event portion of a dish is cooked for the whole guest list, so it does not
cost what the same dish costs in a normal order. **Normal orders always use the
stored menu price and are never touched by any of this.**

The shared ladder, as supplied by the business:

| Guests | Multiplier | | Guests | Multiplier |
|---|---|---|---|---|
| 1–10 | 1× | | 51–60 | 3.5× |
| 11–20 | 1.5× | | 61–70 | 4× |
| 21–30 | 2× | | 71–80 | 4.5× |
| 31–40 | 2.5× | | 81–90 | 5× |
| 41–50 | 3× | | 91–100 | 5.5× |

It is **not** hard-coded into any dish. It lives in `EventPriceTier`, one row per
band, editable from admin — so every dish can be repriced at once. Each product
then carries:

| Field | Meaning |
|---|---|
| `basePrice` / variant `price` | The normal order price. Never derived. |
| `eventPricingEnabled` | On by default. Off means events pay the normal price. |
| `eventTiers` | This dish's own bands, **replacing** the shared ladder for it. |
| `eventPricingNote` | Why this dish scales the way it does. Admin-only. |

A product's own bands replace the shared ladder rather than merging with it — a
partial ladder would leave guest counts silently unpriced. Each band carries
either a multiplier or a flat price, so a dish whose ingredient cost does not
scale smoothly can be given real figures instead of a factor.

No dish has been given an exception. All 72 follow the shared ladder until the
business says a particular dish scales differently.

Multipliers are integers (`multiplierBp`, 10000 = 1×) and prices stay in
piastres, so no event price is ever computed through a float. `src/lib/event-pricing.ts`
holds the arithmetic and is used by both the browser and the server: the menu
recalculates instantly when the guest count changes, and `resolveCart` recomputes
the same figures server-side, which is what a customer is actually charged.

Table décor, event setup and serving staff stay **quote-only** and are never in
the food subtotal.

### Still to confirm about event pricing

- Whether the ladder is right for every dish, or which dishes need their own
  bands. Desserts and dishes with expensive ingredients are the likely first
  exceptions.
- What one event "unit" is. The multiplier scales the price of one line; what a
  1× portion physically is remains the unanswered selling-unit question, and a
  customer adding two of a dish gets two scaled portions.
- Whether an event under ten guests should really pay the normal price (1×), or
  carry a minimum.

## Checkout

Two checkouts, never one. A customer holding both a regular order and an event
request sends them separately and gets **two records with two order numbers**;
neither ever merges into the other.

| | Normal order | Event request |
|---|---|---|
| Page | `/checkout` | `/checkout/event` (step four of the event journey) |
| Number | `TD-260829-01` | `EV-260829-01` |
| Written as | `NEW` | `REQUESTED` — a request, never an instant booking |
| Asks | delivery or pickup, date, time, serving setup, name, mobile, optional email, address and area for delivery, payment method | serving setup, name, mobile, optional email, payment method |
| Reviews | every line, subtotal, delivery | occasion, date, time, guests, venue, dishes, food subtotal, the quote-only extras |

The **48-hour notice** and the **three-orders-a-day limit (pickup included)** are
enforced twice: in the browser as you type, and again inside the transaction that
writes the order, where the day's orders are re-counted so two people cannot both
take the last slot. Full days come back to the browser as unavailable, with the
reason. An event request is not counted against the normal daily limit.

Delivery areas and their fees are **configurable and unpopulated**. Until they are
supplied a delivery order records its fee as *unknown* — not zero — the total says
"before the delivery fee", and the customer is told it is confirmed when we call.
Add areas and the fee is charged, the area becomes required, and the wording
disappears on its own.

Time slots work the same way: a list when `TimeSlot` rows exist, a plain time
field until then.

### Payment

Payment status is **independent of order status** everywhere. A delivered order
can be unpaid; confirming a payment never moves an order along.

| Method | At checkout | Payment status when placed |
|---|---|---|
| Cash | Reads "Cash on delivery" or "Payment on pickup", following the fulfilment | `UNPAID` |
| InstaPay | Shows the transfer details and says plainly that choosing it does **not** mean the money arrived; takes an optional transfer reference | `AWAITING_VERIFICATION` |
| Card | **Paused.** Not shown to customers at all — see below | — |

`AWAITING_VERIFICATION → PAID` is a **manual** step. Nothing automatic ever marks
an InstaPay order paid: someone checks the transfer arrived and confirms it. The
transitions live in [`src/lib/payments.ts`](src/lib/payments.ts), which is
deliberately **not** a server action — nothing a customer's browser can reach may
mark an order paid. The admin dashboard calls it in the next phase.

The InstaPay account details are the `instapay_account_details` setting, empty
until supplied and editable from admin — never in the source. **No card details
are collected or stored anywhere.** When card is switched on it goes through a
payment provider, and only the provider's reference is recorded.

The confirmation page is reached by an unguessable token rather than the order
number, so nobody can read someone else's order by counting upwards.

### Card payments — Paymob (paused)

Card is **switched off and hidden**. It does not appear at checkout, not even as
"coming soon", and **no Paymob environment variable is needed for the site to
run**. The integration below is built, tested and untouched, waiting behind one
switch: `CARD_PAYMENTS_PAUSED` in [`src/lib/paymob.ts`](src/lib/paymob.ts). Set it
to `false`, supply the keys, and card comes back exactly as described here.

**The site never sees a card.** Card payments use Paymob's **hosted** Unified
Checkout: the customer is sent to Paymob's own page to enter their card, and the
only things ever stored here are Paymob's own references. No card number, expiry
or CVV touches this site, this server or this database.

The flow:

1. the order is written first, `UNPAID`, so nothing is lost if the payment fails;
2. an *intention* is created with Paymob for that order's exact total, taken from
   the order we just wrote — never from the browser;
3. the customer is redirected to Paymob's hosted checkout;
4. Paymob reports the outcome **twice** — a server-to-server webhook and a signed
   redirect back — and **both are verified by HMAC-SHA512** before anything
   changes.

`POST /api/paymob/webhook` is the authority; `GET /api/paymob/return` handles the
customer coming back and runs the identical verification, so the confirmation page
is right immediately and the flow can be tested before the site has a public URL.
Either way the same four checks must pass before an order is marked paid:

1. the signature verifies (constant-time comparison);
2. the reference matches an order we are expecting to be paid;
3. the amount settled **equals the order's own total**;
4. the transaction is a clean success — not pending, errored, voided or refunded.

A repeated callback is harmless: an order already paid is not paid again. Every
callback is recorded in `PaymentEvent` — verified or forged, applied or not —
with the reason, so there is always a record of what arrived.

**Nothing here can move an order's status.** A paid order is not a confirmed one.

**Test mode is enforced, not assumed.** `PAYMOB_MODE` must be set to `live`
deliberately; anything else means test. A live-looking key while in test mode is
refused outright, checkout shows a **Test mode** badge on the card option with a
plain warning, and the mode is recorded on every order so a test payment can
never be mistaken for a real one.

Card only appears to customers when a provider is fully configured **and** the
`payment_card_enabled` setting is not `"false"`. Missing any one credential and it
falls back to "Coming soon" on its own.

Credentials live in the environment and **never** in the repository — see
[`.env.example`](.env.example) for the names. `PAYMOB_SECRET_KEY` and
`PAYMOB_HMAC_SECRET` are server-only and are never sent to a browser; the build
was checked to confirm none of them reach the client bundle.

## Admin

At `/admin`, behind a password. Never indexed, and the customer chrome stands
down inside it.

| Screen | What it is for |
|---|---|
| **Today** | What is waiting on someone — event requests, payments to verify, new orders — and what is going out today |
| **Orders** | Every order, filtered by type, status, payment status or date, and searchable by number, name or mobile. Filters live in the address, so a view is a link |
| **Order** | Everything about one order, and everything that can be done to it |
| **Kitchen** | What to cook on a day, totalled by dish and broken down by order |
| **Menu** | Every dish: price, availability, selling unit, allergens, priced choices, event bands, and the courses they sit in |
| **Settings** | The rules the site runs on: ordering, delivery and pickup, the calendar, events, payment, serving setup and contact details |

**Order status and payment status are separate panels, on purpose.** Moving an
order along never touches the money, and confirming a payment never moves the
order. Confirming an InstaPay transfer is the manual step the whole payment
design rests on: someone looks at the transfer, sees the money, and says so.

An order only moves along a path it is allowed to take — a pickup order is never
sent "out for delivery" — and the server refuses an illegal jump even if asked
directly. Every move is written into the order's history with who made it.

**Accepting an event request** is where a request becomes a booking, so it is
also where the day is decided: *block the day* closes that date to normal orders,
*keep the day open* leaves them coming. Nothing else in the system blocks a date.

**Cancelling** shows the terms first, records the reason, whether it was inside
the free window, and the late-cancellation charge. The charge is **calculated and
recorded, never collected** — there is no deposit and no card on file, so it is a
note for the conversation that follows.

**The kitchen list** answers two questions at once. Each dish leads with its
total across every order, because that is how it is cooked; underneath it, that
total is broken down by the orders it belongs to — order number (clickable),
quantity, whether it is a regular order or an event, the variation, and any
special instruction, which is given real weight rather than a footnote. A dish
ordered in more than one form also carries a sub-total per form, and a day
holding both kinds of order says how the total splits. Only confirmed work
appears: an event request nobody has accepted is not something the kitchen
should be cooking. **Print the prep sheet** gives a clean sheet to work from —
the chrome, the navigation and the side panel come off, and a dish is never
split across two pages.

**On the order page there is one obvious next step**, and everything else is
quieter than it. Confirm leads on a new order; on an InstaPay transfer waiting
to be checked, marking it paid does. Corrections sit behind a disclosure, and
the two that undo something — refunding, taking a paid order back to unpaid —
ask before they apply, as cancelling already did. There is a WhatsApp action for
the customer, a delivery address you can copy or open in Maps, and anything the
customer asked for is carried in a banner at the top rather than buried.

### Menu management

At `/admin/menu`. The list is grouped by course, has a **search** for finding one
dish among seventy, and leads with what still needs deciding: dishes whose
**allergens have never been checked**, dishes carrying a **note from setup**, any
dish with **no price**, and a **selling unit** only where the business has said
that dish needs one. Those counts are the filters -- clicking one narrows the
list -- and the filter lives in the address, so a view is a link.

**Available and unavailable is not retiring.** Availability is the daily edit:
one click from the list, or an Available / Unavailable control on the dish. The
dish stays on the menu, stays in the database, and every order that contains it
is untouched; it simply cannot be ordered today. Retiring is a separate,
confirmed action at the bottom of the dish, and even that only archives.

**Editing a dish never rewrites history.** Prices, names and options are copied
onto an order when it is placed, so changing the price of Lasagna today leaves
every past order exactly as it was. This is tested, not assumed.

Inside a dish:

- **The dish** -- name, description, course and the regular price (typed in
  pounds, held in piastres): the handful of things that change most often, and
  nothing else.
- **Availability** -- Available or Unavailable, plus whether it leads the
  homepage.
- **Serving and order details** -- selling unit, whether this dish is one that
  needs a unit at all, whether the unit is confirmed, the serving range, the
  smallest order and the step, and a private note. A selling unit is never
  invented, and a missing one is only flagged where the business has said that
  dish needs one -- nothing is chased just to clear a warning.
- **Priced choices** -- a dish has either one price or a set of priced choices,
  never both; adding the first choice clears the single price. **A choice that
  has been ordered before cannot be removed** -- it can only be switched off --
  because removing it would break the orders that contain it.
- **What comes with it** -- the free choices a customer makes, each of which can
  be switched off when the kitchen runs out of it.
- **Allergens** -- tagged from the menu wording during setup and marked
  unchecked until someone confirms them against a recipe.
- **Event pricing** -- whether the dish scales by guest count at all, and either
  the shared ladder or bands of its own (a multiplier or a flat price per band).
  Every band is shown **in this dish's own money** -- 11--20 guests at 1.5x on a
  1,000 EGP dish reads 1,500 EGP -- and the amounts follow the price as it is
  typed, before anything is saved. A dish sold as priced choices prices its
  events from the **chosen** choice, not from a general price it does not have.
  **Overlapping bands are refused**, so a guest count can only ever fall in one
  band. Normal prices are untouched by any of this.

**A dish is retired, never deleted.** It leaves the customer menu and stays on
every order it was ever part of. Courses are renamed, reordered and hidden at
`/admin/menu/categories`.

### Settings

At `/admin/settings`: a list down the side, one page at a time, and a save per
card. Business details first -- the plainest facts about the business, not an
afterthought. A gold dot in the list marks a section still holding a decision.

| Section | What it holds |
|---|---|
| **Business details** | The WhatsApp number, Instagram and email the site shows |
| **Ordering** | Notice period, orders a day, whether a pickup counts towards the day, a minimum order, and the cancellation windows and percentage |
| **Delivery & pickup** | Delivery areas and their fees, whether pickup is offered, and the hours orders go out in |
| **Calendar & capacity** | The days of the week you work, and a calendar of the weeks ahead where one date can be closed or given its own capacity |
| **Events** | Event notice, the guest limit, the cancellation window, what accepting an event does to the day by default, and event prices by guest count |
| **Payment** | Every way to pay, including ones the business adds itself |
| **Serving setup** | Every way the food can be served, including ones the business adds itself, and the policy customers read |

**Event prices are set in money, never in multipliers.** One shared ladder has
to price seventy dishes at seventy different prices, so what it holds is a
ratio -- but a ratio is not how anyone thinks about food. So it is set against
one price: *a dish that normally costs 1,000 EGP costs 1,500 for 11--20 guests*.
Every other dish moves in the same proportion, the page shows what that means
for two real dishes, and the multiplier stays where it belongs -- in the
database. A dish with its own event prices ignores the ladder entirely.

**Payment methods and serving options are rows, not code.** Cash, InstaPay and
Card are built in and marked as such; anything else the business adds is its
own. A **manual** method is money that arrives outside this website and is
confirmed by a person -- it can be added and offered immediately. An
**integrated** one needs a provider built and connected, so it can be described
here but never switched on from here: Card stays paused and unavailable to
customers. The last enabled method cannot be switched off, and neither can the
last serving option.

**Every one of these is a real rule, not a number on a page.** The notice period
decides which dates a customer can pick and is re-checked when the order is
written; the daily capacity is re-counted inside the write transaction; a day of
the week switched off closes it; pickup switched off is refused server-side even
if the form is stale; a time outside the hours is refused the same way. The
customer site reads the same values, so the sentence a customer reads about
notice is the sentence the server enforces.

**Nothing here rewrites an order that already exists.** An order snapshots the
fee it was charged, the area and time it chose in words, the price of every dish,
the multiplier an event was priced at, and the cancellation charge worked out at
the moment it was cancelled. Changing a fee, a ladder or a cancellation rule
changes what happens next and nothing that has already happened -- and that is
covered by a test that changes each of them and checks a placed order afterwards.

**What Settings deliberately does not decide**: the delivery areas and their
fees, the hours orders go out in, the returnable-dish policy, and a contact
email. Nothing invents a deposit, a return period or a late fee for returnable
dishes -- those have not been decided, so the admin does not present them as
rules.

### New order alerts

Every order and event request placed on the website is emailed to the business
the moment it is written, from [`src/lib/notify.ts`](src/lib/notify.ts). The
email carries everything the kitchen needs — customer, mobile with a WhatsApp
button, date and time, address or venue, every dish with its choices, the
totals, how it is being paid — and a link to the order in admin.

The address is a setting, under Settings > Business details > New order alerts,
with a button that sends a test email. Empty falls back to the contact email.
Sending goes through [Resend](https://resend.com) and needs `RESEND_API_KEY`
in the deployment; `ORDER_NOTIFY_FROM` optionally sets the sender (see
`.env.example` for the test-sender limitation). The email is sent after the
customer already has their confirmation and can neither delay nor fail an
order: a problem is logged and the order stands.

### Getting in

Admin needs `ADMIN_SESSION_SECRET` (any long random string) and an account:

```bash
npm run admin:create -- "Your Name" you@example.com 'a long password'
```

Passwords are stored as a scrypt hash with a per-password salt — never in plain
text, never reversible, never logged. The session is a signed cookie carrying
only an id and an expiry. Without the secret nobody can sign in, and the customer
site is unaffected.

Each page checks for itself rather than trusting the layout: a layout renders
around a page, it does not stand in front of it. Every action re-checks too,
because a server action is a public endpoint.

## Assets

The official logo (`public/brand/`) and four real photographs (`public/gallery/`)
are in place, supplied by the business. The logo is used exactly as given —
never recreated or redrawn — with its flat background keyed out so it sits on any
cream. The photographs are seeded as `GalleryImage` rows with alt text, captions
and ordering, all editable from admin. Our Work hides itself entirely when there
are no images, so a customer never sees an empty frame.

## Deliberately absent

Nothing has been invented to fill a gap.

- **Selling units** — SUPPLIED. Every dish now carries the portion the business
  gave: "Serves 5", "1 kg / serves 5", "25 pieces". The three that sell by size
  state the portion in the size name instead.
- **InstaPay details, serving-setup policy** — settings exist with empty values
  rather than made-up defaults.
- **Allergens** — 50 tags, pre-tagged only from ingredients named in the menu
  text, every one marked unreviewed. Gluten and egg are under-tagged on purpose:
  they need recipe knowledge, not menu wording.
- **Delivery areas, fees, the hours orders go out in** — editable in Settings and
  not supplied. Checkout works without them: the fee is recorded as unknown
  rather than as zero, and any time of day can be asked for.
- **InstaPay account details** — the setting exists and is empty. Nothing about
  the account is written into the source.
- **Per-dish event scaling** — the structure is there, no dish has been given an
  exception, because none has been supplied.

Items still open are listed in section 10 of the spec.

## The customer journey, against the rules

The normal order is wired to Settings and to the Menu, and every rule is
enforced twice: as the customer answers, and again inside the write.

- **As it is answered.** A date or a time is checked the moment it is chosen —
  a full day, a day the business is closed, a time outside its hours, a date
  inside the notice period. Being told on the last click, after typing an
  address, is the worst possible moment to hear it. Everything else waits for
  Place, so the form does not scold someone mid-sentence.
- **Before it is answered.** Under the date field: which weekdays are closed,
  which nearby dates are full or not being cooked, and the next three dates
  that can actually be taken, each one a chip that fills the field.
- **Menu availability.** An unavailable dish is never dropped quietly: the line
  is struck through, says *"X is currently unavailable and will not be included
  in this order"*, carries a Remove, and leaves the subtotal.
- **What an order records.** The area name and its fee, the time, the price of
  every dish, and the names of the payment method and serving option it was
  placed with — including ones the business added itself. The confirmation and
  the admin both read those names, so nothing renames itself later.
- **Payment wording follows the method.** Cash reads differently for delivery
  and pickup; anything settled before delivery repeats the details it was given
  and says plainly that the payment is not made yet.
- **Every customer-facing number comes from Settings** — the notice period, the
  hours, the guest limit, the contact details. There is no rule written into the
  customer pages any more.

## What the website does

- **Homepage** with the two paths: *Order from The Diine* and *Plan an Event*.
- **Menu** across all six categories, with a sticky category strip, plus a page
  per category.
- **Product pages** with required choices, priced variants, allergens, quantity,
  special instructions and Add to Cart. Price updates live; Add to Cart stays
  locked until every required choice is answered.
- **Cart** showing each line's chosen options, editable quantities, removal and
  a subtotal — with the event request as its own section beside it.
- **Two checkouts**, one per order type, each writing its own record with its own
  order number, and a confirmation page that states order status and payment
  status separately.
- **An admin dashboard** for the day's work — see above.

Every dish, price, choice and category comes from the database. Nothing about the
menu is written into the interface, so admin edits appear on the site immediately.

**Missing information is omitted, never shown as a placeholder.** Selling units and
serving sizes are absent from the catalogue, so the customer simply does not see
them — no "TBD" reaches a customer.

**Product photography** is not yet supplied. Each dish shows a branded placeholder
derived from its name; setting `Product.imageUrl` replaces it with a photograph
with no code change.

**The cart stores references, not prices.** Only ids and quantities go into the
browser; every name and price is resolved from the database each time the cart is
shown, so a stale cart can never display an old price.

## Deploying

The first deployment sets the database up by itself. Vercel runs the
`vercel-build` script, which does four things in order:

```
prisma generate        # the database client
prisma db push         # create any missing tables
tsx prisma/bootstrap.ts  # add any missing data
next build             # build the site
```

`prisma db push` is used WITHOUT `--accept-data-loss`, so it will refuse and fail
the deployment rather than drop a column that holds data.

### The bootstrap only ever adds

[`prisma/bootstrap.ts`](prisma/bootstrap.ts) fills an empty database with the
menu, the categories, the prices, the product options, the allergens, the event
pricing ladder, the settings and the photograph records. It **never updates,
never deletes and never overwrites**, so running it again — on every redeploy —
does nothing at all once the database is set up:

- the menu cannot be duplicated;
- a price, a setting or a caption edited in admin is not reverted;
- a dish added in admin is left alone;
- no real order, order line, customer or payment is touched;
- **no test orders, customers or payments are ever created.**

It is deliberately not the same thing as `npm run db:seed`. The development seed
syncs a local database to `catalogue.ts` by replacing each product's variants and
options wholesale — which gives them new ids and would unpick the link from a
real order that referenced one. That is fine on a laptop and unacceptable on a
live database, which is why deployment has its own path.

The photographs themselves are files in [`public/gallery`](public/gallery) and
ship with the site; the bootstrap only creates the rows that place them.

## Running it locally

```bash
npm install
cp .env.example .env          # then fill in DATABASE_URL
npm run db:push               # create the tables
npm run db:seed               # load the catalogue
npm run dev                   # http://localhost:3000
```

`npm run db:seed` syncs a LOCAL database to `catalogue.ts`. It never overwrites a
setting you have edited, but it does replace each product's variants and options,
so it is for development only — a deployed database is set up by
`npm run db:bootstrap`, which only ever adds what is missing.

## Notes on the data model

- **Money is integer piastres.** 1,250 EGP is stored as `125000`. This removes a
  class of rounding error from order totals; prices are entered in pounds.
- **Orders snapshot themselves.** Dish names, prices and chosen options are
  copied onto the order when it is placed, so editing the menu never rewrites
  order history.
- **Order status and payment status are separate fields.** A delivered order can
  be unpaid.
- **Inventory is modelled but has no screens.** `Ingredient`, `RecipeItem` and
  `StockMovement` exist so recipe-based stock deduction can be added later
  without altering anything else.
