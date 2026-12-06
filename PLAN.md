# BAKEOLOGY — Build Plan

Luxury, scroll-driven, 3D website for **Bakeology** (بيكولوجي), an artisan bakery, brunch house and viennoiserie
where Turkish baking meets French pâtisserie precision.

## 0. Brief reconciliation (decisions taken before building)

The master prompt and the brand profile (EN/AR PDFs, renders, palette, logo) disagree in places. The brand
material is treated as the source of truth for *who the client is*; the prompt is the source of truth for *how the
site behaves*.

| Topic | Prompt | Brand material | Decision |
|---|---|---|---|
| Name | BACKOLOGY | BAKEOLOGY / بيكولوجي everywhere (logo, signage, PDFs) | **BAKEOLOGY**. One constant in `src/content/site.ts` (`brand.name`) if it ever needs to change. |
| Offer | French haute pâtisserie, entremets, macarons | Turkish classics + French viennoiserie + brunch + sweets | Real menu drives content (croissant, simit, börek, baklava, künefe…). The prompt's 3D set (entremet, macarons, croissant) is kept and made *Turkish × French*: the hero entremet is pistachio / kadayıf / cardamom with a copper mirror glaze. |
| Concept | "The Science of Sweet" | "Baking is a science worth studying and an art worth sharing" | Same idea. Lab labels, specimen plates, measurements — the name literally is *bake + -ology*. |
| Palette | noir cacao / champagne gold | charcoal, warm copper, linen, sandstone, brick amber, gold ambiance; PDFs: cacao brown, terracotta, cream, olive | Prompt tokens kept, **copper added as the signature material** (the hammered-copper oven is the heart of every render). Brick & olive become flavor accents. |
| Languages | FR default + EN + AR | EN + AR (Saudi dialect) | ~~FR default~~ → **EN + AR only** (client's decision, see "English and Arabic only" below). EN and AR copy from the brand profile itself. |
| Currency | TND | Saudi context, prices "provided separately" | ~~TND~~ → **SAR**, one field in `site.ts`. All prices are placeholders. |
| Contact / map | address, hours, map | "to be confirmed" | Rendered from `site.ts`; unset values show a designed "to be confirmed" state instead of invented data. Map embeds when coordinates are set. |
| Press | press logos + quotes | the bakery is opening soon — no press exists | Marquee uses the four brand promises + guest quotes flagged as **samples to replace**. No fake press outlets. |

## 1. Design system

**Palette** (≈70% dark · 25% ivory/cream · 5% metal)

| Token | Hex | Role |
|---|---|---|
| `--noir-cacao` | `#140E0B` | main dark |
| `--espresso` | `#2A1C16` | dark surfaces |
| `--ganache` | `#4A3228` | borders on dark |
| `--ivory` | `#FBF7F0` | light background |
| `--creme` | `#F2E8D9` | soft sections, page-transition curtain |
| `--vanilla` | `#E8D9C0` | borders on light |
| `--champagne` | `#C9A46A` | hairlines, CTAs |
| `--gold-light` / `--gold-deep` | `#E8CF9B` / `#9C7A43` | gold gradient |
| `--copper` | `#C77B43` | signature material (brand "warm copper") |
| `--brick` `--pistache` `--caramel` `--framboise` | `#B0512F` `#9DAA7E` `#B8743A` `#8C2A3C` | flavor accents, one per section max |

**Type** — modern luxury, chosen by the client after trying DM Serif Display and a Kristy-like condensed serif:
Noto Serif Display (headlines Light, serif text Regular, with italics), Jost (body, labels, buttons),
Markazi Text (Arabic headlines) + IBM Plex Sans Arabic (Arabic text). Latin words inside Arabic text keep Noto Serif
Display and Jost. Arabic never gets letter-spacing or per-character splits. The logo wordmark is drawn from Cormorant
Garamond as fixed SVG paths (`npm run brand`), so it does not follow the site font.

**Layout** — a 12-column "specimen sheet" grid with asymmetric placement. Two brand-specific devices:
1. **Arch masks**: photographs are cut in the shape of the bakery's arched windows and doorway.
2. **Specimen labels**: `FIG. 03 — CRÉMEUX PISTACHE / 12MM / 4°C` with gold leader lines, rulers and crop marks.

**Principles** — one loud moment (the anatomy cross-section), everything around it quiet; motion is always tied to
scroll so it reverses perfectly; copper and gold are materials, not decoration.

## 2. Architecture

```
src/
  main.tsx, App.tsx               routing, providers, global chrome
  content/                        site.ts (config), data.ts (non-localized data), locales/{en,ar}.json
  i18n/                           i18next setup, dir/lang switching
  lib/                            gsap registration, scroll store, loader registry, animation helpers, audio, device
  hooks/                          useLenis, useScrollProgress, useMouse, useReducedMotion, useInView, useMediaQuery
  components/                     Logo, Monogram, Nav, Cursor, Preloader, PageTransition, ScrollProgress, Grain,
                                  SoundToggle, MagneticButton, Img, LabLabel, SplitHeading, Footer, OrderForm…
  sections/                       Hero, Anatomy, Manifesto, Collection, Laboratory, Glaze, Atelier, MacaronTower,
                                  Testimonials, OrderCta
  three/
    LazyCanvas.tsx                mounts near viewport, pauses off-screen
    env/StudioEnv.tsx             warm Lightformer environment (no HDRI download)
    models/                       Entremet, Macaron, Croissant, GoldLeaf, geometry builders (procedural, swappable for .glb)
    scenes/                       StageScene (hero+anatomy), GlazeScene, TowerScene, CollectionGL
    shaders/                      dust, glaze, imageDistort
  pages/                          Home, CollectionPage, AtelierPage, OrderPage, NotFound
  dev/DebugPanel.tsx              leva, dev only (lazy, never in the prod bundle)
scripts/
  build-brand.mjs                 SVG wordmark + seal (opentype.js → paths), favicons (sharp)
  build-images.mjs                crops brand renders, generates placeholders, AVIF/WebP/JPG variants
  screenshots.mjs                 Playwright visual QA at 1440 and 390
```

Canvas strategy: one canvas per 3D moment (stage, collection, lab, glaze, tower), each lazily mounted near the
viewport and set to `frameloop="never"` when off-screen. Scroll progress is written by ScrollTrigger into a mutable
store and read in `useFrame` with damping, so React never re-renders on scroll. Pinning uses CSS `position: sticky`
inside tall sections (robust with Lenis, RTL and resize); every animation is scrubbed, so scrolling up reverses it.

## 3. Scroll choreography

> This table is the first build (entremet, glaze, macaron tower, order form). The home page is now built around
> the croissant: see *Croissant atelier* at the end.

| # | Section | Height | Choreography |
|---|---|---|---|
| 0 | Preloader | fixed | Gold circle draws, shield-B fades in, counter 000→100 from real progress (fonts, poster, stage shader compile). A knife line crosses the screen, halves part top/bottom. |
| 1 | Hero | 180vh, sticky | Entremet rotates in warm light, tilts toward the mouse, spotlight follows the cursor, gold dust with bokeh. Headline chars rise from blur. On scroll: camera orbits & dives, headline words drift apart, dust accelerates. |
| 2 | Anatomy | 400vh, sticky | Same canvas. Camera settles to a technical side view; layers lift one by one (décor → glaze → mousse → sponge → crémeux → base). Each gets a projected leader line + lab label; side text follows the active layer; ruler counts mm. Scroll up reassembles. |
| 3 | Manifesto | auto | Word-by-word opacity 15%→100% scrubbed; key words italic gold; flour particles drift with parallax. |
| 4 | Collection | 8 cards × ~55vh, sticky | Vertical → horizontal. WebGL image planes: ripple + RGB shift on hover, bend with scroll velocity, perspective tilt. Gold progress line + 01/08. Background tints toward each item's flavor. |
| 5 | Laboratory | 400vh, sticky | Select → Measure → Craft → Finish on one instrument: a graduated dial around a lens. Under the lens: the ingredient (flour, butter, vanilla), a crumb cross-section that opens with hydration (50–80 %), the lamination cross-section whose butter layers triple with each fold (1 → 27), and a croissant that rises and browns with bake time (0–24 min). Scroll sweeps each dial to the house setting; drag, tap or arrow keys take over. Mono measurements tick. |
| 6 | Glaze | 220vh, sticky | Full-screen GLSL: an ivory mirror glaze pours over the dark, with drip fingers (SDF smooth-union), gloss highlights and copper reflections; ends fully ivory, hands off to Atelier. |
| 7 | Atelier | auto | Ivory editorial spread. Arch-masked photos with clip-path wipes (bottom → top) and different parallax speeds. Large italic quote from the brand story. |
| 8 | Macaron Tower | 260vh, sticky | Section opens with an expanding clip. 8 macarons stacked → spiral fan as you scroll. Drag to rotate (no zoom), hover/click opens a flavor panel. |
| 9 | Kind words | auto | Two marquees (brand promises / guest quotes) whose speed, direction and skew follow scroll velocity. |
| 10 | Order | auto | Huge headline, magnetic gold button, order form with floating labels, validation, seal-stamp success. Contact block + map. |
| 11 | Footer | auto | Giant wordmark rises with gold gradient; links, socials, FR/EN/AR. |

Global: custom cursor (dot + lagging ring with VIEW / DRAG / TASTE), magnetic buttons, underline draw, cream curtain
route transitions with the seal, hide-on-scroll glass navbar, gold scroll progress line, film grain, procedural
café ambience (Web Audio, off by default).

## 4. 3D assets (all procedural, zero external files)

> The entremet and macaron were removed; the croissant was rebuilt. See *Croissant atelier* at the end.

- **Entremet** — six stacked layers with a slice cut out to show the cross-section; lathe-built mirror glaze with
  drip fingers; gold-leaf flakes; macaron and pistachio crumbs on top; gold board.
- **Macaron** — lathe domes, noise-ruffled feet, ganache disc; eight flavor materials.
- **Croissant** — variable-radius tube along a crescent with lobed, twisted lamination ridges and baked vertex colors.
- **Gold dust** — instanced points, additive, depth-based bokeh.
- **Environment** — `<Environment>` with warm `<Lightformer>`s (no network).

Each model is its own component with a documented swap path to `useGLTF` (Draco/KTX2).

## 5. Phases

1. Setup, tokens, fonts, Lenis, layout, i18n, preloader, nav, brand assets, images.
2. Stage canvas, entremet, hero choreography.
3. All sections with ScrollTrigger choreography + pages.
4. Shaders, post-processing, cursor, micro-interactions, sound.
5. Responsive, fallbacks (no-WebGL, reduced motion, mobile), a11y, SEO, perf.
6. Playwright screenshots at 1440 / 390, fixes, README + IMAGE_PROMPTS.

## 7. Status (build complete)

All phases are done. `npm run build` and `npm run lint` pass (three fast-refresh warnings only). Every section was
checked by screenshot at 1440 px and 390 px, in French and Arabic, with reduced motion (`?reduced`) and without
WebGL (`?nogl`). Language switching, curtain transitions, the order form, the tasting cards and the mobile menu
were also tested in a real browser.

Deviations from the plan, found while testing:

- **Hero post-processing.** It runs with `multisampling={0}` plus SMAA. Bloom on MSAA render targets outputs
  black on some GPUs.
- **Custom shaders.** They convert to sRGB (`#include <colorspace_fragment>`), so the glaze meets the page colours
  exactly at both ends.
- **Anatomy on phones.** Labels shorten to `FIG. 0n`. The panel underneath names the active layer.
- **No WebGL.** Without it, the tower is drawn in CSS (the laboratory needs no WebGL).

### Completion pass (audit against the brief and the brand profile)

Added after a line-by-line check of the brief:

- **Hero depth of field.** Auto-focused on the cake, so the gold dust turns to bokeh. It fades out as the
  anatomy begins, so the layers and labels stay sharp.
- **Collection 3D tilt.** The WebGL image planes turn toward the pointer, with a fake perspective in the vertex
  shader. Hover is read from the pointer every frame, so a card that scrolls away from a still mouse settles
  flat. Desktops without WebGL get the same tilt in CSS.
- **Scroll-velocity skew on images** (`velocitySkew` in `lib/animations.ts`): Atelier section, Atelier and
  Collection pages.
- **Macaron tower hover.** Hovering a macaron or a flavour name previews its tasting card; a click pins it.
- **Framer Motion** for the route curtain (the WAAPI "mini" build) and small UI states: the tasting card
  enter/swap/exit and the form error messages. Its feature bundle is lazy-loaded.
- **Press row.** `press` in `content/data.ts` adds a logo marquee as soon as it has entries; no logos are
  invented.
- **Brand profile.** The "Drinks" line (specialty coffee, Turkish coffee, Turkish tea) is on the Collection
  page; WhatsApp is listed in the contact block.
- **`useLenis` hook** (as named in the brief); zero lint warnings; Prettier applied.
- **Fix.** Tailwind colours were CSS variables, so every opacity modifier (`text-paper/70`, `bg-noir/60`,
  `border-champagne/30`…) produced no CSS: about 45 usages, including the navbar glass. The palette is now hex
  in `tailwind.config.ts`, kept in sync with `:root`.

### Product specimens (no empty image slots)

The collection and ingredient slots were drawn placeholders, because no product photography exists. Each is now a
procedural 3D model rendered to JPG (`src/dev/specimens/`, `npm run specimens`):

- **Viennoiserie.** A parametric croissant (seven lobes, twisted lamination, pinched tips); an almond croissant
  with icing-sugar drifts and toasted flakes; an egg-washed pain au chocolat with laminated sides and chocolate
  in the spiral ends.
- **Turkish oven.** A twisted simit under 3,200 instanced sesame seeds; a börek square with crinkled yufka and a
  feta and spinach layer; three diamonds of baklava with filo walls and a syrup-glossed top; künefe in a hammered
  copper pan.
- **Signature.** The hero entremet, cut open.
- **Ingredients.** Flour with wheat kernels, a tied vanilla bundle, a cocoa pod and beans, and churned butter on
  copper.

Each piece sits on the same stone plinth under the hero's lighting (warm key, copper rim). The camera is solved
from the bounding box, so every piece fills the same share of the frame under the arch. Renders come from a
real-GPU Chromium, which Playwright drives against a Vite dev server.


### Speed and finish pass

Measured with `npm run perf` (fresh cache; the phone profile is CPU 4× slower, 1.6 Mbps, 150 ms latency):

| | Before | After |
| --- | --- | --- |
| Phone, home: first paint | 15.1 s | 0.8 s |
| Phone, home: page ready (preloader gone, scene drawn) | 36.5 s | 10.6 s |
| Phone, home: main-thread blocking | 27 s | ~7 s |
| Phone, collection: page ready | 16.9 s | 7.2 s |
| Desktop, home: main-thread blocking | 4.8 s | ~1.5 s |
| JavaScript on pages without 3D (gzip) | 537 KB | 210 KB |
| CSS (gzip) | 36.5 KB | 10 KB |

What changed:

- **Static boot screen** in `index.html`, so the page paints before React; the React preloader takes it over.
- **3D off the critical path.** `LazyCanvas` no longer imports three.js; the canvas (`CanvasHost`) is a lazy
  chunk. Vite's preload helper and React are pinned to their own chunk so the entry does not depend on the 3D
  chunks.
- **Shader warm-up.** Each canvas compiles every program in parallel (`KHR_parallel_shader_compile`) before
  its first frame, including the render-target variants used by post-processing, then fades in. Before, the
  first draw froze the page for seconds on Windows (ANGLE → Direct3D).
- **Worker textures.** The grain, crumb and kadayıf textures are drawn in a Web Worker on `OffscreenCanvas`, in
  parallel with the 3D download. The noise is periodic, so the textures tile without seams.
- **Fonts.** Split per script (Latin, Latin Extended, Arabic) and the three first-screen files preloaded.
- **Languages.** French is bundled; English and Arabic load on demand.
- **Preloader.** It waits for fonts, the stage and its textures, but releases at about 5.5 s after navigation
  start on slow devices. It plays faster when it starts late, and returning visitors in the same tab get a
  short version.
- **Idle work.** The anatomy's label ticker only runs while the section is near the viewport and skips
  unchanged layouts; the scroll skew skips unchanged writes.
- **Finish.** Contact details and social links that are not set yet are hidden instead of reading "to be
  confirmed". Hosting files (`public/_headers`, `public/_redirects`, `vercel.json`) add the single-page fallback
  and year-long caching for hashed assets.

Still costly on a slow phone: the first layout and the GSAP scroll setup of the home page (about 3 s at 4×
throttling). The hero's post-processing passes take about 1 s to compile on a Windows desktop.

### Laboratory redesign

The particle morph (flour cloud → egg → croissant → macaron) read as an unfocused blob at most sizes and said
nothing about the method. It is replaced by an instrument: one dial, four scales.

- **Select.** The dial picks the ingredient; the matching measurement line lights up.
- **Measure.** Dough hydration, 50 to 80 %. The crumb under the lens opens as the dough gets wetter; 62 % is
  marked as the house setting.
- **Craft.** Single folds, 0 to 3. Each fold lays the outer thirds over the middle and the butter layers triple:
  1, 3, 9, 27.
- **Finish.** Minutes at 180 °C, 0 to 24. The croissant rises, colours, and burns past 18 minutes.

The dial is an ARIA slider (arrow keys, Page Up/Down, Home/End) with the lens described for screen readers.
Scrolling plays each step on its own, and the step titles are buttons that jump to a step. With reduced
motion the section is not pinned, and each step opens on its house setting. It is SVG and CSS, so the section
no longer needs WebGL and one canvas fewer runs on the home page.

### Contact page

A `/contact` page (in the menu, footer and sitemap): the header, then the eight social networks as a box of
bonbons, then the address, hours and map with a link to order.

- **The box.** Closed at first, turned away, the BAKEOLOGY wordmark in gold on the lid. Scrolling turns it to
  face the visitor, lifts the lid off and raises the bonbons one by one from their pleated gold cups.
- **The bonbons.** One per network: Instagram, Facebook, TikTok, Snapchat, Pinterest, X, Threads, YouTube. Each
  is airbrushed in its network's colours (X and Threads in metallic lustre) and carries its mark in gold leaf on a
  chocolate medallion; a clear coat gives the tempered shine.
- **Interaction.** Hover or tap a bonbon (or its name in the list beside the box) and it rises and tilts to face
  you, with a card giving the network and the @handle, and a "Follow on …" link. The list is the accessible way
  in: links for keyboards and screen readers, a row of marks on phones.
- **Layouts.** Four by two on wide screens, two by four on phones so the bonbons stay large. Mirrored in Arabic.
  With reduced motion the box is shown open and the section is not pinned; without WebGL a drawn box of the
  same bonbons is shown.
- **Accounts.** `site.social` in `site.ts` holds the eight profile URLs. Until one is filled in, that bonbon
  reads "Soon" and the network is left out of the footer and the JSON-LD (`sameAs`).

### English and Arabic only

The client's content is the brand profile, which exists in two editions: English and Arabic. French is removed
(locale file, switcher, `hreflang`, Open Graph locales, boot screen, sitemap). English is the default and ships in
the entry; Arabic loads on demand and is chosen automatically when the browser is set to Arabic (an explicit
`?lang=` or a previous choice still wins).

- **Arabic voice.** The Arabic follows the profile's own register: light Saudi dialect over Modern Standard
  Arabic ("وش نخبز", "عشان", "حيّاكم الله"). The contact page strings that had slipped into Maghrebi forms
  ("باش", "شنوّا", "نقراو") are rewritten in that voice.
- **The profile's words.** The hero line is the profile's tagline ("Where Turkish tradition meets the art of the
  croissant"), the manifesto is built from its "The Bakery" and "Our Story" text, and the contact page closes on
  its "Let's bake something memorable" call to action.
- **Currency.** Saudi riyal (SAR), since the profile places the bakery in Saudi Arabia. Prices stay placeholders.
  Opening-hour labels include the Saudi week (Su-Th, Fr-Sa).

### The collection is croissants

The bakery's products are croissants only, so the eight rendered pieces (croissant, pain au chocolat, almond
croissant, simit, börek, baklava, künefe, entremet) are replaced by six of its own photographs: butter croissant,
pain au chocolat, almond croissant, mini croissants, pistachio croissant, chocolate croissant.

- **Full HD from small photos.** The photos were about 450 px wide. Each is upscaled 4× with Real-ESRGAN x4plus,
  cut out of its white background (rembg, u2net, then the plate and paper scraps removed along the edge), graded
  warm and set on the site's plinth with its gold filet and a contact shadow, at 1536 × 1920. The same steps are
  `scripts/product-photo.py`, so new products get the same treatment.
- **Everywhere they show.** Home collection (WebGL arches and the CSS fallback), the Collection page's signature
  list, the order form's "Creation" list, and the laboratory's bake lens (the butter croissant). The menu cards that
  used the removed renders now show the copper-oven interior (The savory oven), the chocolate croissant (The sweet
  finish) and the terrace at golden hour (Seasonal & celebration).
- **Removed.** Their image slots, the specimen builders for simit, börek, baklava and künefe, and the two sample
  reviews that named simit and künefe (rewritten around the croissants).

### Croissant atelier: the 3D croissant and the composer

The client's decisions: Saudi market, English and Arabic, prices in SAR; frontend only for now (no database);
the WhatsApp number comes later; and the bakery's specialty is croissants and viennoiserie only, so the cake and
macaron moments are replaced by croissant ones.

**Home page, top to bottom.** Hero → Anatomy → Manifesto → Collection → Laboratory → Atelier → Counter →
Promises → Compose → Visit.

| Section | What it does |
|---|---|
| Hero | A butter croissant, built from code, turning in warm light under the title "The science of the croissant." Specimen data: 27 layers, 180 °C, 18 min. |
| Anatomy | The same canvas. The croissant is cut horizontally and its top half lifts apart as three sheets (crust, lamination, butter) over the crumb and the dough; five lab labels with leader lines, mirrored in Arabic. Reduced motion or no WebGL: a drawn exploded croissant. |
| Counter | Butter croissant, pain au chocolat and almond croissant on a turning stone plate. Scrolling turns the plate piece by piece (pinned 300vh); drag to orbit, click or the list to bring a piece forward; the card and the list share one column beside the plate. |
| Promises | The brand's four promises as a marquee. The sample guest quotes are gone: no reviews until real ones exist. |
| Compose | The one light chapter, in butter tones, inviting visitors to the composer: three steps and an arch where fillings drop into a sliced croissant on a loop. |
| Visit | Contact details and the map. |

**The croissant model** (`croissantShape.ts`, `Croissant.tsx`): a parametric solid with five rolls that narrow
toward darker, curled tips, grooves that lean the way rolled dough does, an egg-washed crown darker than the
sides, and nested shells for the anatomy. Cut faces carry a drawn crumb texture: creamy crumb, faint lamination
lines, open cells stretched along the layers. The `sandwich` variant hinges the whole top half as a lid for the
composer.

**The composer** (`/composer`; `/order` redirects there): savoury or sweet, up to four fillings from fourteen
(halal: smoked turkey, never ham), quantity, note, name, optional Saudi mobile number, and a pickup time inside
opening hours at least 20 minutes ahead (Riyadh time). The 3D preview drops each filling in with a squash and
pops removed ones out; the order closes the lid. Sending opens WhatsApp with the order written out and/or POSTs
it to `VITE_ORDER_ENDPOINT`; the confirmation shows the order number, a recap and the pickup time. All rules and
prices are in `site.ordering` and `site.composer`.

**Not built: the /admin order board.** It needs a database and a login; the client chose frontend only. WhatsApp
or the endpoint's inbox is the order list until a backend exists.

**Removed.** The glaze pour, the macaron tower, the order call to action, the order form and page, the entremet
and macaron models, the sample quotes. They can be recovered from git history (commit `ce5298f`).

**Search and sharing.** Title, description, Open Graph and the `noscript` text describe the croissant atelier. The
Bakery JSON-LD gains `hasMenu` (the collection page) and an `OrderAction` (pickup, through the composer); prices
stay out of the markup until real ones are set. `VITE_SITE_URL` is now written into `index.html`, `robots.txt` and
`sitemap.xml` at build time.

**Speed.** The croissant geometry is built once per page and shared by every canvas, which halved blocking
time on the home page in the mobile lab check (`npm run perf`, 4× slower CPU: about 5.2 s → 2.5 s; composer
page 1.8 s → 0.8 s). What remains on the home page is mostly GSAP setting up its scroll animations: each
ScrollTrigger measures the page as it is created, so the next step would be to create the triggers of
below-the-fold sections only when they come near.

### Photoreal pass: the scanned croissant

The client asked for the 3D to look real ("100% real"), on the composer and then on the counter, with more
pieces on the plate.

**One real croissant.** A photogrammetry scan (Poly Haven, CC0, `public/models/croissant/`) replaces the
procedural croissant in the composer and the counter; the anatomy hero keeps the procedural one, because its
layers lift apart. Both scenes switch to the neutral tone curve, so the crust keeps its photographed colour.

**The counter** now carries the whole collection (six pieces) on a glazed stoneware platter with a gold line,
all built from the scan: the croissant, three minis, a pain au chocolat reshaped from it, almond and pistachio
croissants slit at the front and filled (the cream shows in the opening, the back stays closed), and a
chocolate-dipped croissant. Pieces rest still on the plate (only the plate turns), so their contact shadow is
drawn once. On tall screens the plate shrinks and rises between the title and the card. The section is pinned
over 460vh (six stops).

**The composer's fillings** are modelled at true size and stack as a sandwich is made: spreads on the bread,
slices and the rest above, drizzles on top, whatever order they are chosen in (a filling below rises to make
room). Spreads are knife-laid layers that tuck under at the edge; turkey and salmon are loosely folded slices;
tomato and strawberry slices have drawn interiors; cheese slices hang over the edge.
