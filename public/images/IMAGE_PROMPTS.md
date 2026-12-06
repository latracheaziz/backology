# Image slots & generation prompts

Every photo on the site comes from a named **slot**. To replace one:

1. Save your file as `assets-src/images/<slot>.jpg` (same name as the slot, at least the size listed; bigger is
   fine). A PNG or WebP works too, but delete the old `.jpg` of that slot so there is only one file per slot.
2. Run:

```bash
npm run images   # rebuilds the AVIF/WebP/JPG variants and src/content/imageManifest.json
```

Your files are never overwritten. `--force` only re-crops the slots that come from the brand renders; the
specimen renders have their own script (below).

**Status today**

- **Cropped from the brand renders** you supplied (replace with real photography when it exists):
  hero-poster, hero-poster-portrait, atelier-01…04, interior-wide, brunch-table, visit-exterior, og-image.
- **The bakery's own photos**: collection-01…06, the six croissants (upscaled and set on the plinth).
- **3D specimens** (modelled procedurally and rendered on the plinth by `npm run specimens`): ingredients-01…04.
  Dropping a photo in replaces a specimen for good: `npm run specimens` skips any file it did not render itself.

---

## How to use the prompts

Each prompt below is complete: copy the whole block into **Midjourney**, **Adobe Firefly** or **Flux**. They all
end with the same style line, so the set looks like one shoot:

> dark moody food photography, deep cacao brown background, single warm top light, champagne gold accents,
> glossy textures, shallow depth of field, editorial, Hasselblad, 85mm, minimal, high-end magazine

