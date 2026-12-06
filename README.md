# Bakeology — website

A scroll-driven, 3D website for **Bakeology** (بيكولوجي), a croissant and viennoiserie atelier in Saudi Arabia.
The home page opens a croissant layer by layer, and `/composer` lets visitors build their own filled croissant
in 3D and order it for pickup. In English and Arabic (right-to-left), the two editions of the brand profile:
English by default, Arabic for visitors whose browser is set to Arabic, and a switch on every page.

Built with React 18, Vite, TypeScript, Three.js (React Three Fiber), GSAP + ScrollTrigger, Lenis smooth scroll,
Framer Motion (page transitions and small UI states), Tailwind and i18next. See [PLAN.md](PLAN.md) for the
design system and the section-by-section choreography.

---

## Run it

Requires Node 18+ (tested on Node 24).

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # type-check + production build into dist/
npm run preview    # serve dist/ on http://localhost:4173
npm run lint
```

Useful URL switches (any page):

| Switch | Effect |
| --- | --- |
| `?lang=en` / `?lang=ar` | Force a language (it is remembered afterwards) |
| `?reduced` | Simulate "reduce motion": no smooth scroll, static 3D, static anatomy diagram |
| `?nogl` | Simulate a device without WebGL: photo hero, drawn fallbacks |
| `?low` | Force the low-quality 3D tier (phones): fewer particles, no post-processing |
| `?debug` | Dev only: leva panel to tune bloom and environment light |

### Screenshots

```bash
npm run build && npm run preview          # terminal 1
npm run screenshots                       # terminal 2 → screenshots/desktop, screenshots/mobile
LNG=ar ONLY=desktop npm run screenshots   # Arabic, desktop only
```

The script uses the real GPU through headless Chromium (install it once with `npx playwright install chromium`)
and prints any console error at the end.

### Speed check

```bash
npm run build && npm run preview          # terminal 1
npm run perf                              # terminal 2 → table per page and device
PAGES=home,collection ONLY=mobile npm run perf
TASKS=1 npm run perf                      # also list loading milestones and long tasks
```

It loads each page on a fresh cache twice: as a mid-range phone (CPU slowed 4×, 1.6 Mbps, 150 ms latency) and as
a desktop on fast broadband. It prints first paint, largest paint, when the preloader has gone, blocking time,
layout shift and bytes per type. Page names are written without the slash (`home`, `collection`, `atelier`,
`composer`, `contact`).

### Environment variables

Create a `.env` file (never commit it), or set the same variables in the host's dashboard:

```bash
VITE_SITE_URL=https://www.your-domain.com        # canonical URLs, Open Graph, JSON-LD, robots.txt, sitemap.xml
VITE_ORDER_ENDPOINT=https://formspree.io/f/xxxx  # optional: each composer order is POSTed here as JSON
```

`VITE_SITE_URL` is written over the placeholder `https://www.example.com` at build time, in `index.html`,
`robots.txt` and `sitemap.xml` (the `siteUrl` plugin in `vite.config.ts`). Both variables are read at build time:
change them, then build again.

### Deploy (Vercel)

1. Push the project to a Git repository (GitHub, GitLab or Bitbucket).
2. In Vercel: **Add New → Project**, import the repository. Vercel detects Vite: build command `npm run build`,
   output directory `dist`. Keep those.
3. Under **Environment Variables**, add `VITE_SITE_URL` (your domain, with `https://`) and, if you use one,
   `VITE_ORDER_ENDPOINT`. Deploy.
4. Under **Settings → Domains**, add the domain and follow the DNS instructions. If the domain changes later,
   update `VITE_SITE_URL` and redeploy.

`vercel.json` already sends every route to `index.html` (so `/composer` or `/contact` can be opened directly)
and sets the cache headers. Any static host works the same way: `npm run build` produces the site in `dist/`.
The same fallback and headers are included for **Netlify** and **Cloudflare Pages** (`public/_redirects` and
`public/_headers`, copied into `dist/`).

Files in `/assets/` have the content hash in their name and are cached for a year; photos in `/images/` are cached
for a day. On any other host, set up the same: serve `index.html` for unknown paths, and give `/assets/*`
`Cache-Control: public, max-age=31536000, immutable`.

