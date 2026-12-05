/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Production origin, e.g. https://www.bakeology.com — used for canonical URLs, OG and JSON-LD. */
  readonly VITE_SITE_URL?: string
  /** POST endpoint for the order form (Formspree, Make, your API…). */
  readonly VITE_ORDER_ENDPOINT?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