- **Midjourney:** paste as is. The `--ar` flag at the end sets the frame.
- **Firefly / Flux:** delete the `--ar …` flag and pick the same aspect ratio in the tool's settings.
- **Framing:** the collection cards are cut into an **arch** (the bakery's arches). Keep the product centred,
  with about 15% empty space above it so the arch does not crop it.
- **Avoid:** text, logos, hands (unless the prompt asks for them), teal or cold colour grades.

---

## Signature collection — 1536×1920 (4:5)

Used in the home page collection, on the Collection page and in the order form. These are the bakery's own
photos, upscaled 4× and set on the site's plinth by `scripts/product-photo.py` (see the README, "Product photos").

| Slot | Product | Also used for |
| --- | --- | --- |
| collection-01 | Butter croissant | "The viennoiserie counter" (Collection page), the laboratory's bake lens |
| collection-02 | Pain au chocolat | |
| collection-03 | Almond croissant | |
| collection-04 | Mini croissants | |
| collection-05 | Pistachio croissant | |
| collection-06 | Chocolate croissant | "The sweet finish" (Collection page) |

For a new product, photograph it on a plain light background, from the side at about table height, with the whole
piece in frame. The script does the rest.

## Ingredients — 1200×1200 min (1:1)

Used on the Collection page ("Honest ingredients"). ingredients-01 and 04 also stand in for the laboratory's
particle animation on devices without WebGL.

**ingredients-01 — Wheat flour**

```
luxury artisan pâtisserie, a mound of fine wheat flour on dark wood, a few grains suspended in the air, light raking across the texture, dark moody food photography, deep cacao brown background, single warm top light, champagne gold accents, glossy textures, shallow depth of field, editorial, Hasselblad, 85mm, minimal, high-end magazine --ar 1:1
```

**ingredients-02 — Madagascar vanilla**

```
luxury artisan pâtisserie, three Madagascar vanilla pods on dark linen, one split open showing the seeds, dark moody food photography, deep cacao brown background, single warm top light, champagne gold accents, glossy textures, shallow depth of field, editorial, Hasselblad, 85mm, minimal, high-end magazine --ar 1:1
```

**ingredients-03 — Cocoa beans**

```
luxury artisan pâtisserie, raw cocoa beans and a broken cocoa pod on dark slate, rich brown tones, dark moody food photography, deep cacao brown background, single warm top light, champagne gold accents, glossy textures, shallow depth of field, editorial, Hasselblad, 85mm, minimal, high-end magazine --ar 1:1
```

**ingredients-04 — Churned butter**

```
luxury artisan pâtisserie, a block of churned butter with a single butter curl on a copper butter dish, tiny water droplets, dark moody food photography, deep cacao brown background, single warm top light, champagne gold accents, glossy textures, shallow depth of field, editorial, Hasselblad, 85mm, minimal, high-end magazine --ar 1:1
```

## Atelier & place

The same style line, with "interior" or "kitchen" in place of "food" where there is no dish in frame.

**atelier-01 — Hands kneading** · 400×600 min (2:3) · Atelier section

```
luxury artisan pâtisserie, a baker's hands kneading a ball of dough on a floured marble worktop, close crop, flour in the air, dark moody kitchen photography, deep cacao brown background, single warm top light, champagne gold accents, glossy textures, shallow depth of field, editorial, Hasselblad, 85mm, minimal, high-end magazine --ar 2:3
```

**atelier-02 — Barista and baker** · 400×840 min (10:21) · Atelier section; "Coffee & tea" on the Collection page

```
luxury artisan pâtisserie, a barista pouring latte art while a baker arranges croissants on a tray, hammered copper oven behind, dark moody interior photography, deep cacao brown background, single warm top light, champagne gold accents, glossy textures, shallow depth of field, editorial, Hasselblad, 85mm, minimal, high-end magazine --ar 10:21
```

**atelier-03 — Copper oven** · 620×760 min (4:5) · Atelier section, "The morning bake" on the Collection page

```
luxury artisan pâtisserie, a hammered copper bread oven with hanging lanterns and a counter of fresh breads, no people, dark moody interior photography, deep cacao brown background, single warm top light, champagne gold accents, glossy textures, shallow depth of field, editorial, Hasselblad, 85mm, minimal, high-end magazine --ar 4:5
```

**atelier-04 — Façade** · 1750×1136 min (3:2) · reserve

```
luxury artisan pâtisserie, a stone façade with arched windows and a small terrace at sunset, warm light glowing inside, no people, dark moody architectural photography, deep cacao brown shadows, warm low light, champagne gold accents, glossy textures, shallow depth of field, editorial, Hasselblad, 85mm, minimal, high-end magazine --ar 3:2
```

**interior-wide — Dining room** · 1376×644 min (32:15) · Atelier page

```
luxury artisan pâtisserie, wide view of a bakery dining room with stone arches, a copper oven and lanterns, empty tables set for brunch, no people, dark moody interior photography, deep cacao brown background, single warm top light, champagne gold accents, glossy textures, shallow depth of field, editorial, Hasselblad, 35mm, minimal, high-end magazine --ar 32:15
```

**brunch-table — Turkish brunch** · 1500×1168 min (9:7) · Collection, Atelier and Order pages

```
luxury artisan pâtisserie, a generous Turkish brunch table seen from above: simit and breads, white cheeses, olives, eggs in a copper pan, jams and honey, tulip glasses of tea, dark moody food photography, deep cacao brown background, single warm top light, champagne gold accents, glossy textures, shallow depth of field, editorial, Hasselblad, 85mm, minimal, high-end magazine --ar 9:7
```

**visit-exterior — Exterior at dusk** · 1677×938 min (16:9) · reserve

```
luxury artisan pâtisserie, the bakery exterior at dusk, warm light spilling from arched windows onto the street, no people, dark moody architectural photography, deep cacao brown shadows, warm low light, champagne gold accents, glossy textures, shallow depth of field, editorial, Hasselblad, 35mm, minimal, high-end magazine --ar 16:9
```

## Hero fallback & sharing

**hero-poster** · 2048×1152 min (16:9) · shown instead of the 3D hero on devices without WebGL. Keep the cake in
the right half: the headline sits on the left.

```
luxury artisan pâtisserie, a round entremet with a copper mirror glaze, gold leaf and a pistachio macaron on top, floating in warm light with drifting gold dust, placed in the right half of the frame, empty dark space on the left, dark moody food photography, deep cacao brown background, single warm top light, champagne gold accents, glossy textures, shallow depth of field, editorial, Hasselblad, 85mm, minimal, high-end magazine --ar 16:9
```

**hero-poster-portrait** · 1100×2048 min (9:16) · the same, on phones. Cake in the upper half; the headline sits
at the bottom.

```
luxury artisan pâtisserie, a round entremet with a copper mirror glaze, gold leaf and a pistachio macaron on top, floating in warm light with drifting gold dust, placed in the upper half of the frame, empty dark space below, dark moody food photography, deep cacao brown background, single warm top light, champagne gold accents, glossy textures, shallow depth of field, editorial, Hasselblad, 85mm, minimal, high-end magazine --ar 9:16
```

**og-image** · exactly 1200×630 · the preview shown when the site is shared on social networks and messaging apps.

```
luxury artisan pâtisserie, the copper-glazed entremet with gold leaf on a dark plinth, centred with generous empty space around it, dark moody food photography, deep cacao brown background, single warm top light, champagne gold accents, glossy textures, shallow depth of field, editorial, Hasselblad, 85mm, minimal, high-end magazine --ar 40:21
```

---

## Quick reference

| Slot | Min size | Ratio | Used in |
| --- | --- | --- | --- |
| collection-01…06 | 1536×1920 | 4:5 | Collection section, Collection page, order form |
| ingredients-01…04 | 1200×1200 | 1:1 | Collection page, Laboratory fallback (01, 04) |
| atelier-01 | 400×600 | 2:3 | Atelier |
| atelier-02 | 400×840 | 10:21 | Atelier, Collection page (Coffee & tea) |
| atelier-03 | 620×760 | 4:5 | Atelier, Collection page (Morning bake) |
| atelier-04 | 1750×1136 | 3:2 | Collection page (Seasonal & celebration) |
| interior-wide | 1376×644 | 32:15 | Atelier page, Collection page (The savory oven) |
| brunch-table | 1500×1168 | 9:7 | Collection, Atelier and Order pages |
| visit-exterior | 1677×938 | 16:9 | reserve |
| hero-poster | 2048×1152 | 16:9 | Hero without WebGL |
| hero-poster-portrait | 1100×2048 | 9:16 | Hero without WebGL, phones |
| og-image | 1200×630 | 40:21 | Social previews |
