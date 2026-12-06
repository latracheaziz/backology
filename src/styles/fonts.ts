// Self-hosted fonts (@fontsource). Modern luxury pairing:
// - Noto Serif Display (headlines, serif text): a high-contrast Didone-style serif with hairline serifs, Light for
//   large titles and Regular for smaller serif lines. (Bodoni Moda was tried and dropped: it has no kerning for
//   W, so "Write" read as "W rite".)
// - Jost (body text, labels, buttons): a geometric sans in the spirit of Futura.
// - Markazi Text (Arabic headlines) and IBM Plex Sans Arabic (Arabic text). Only their Arabic subsets are imported:
//   Latin words and numbers inside Arabic text fall through to Noto Serif Display and Jost, so they match the English.
// Unicode ranges mean each file only downloads when its characters are on screen.
import '@fontsource-variable/noto-serif-display/wght.css'
import '@fontsource-variable/noto-serif-display/wght-italic.css'
import '@fontsource/jost/latin-400.css'
import '@fontsource/jost/latin-ext-400.css'
import '@fontsource/jost/latin-500.css'
import '@fontsource/jost/latin-ext-500.css'
import '@fontsource/markazi-text/arabic-500.css'
import '@fontsource/ibm-plex-sans-arabic/arabic-400.css'
import '@fontsource/ibm-plex-sans-arabic/arabic-500.css'

/** Fonts the first screen needs — awaited by the preloader. */
export const criticalFonts = ['300 1em "Noto Serif Display Variable"', '400 1em Jost']
export const criticalFontsAr = ['500 1em "Markazi Text"', '400 1em "IBM Plex Sans Arabic"']
/** Arabic text for loading the Arabic faces: without it the browser only fetches their Latin subset. */
export const arabicSample = 'بيكولوجي'