---

## Edit the content

| What | Where |
| --- | --- |
| All text, in English and Arabic | `src/content/locales/en.json`, `ar.json` (same keys in each) |
| Collection prices, layer specs, the counter's three pieces, menu collections, which photo goes where | `src/content/data.ts` |
| Composer menu: base price, fillings, their prices and colours | `site.composer` in `src/content/site.ts` (names in the locale files, `composer.fillings`) |
| Pickup rules: time zone, preparation time, slot spacing, days ahead, limits | `site.ordering` in `src/content/site.ts` |
| Press logos (the marquee row appears once you add one) | `press` in `src/content/data.ts`, logo files in `public/press/` |
| Address, phone, email, WhatsApp, hours, map position, currency | `site.contact` in `src/content/site.ts` |
| Instagram, Facebook, TikTok, Snapchat, Pinterest, X, Threads, YouTube | `site.social` in `src/content/site.ts` |

Contact fields left at `null` are simply not shown; with none set, the contact block shows an "opening soon" note
and the footer has no "Follow" column. Nothing is invented. As soon as you fill a field in, it appears in the
contact block, the footer, the map and the structured data (JSON-LD) that search engines read.

The same goes for `site.social`: paste each network's full profile URL (for example
`'https://www.instagram.com/bakeology'`). Until then the network's bonbon on the contact page says "Soon", and
it is left out of the footer and the JSON-LD. Once set, the bonbon opens the profile and its card shows the
@handle.

**Before launch, set:**

1. **WhatsApp number**: `site.contact.whatsapp`, digits only with the country code (`'9665XXXXXXXX'`). It turns
   on WhatsApp ordering in the composer and the WhatsApp contact button (see *Ordering* below).
2. **Prices**: every price is a placeholder: `collection` in `data.ts`, and `basePrice` and each filling in
   `site.composer`. Currency is the Saudi riyal (SAR); change `site.currency` to switch.
3. **Opening hours**: `site.contact.hours`. The composer offers pickup times inside them; until they are set it
   uses `site.ordering.fallbackHours` (every day 07:00–23:00), which is never shown to visitors.
4. **Contact details, map and social profiles**: `site.contact` and `site.social` in `site.ts`.
5. **Domain**: `VITE_SITE_URL` (see *Environment variables*).
6. **Photography**: see below. The six croissants in the collection are the bakery's own photos; the ingredient
   images are 3D-rendered stand-ins until real photos exist.
7. **Press (optional)**: when the bakery is featured, add the publication to `press` in `data.ts` with a
   single-colour logo in `public/press/`. The logo row joins the promise marquee and the title becomes
   "Press & kind words". Until then no press logos are shown, and there are no guest reviews: add real ones
   only.

---

## Ordering (the composer)

`/composer` is a pickup order in six steps: savoury or sweet, up to four fillings (the 3D croissant fills as
they are picked), quantity, a note for the kitchen, name and mobile number, and a pickup time. The total
updates as the visitor goes; sending shows the order number, a recap and "ready today at 16:45".

There is no database: the site is static. An order leaves the browser in one or both of these ways.

- **WhatsApp** (when `site.contact.whatsapp` is set): sending opens WhatsApp with the order written out (order
  number, name, phone, pickup time, quantity, fillings, note, total), in the visitor's language, addressed to the
  bakery's number.
  The visitor presses send in WhatsApp; the bakery receives it like any message.
- **Endpoint** (when `VITE_ORDER_ENDPOINT` is set): the order is POSTed as JSON, e.g. to Formspree, Make, Zapier
  or your own API. Fields: `number`, `createdAt` and `pickupAt` (ISO times), `name`, `phone` (normalised to
  `+9665…`, or `null`), `style`, `fillings` (`[{ id, price }]`), `quantity`, `note`, `unitPrice`, `total`,
  `currency`, `lang`.

With neither set, the composer still works and the confirmation says plainly that online ordering is not
connected yet and the order stayed on this device. Every order is also kept in the visitor's browser
(`localStorage`, key `bakeology.orders`, last ten).

