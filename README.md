# Bakeology — website

A scroll-driven, 3D website for **Bakeology** (بيكولوجي), an artisan bakery, brunch house and viennoiserie
where Turkish baking meets French precision. In English and Arabic (right-to-left), the two editions of the brand
profile: English by default, Arabic for visitors whose browser is set to Arabic, and a switch on every page.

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
| `?debug` | Dev only: leva panel to tune glaze colour, bloom and environment light |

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
`order`).

### Environment variables

Create a `.env` file (never commit it):

```bash
VITE_SITE_URL=https://www.your-domain.com        # canonical URLs, Open Graph, JSON-LD
VITE_ORDER_ENDPOINT=https://formspree.io/f/xxxx  # the order form POSTs JSON here
```

Without `VITE_ORDER_ENDPOINT` the order form validates and shows its success state but sends nothing.

### Deploy

`npm run build` produces a static site in `dist/`. Every route is served by `index.html`, so the host needs a
fallback. That fallback and the cache headers are already included for:

- **Netlify** and **Cloudflare Pages**: `public/_redirects` and `public/_headers` (copied into `dist/`);
- **Vercel**: `vercel.json`.

Files in `/assets/` have the content hash in their name and are cached for a year; photos in `/images/` are cached
for a day. On any other host, set up the same: serve `index.html` for unknown paths, and give `/assets/*`
`Cache-Control: public, max-age=31536000, immutable`.

---

## Edit the content

| What | Where |
| --- | --- |
| All text, in English and Arabic | `src/content/locales/en.json`, `ar.json` (same keys in each) |
| Prices, flavours, layer specs, menu collections, which photo goes where | `src/content/data.ts` |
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

**Before launch, replace:**

1. **Guest quotes**: the quotes in `testimonials.quotes` are sample copy written for the layout. Replace them
   with real reviews, then set `TESTIMONIALS_ARE_SAMPLES = false` in `src/content/data.ts` to remove the
   "sample quotes" label.
2. **Prices**: every price in `data.ts` is a placeholder. Currency is the Saudi riyal (SAR); change
   `site.currency` to switch.
3. **Contact details, map and social profiles**: `site.contact` and `site.social` in `site.ts`.
4. **Domain**: `VITE_SITE_URL`, plus `public/robots.txt`, `public/sitemap.xml` and the `hreflang` / `og:` URLs in
   `index.html` (they use `https://www.example.com`).
5. **Photography**: see below. The collection and ingredient images are 3D-rendered product specimens, stand-ins
   until real photos exist.
6. **Press (optional)**: when the bakery is featured, add the publication to `press` in `data.ts` with a
   single-colour logo in `public/press/`. The logo row joins the "Kind words" marquees and the title becomes
   "Press & kind words". Until then no press logos are shown.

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

The eight collection pieces and four ingredients are **procedural 3D specimens** (`src/dev/specimens/`), each on
the stone plinth under the site's lighting, rendered to JPG by a real-GPU browser:

```bash
npm run specimens                          # re-render the specimen slots (real photos are never replaced)
npm run specimens -- collection-04         # one slot
npm run specimens -- --force               # re-render every slot, replacing whatever is there
npm run images                             # then rebuild the site variants
```

`npm run dev` and open `/specimens.html?id=simit` to look at one live. The studio is development-only and is not
part of the build. The script records the hash of each render in `assets-src/images/.specimens.json`, so a photo
you drop in later is left alone unless you pass `--force`.

The logo files (`public/logo/*.svg`, favicons) are generated from the wordmark and seal by `npm run brand`.

---

## 3D models

All 3D is procedural, so there is nothing to download, and each model sits in one component, ready to be swapped
for a real scan or a modelled GLB:

| Model | Component | Used in |
| --- | --- | --- |
| Entremet (6 layers, cut slice, glaze, gold leaf) | `src/three/models/Entremet.tsx` | Hero + Anatomy |
| Macaron | `src/three/models/Macaron.tsx` | Macaron tower (and on top of the entremet) |

To use a GLB:

1. Put the file in `public/models/`, e.g. `public/models/macaron.glb`. Compress it first:
   `npx @gltf-transform/cli optimize in.glb public/models/macaron.glb --compress draco --texture-compress webp`.
2. Replace the component body with a loader, keeping the same props and the outer `<group>`:

```tsx
import { useGLTF } from '@react-three/drei'

export const Macaron = forwardRef<THREE.Group, Props>(function Macaron({ shell, filling, ...rest }, ref) {
  const { scene } = useGLTF('/models/macaron.glb')
  const model = useMemo(() => scene.clone(true), [scene])
  // optional: tint the shell material per flavour
  // model.traverse((o) => { if (o instanceof THREE.Mesh && o.material.name === 'shell') o.material.color.set(shell) })
  return <group ref={ref} {...rest}><primitive object={model} /></group>
})
useGLTF.preload('/models/macaron.glb')
```

The entremet's anatomy explosion moves six child groups (`layerRefs`); a GLB for it needs its layers as six
separate nodes, assigned to those refs in the same bottom-to-top order (base, crémeux, sponge, mousse, glaze, décor).
Scale models to the existing sizes (cake radius 1, macaron radius 0.5) and the camera framing, labels and leader
lines keep working.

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
  content/        site.ts (config) · data.ts (prices, flavours, slots) · social.ts, socialMarks.ts · locales/
  sections/       Hero, Anatomy, Manifesto, Collection, Laboratory, Glaze, Atelier, MacaronTower, Testimonials, OrderCta
  pages/          Home, CollectionPage, AtelierPage, OrderPage, ContactPage, NotFound
  components/     Nav, Footer, Preloader, Curtain, Cursor, Logo, Img, OrderForm, ContactInfo, MapEmbed, …
  three/          LazyCanvas · StageCanvas · scenes/ · models/ · shaders/ · env/
  hooks/          useLenis, useScrollProgress, useMouse, useReducedMotion, useInView, useLang, useMediaQuery
  lib/            gsap, motion (Framer), scroll (Lenis), store, loader (preloader progress), animations,
                  images, audio, transition
scripts/          build-brand.mjs · build-images.mjs · screenshots.mjs · perf.mjs · render-specimens.mjs
assets-src/       brand renders, logo reference, brand PDFs, source images
```

**Who animates what.** GSAP drives everything tied to the scroll (scrubbed timelines, pinning, SplitText).
Framer Motion handles the route curtain and small UI states: the macaron tasting card and the form's error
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
- The procedural textures (grain, crumb, kadayıf strands) are drawn in a Web Worker
  (`three/textures.worker.ts`) and handed over as bitmaps; without worker support they are drawn on the page.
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
- The flavour list gives keyboard access to the macaron tasting cards.
- Form errors are announced and linked to their fields.
- Arabic flips the whole layout to right-to-left and uses Amiri and Noto Naskh Arabic.
