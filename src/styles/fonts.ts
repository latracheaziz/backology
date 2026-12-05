// Self-hosted fonts (@fontsource), imported per subset: Latin + Latin Extended (French) for the Latin families,
// Arabic + Latin for the Arabic ones. The full per-weight stylesheets also declare Cyrillic, Greek and Vietnamese
// faces the site never uses, which made up 60 % of the render-blocking CSS. Unicode ranges mean each file only
// downloads when its characters are on screen.
import '@fontsource/cormorant-garamond/latin-300.css'
import '@fontsource/cormorant-garamond/latin-ext-300.css'
import '@fontsource/cormorant-garamond/latin-400.css'
import '@fontsource/cormorant-garamond/latin-ext-400.css'
import '@fontsource/cormorant-garamond/latin-500.css'
import '@fontsource/cormorant-garamond/latin-ext-500.css'
import '@fontsource/cormorant-garamond/latin-300-italic.css'
import '@fontsource/cormorant-garamond/latin-ext-300-italic.css'
import '@fontsource/cormorant-garamond/latin-400-italic.css'
import '@fontsource/cormorant-garamond/latin-ext-400-italic.css'
import '@fontsource/manrope/latin-300.css'
import '@fontsource/manrope/latin-ext-300.css'
import '@fontsource/manrope/latin-400.css'
import '@fontsource/manrope/latin-ext-400.css'
import '@fontsource/manrope/latin-500.css'
import '@fontsource/manrope/latin-ext-500.css'
import '@fontsource/jetbrains-mono/latin-300.css'
import '@fontsource/jetbrains-mono/latin-ext-300.css'
import '@fontsource/jetbrains-mono/latin-400.css'
import '@fontsource/jetbrains-mono/latin-ext-400.css'
import '@fontsource/amiri/arabic-400.css'
import '@fontsource/amiri/latin-400.css'
import '@fontsource/amiri/arabic-700.css'
import '@fontsource/amiri/latin-700.css'
import '@fontsource/noto-naskh-arabic/arabic-400.css'
import '@fontsource/noto-naskh-arabic/latin-400.css'
import '@fontsource/noto-naskh-arabic/arabic-500.css'
import '@fontsource/noto-naskh-arabic/latin-500.css'

/** Fonts the first screen needs — awaited by the preloader. */
export const criticalFonts = ['300 1em "Cormorant Garamond"', '400 1em Manrope', '300 1em "JetBrains Mono"']
export const criticalFontsAr = ['400 1em Amiri', '400 1em "Noto Naskh Arabic"']