**Rules** (`site.ordering`): pickup times are computed in the bakery's time zone (`Asia/Riyadh`) whatever the
visitor's clock says; the earliest is now plus `minPrepMinutes` (20), rounded up to the next `slotMinutes` (15)
slot inside opening hours, for today and the next `daysAhead` (1) days. The name is required, the phone is
optional (Saudi mobile numbers, Arabic-Indic digits accepted), the note is capped at 200 characters and stripped
of markup. The browser checks all of this, but anything receiving orders must check it again: a request can be
sent without the site.

**No admin page.** An order board needs somewhere to store orders and a login to protect it, which a static
site does not have. WhatsApp (or the endpoint's own inbox: Formspree, a Google Sheet through Make…) is the
bakery's order list for now. When a backend is added, the endpoint above is where it plugs in.

---

## Images

Every image has a named **slot** (`collection-01`, `atelier-03`, …). Source files live in `assets-src/images/`;
optimised AVIF/WebP/JPG variants are generated into `public/images/` with a manifest the `<Img>` component reads.

```bash
# 1. drop your photo in as assets-src/images/collection-01.jpg (same name as the slot)
# 2. regenerate the variants
npm run images
```

`public/images/IMAGE_PROMPTS.md` lists every slot, its size, where it is used, and a prompt for shooting or
generating it in the house style. Today the interior and atelier images are crops of the brand renders.

### Product photos

The collection is the bakery's croissants (`collection` in `src/content/data.ts`, slots `collection-01…06`), from
its own photos. Those were small (about 450 px wide), so `scripts/product-photo.py` upscales each one 4× with
Real-ESRGAN, cuts the pastry out of its background and sets it on the site's plinth and dark studio backdrop at
1536 × 1920. To add or replace a product:

```bash
pip install torch pillow numpy scipy rembg onnxruntime      # once
python scripts/product-photo.py photo.jpg collection-07     # writes assets-src/images/collection-07.jpg
npm run images
```

then add `{ id, slot: 'collection-07', price, tint }` to `collection` in `data.ts` and its name, category, notes
and spec under `collection.items` in both locale files. Framing options (`--width`, `--base`, `--plinth`,
`--exposure`) are described at the top of the script. A plain, light background and a side-on angle give the
cleanest cut-out.

The four ingredients are **procedural 3D specimens** (`src/dev/specimens/`), each on the plinth under the site's
lighting, rendered to JPG by a real-GPU browser:

```bash
npm run specimens                          # re-render the ingredient slots (real photos are never replaced)
npm run specimens -- ingredients-02        # one slot
npm run specimens -- --force               # re-render every slot, replacing whatever is there
npm run images                             # then rebuild the site variants
```

`npm run dev` and open `/specimens.html?id=flour` to look at one live. The studio is development-only and is not
part of the build. The script records the hash of each render in `assets-src/images/.specimens.json`, so a photo
you drop in later is left alone unless you pass `--force`.

The logo files (`public/logo/*.svg`, favicons) are generated from the wordmark and seal by `npm run brand`.

---

## Fonts

A modern luxury pairing, self-hosted from `@fontsource` packages and imported in `src/styles/fonts.ts`:

| Role | English | Arabic |
| --- | --- | --- |
| Headlines and serif text | Noto Serif Display (Light for titles, Regular for smaller lines, with italics) | Markazi Text 500 |
| Body text, labels, buttons | Jost | IBM Plex Sans Arabic |

Only the Arabic subsets of the Arabic fonts are loaded: Latin words and numbers inside Arabic text use Noto Serif
Display and Jost, so they match the English pages. Bodoni Moda was tried for the headlines and dropped because it has
no kerning for the letter W ("Write" showed as "W rite").

The font stacks live in `src/styles/globals.css` (`--font-display`, `--font-body`, `--font-label`, with Arabic
overrides under `[dir='rtl']`). To change a font, swap the import in `fonts.ts`, the name in those variables, the
`criticalFonts` list the preloader waits for, and the matching `preloadFonts` pattern in `vite.config.ts`.

The logo wordmark is drawn from Cormorant Garamond as fixed SVG paths (`npm run brand`), so it does not follow the
site fonts.

---

## 3D models

The counter and the composer are built from one real croissant: a photogrammetry scan (Poly Haven, by Dario
Barresi and Greg Zaal, CC0) in `public/models/croissant/`, with its photographed colour, normal and roughness
maps (2k on capable devices, 1k otherwise, about 1.4 MB and 0.45 MB). Credits and file notes are in the
README.txt there. The anatomy hero keeps a procedural croissant, because its layers have to lift apart.

| Model | Code | Used in |
| --- | --- | --- |
| The scan, sliced in two (lid hinged at the back), the crumb painted for the exact outline of the cut | `src/three/models/scanCroissant.ts` | The composer |
| The six pieces of the collection, all from the scan: the croissant as scanned, three minis, a pain au chocolat reshaped from it, almond (split, filled, frangipane, flaked almonds, icing sugar), pistachio (split, filled, piped cream, crushed pistachios), chocolate (dipped) | `src/three/models/scanProducts.ts` | The counter |
| Loading the scan and its crust material (shared, cached) | `src/three/models/useScan.ts` | Counter, composer |
| Fillings (14: turkey, cheeses, salmon, caviar, spreads, drizzles, fruit…) | `src/three/models/fillings.ts` | The composer |
| Procedural croissant: crust, laminated sheets, butter, honeycomb crumb | `src/three/models/croissantShape.ts`, `Croissant.tsx` | Hero + Anatomy |

Toppings on the counter's pieces (frangipane, chocolate) are shells grown off the scan: its surface, subdivided
and pushed out along the normals wherever the topping lies, so they follow every fold of the real crust.

Both scenes use the neutral tone curve (`THREE.NeutralToneMapping`), made for product shots: the crust keeps
the colour it was photographed in.

A filling is a handful of pieces (`buildFilling`), modelled at true size (1 unit = 10 cm). Each keeps its
resting place, so the composer can drop it in, squash it and pop it out. Fillings stack the way a sandwich is
made, whatever order they are chosen in: spreads on the bread, then slices and the rest, a drizzle on top
(`KIND` in `fillings.ts` sets each one's place and height). To add one, add `{ id, price, color }` to
`site.composer.fillings`, its name under `composer.fillings` in both locale files, and a builder and a `KIND`
entry under the same id in `fillings.ts`.

To change what the counter shows, edit `counter` in `src/content/data.ts` (ids from `collection`); each id
needs a builder in `scanProducts.ts`.

### The laboratory instrument

The laboratory is not 3D: it is a dial (SVG bezel, `src/sections/lab/Dial.tsx`) around a lens whose specimen
changes per step (`src/sections/lab/Specimens.tsx`). Each step's scale, house setting and graduations are in
`labSteps` in `src/content/data.ts`; the specimen photos are `labIngredients` and `labBakeSlot` (the same image
slots as the rest of the site, so replacing `ingredients-0x` or `collection-01` with photographs updates the lens).
The dial follows the scroll, and visitors can turn it by dragging, tapping the scale or with the arrow keys.

### The box of bonbons (contact page)

`/contact` opens with the social networks as a box of eight bonbons (`src/sections/SocialBox.tsx`, scene in
`src/three/scenes/BonbonBoxScene.tsx`). Scrolling turns the box toward the visitor, lifts the lid and raises the
bonbons; hovering one (or its name in the list) brings it up and shows its card, a click opens the profile. On a
phone the tray is two by four and a tap shows the card first. Each bonbon is painted on a canvas at load
(`src/three/models/bonbonTextures.ts`): cocoa butter in the network's colours around a chocolate medallion with
its mark in gold leaf. The colours are `bonbonPaint` in `src/content/socialMarks.ts`. The order of the networks
is `socialIds` in `src/content/social.ts`.

The network marks are from [Simple Icons](https://simpleicons.org) (CC0). They stay the trademarks of their
owners and are used only to link to the bakery's own profiles.

---

## Structure

```
src/
  content/        site.ts (config, ordering, composer menu) · data.ts (prices, layers, slots) · social.ts,
                  socialMarks.ts · locales/
  sections/       Hero, Anatomy, Manifesto, Collection, Laboratory, Atelier, Counter, Testimonials (promises),
                  ComposeCta, Visit, SocialBox
  pages/          Home, CollectionPage, AtelierPage, ComposerPage, ContactPage, NotFound
  components/     Nav, Footer, Preloader, Curtain, Cursor, Logo, Img, Field, AnatomyDiagram, ContactInfo,
                  MapEmbed, …
  three/          LazyCanvas · StageCanvas · scenes/ (Stage, Counter, Composer, BonbonBox, CollectionGL) ·
                  models/ (croissant, fillings) · shaders/ · env/
  hooks/          useLenis, useScrollProgress, useMouse, useReducedMotion, useInView, useLang, useMediaQuery
  lib/            gsap, motion (Framer), scroll (Lenis), store, loader (preloader progress), order (slots,
                  validation, sending), animations, images, audio, transition
scripts/          build-brand.mjs · build-images.mjs · screenshots.mjs · perf.mjs · render-specimens.mjs
                  · product-photo.py
assets-src/       brand renders, logo reference, brand PDFs, source images
```

**Who animates what.** GSAP drives everything tied to the scroll (scrubbed timelines, pinning, SplitText).
Framer Motion handles the route curtain and small UI states: the counter's piece card and the composer's error
messages. Its animation features load in their own chunk.

**How the scroll and the 3D talk.** Each tall section is a `position: sticky` stage. ScrollTrigger writes the
section's progress (0 to 1) into a plain mutable object (`stage` in `lib/store.ts`); each 3D scene reads it every
frame with damping. React never re-renders on scroll, and every animation is scrubbed, so scrolling up reverses
it exactly.

**Performance.** What keeps the first visit fast, from the first byte on:

- `index.html` carries a static copy of the preloader (`#boot`), so the page paints before any JavaScript runs;
  the React preloader replaces it seamlessly.
- The first screen's three font files are preloaded (`preloadFonts` in `vite.config.ts`, matching
  `criticalFonts`), and every font is split per script, so Arabic or accented glyphs download only when used.
- English ships in the entry; Arabic is fetched on demand (and prefetched when a visitor points at the language
  switch).
- Three.js and React Three Fiber never load on the critical path: `LazyCanvas` imports the canvas
  (`CanvasHost`) when a 3D moment nears the viewport. On the home page `main.tsx` starts that download at once,
  in parallel with React.
- The procedural textures (grain, crumb, the croissant's honeycomb cut) are drawn in a Web Worker
  (`three/textures.worker.ts`) and handed over as bitmaps; without worker support they are drawn on the page.
- The croissant's geometry is built once per page and shared by the hero, the counter and the composer, and each
  asks only for the parts it shows, so a canvas that mounts mid-scroll does not rebuild it.
- Each canvas compiles all its shaders in parallel before its first frame (`CanvasHost`), then fades in. A first
  draw with uncompiled shaders can freeze the page for seconds on Windows.
- The preloader waits for fonts, the hero stage and its textures, but never more than about 5.5 s from the
  start of navigation; a returning visitor in the same tab gets a short version.
- Each 3D moment has its own canvas, mounted only near the viewport and paused off-screen. Phones and weak
  devices get the low tier: fewer particles, no post-processing, no hover distortion.
- React, GSAP, Three.js and R3F are separate cached chunks; pages without 3D download about 210 KB of
  JavaScript (gzip).

`npm run perf` measures all of this (see *Speed check*).

**Known GPU quirk.** Keep `multisampling={0}` on the hero's `EffectComposer`. With MSAA render targets, Bloom
outputs a black frame on some GPUs (seen on Intel with Direct3D 11); SMAA smooths the edges instead.

**Accessibility.**

- Skip link; keyboard focus styles; the custom cursor is off on touch.
- Reduced motion switches to native scroll and static 3D, and the anatomy becomes a drawn diagram.
- The counter's piece list gives keyboard access to the 3D pieces; the composer's choices are real radio buttons
  and checkboxes, so the 3D preview is never the only way to see the order.
- Form errors are announced and linked to their fields; sending with errors moves focus to the first one.
- Arabic flips the whole layout to right-to-left, with Markazi Text for headlines and IBM Plex Sans Arabic for text.
