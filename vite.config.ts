import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import { fileURLToPath, URL } from 'node:url'
import fs from 'node:fs'
import path from 'node:path'

/**
 * Preloads the few font files the first screen needs (preloader counter, hero title and text). Without it the
 * browser only discovers them after the CSS is parsed and React has rendered text, and the preloader waits on them.
 */
function preloadFonts(patterns: RegExp[]): Plugin {
  let base = '/'
  return {
    name: 'bakeology:preload-fonts',
    apply: 'build',
    configResolved(config) {
      base = config.base
    },
    transformIndexHtml: {
      order: 'post',
      handler(_html, ctx) {
        return Object.keys(ctx.bundle ?? {})
          .filter((file) => file.endsWith('.woff2') && patterns.some((p) => p.test(file)))
          .map((file) => ({
            tag: 'link',
            attrs: { rel: 'preload', as: 'font', type: 'font/woff2', href: base + file, crossorigin: '' },
            injectTo: 'head' as const,
          }))
      },
    },
  }
}

/**
 * Writes the production domain (VITE_SITE_URL, from .env or the host's environment) over the placeholder
 * https://www.example.com in index.html (canonical alternates, Open Graph image) and in robots.txt and sitemap.xml.
 * Without VITE_SITE_URL the placeholder stays.
 */
function siteUrl(): Plugin {
  const PLACEHOLDER = 'https://www.example.com'
  let url = ''
  let publicDir = ''
  const swap = (text: string) => (url ? text.split(PLACEHOLDER).join(url) : text)
  return {
    name: 'bakeology:site-url',
    apply: 'build',
    configResolved(config) {
      url = (config.env.VITE_SITE_URL ?? '').replace(/\/+$/, '')
      publicDir = config.publicDir
    },
    transformIndexHtml: swap,
    // emitted with the bundle, which is written after public/ is copied: these replace the copied files
    generateBundle() {
      if (!url || !publicDir) return
      for (const fileName of ['robots.txt', 'sitemap.xml']) {
        const p = path.join(publicDir, fileName)
        if (fs.existsSync(p))
          this.emitFile({ type: 'asset', fileName, source: swap(fs.readFileSync(p, 'utf8')) })
      }
    },
  }
}

export default defineConfig({
  plugins: [
    react(),
    // must match criticalFonts in src/styles/fonts.ts
    preloadFonts([/noto-serif-display-latin-wght-normal/, /jost-latin-400-normal/]),
    siteUrl(),
  ],
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  build: {
    target: 'es2020',
    chunkSizeWarningLimit: 1400,
    rollupOptions: {
      output: {
        manualChunks(id) {
          // Vite's dynamic-import helper and Rollup's CommonJS helper are virtual modules every chunk may use;
          // pin them to the always-loaded React chunk, or they land in r3f and drag the 3D engine into the entry
          if (id.includes('vite/preload-helper') || id.includes('commonjsHelpers')) return 'react'
          if (id.includes('node_modules')) {
            const p = id.replace(/\\/g, '/')
            // React gets its own chunk: left unassigned, Rollup folded it (and the JSX runtime) into whichever
            // vendor chunk used it first, which made the entry depend on the 3D chunks
            if (
              /\/node_modules\/(react|react-dom|scheduler|react-router|react-router-dom|@remix-run\/router)\//.test(
                p,
              )
            )
              return 'react'
            if (/\/(three|three-stdlib|three-mesh-bvh|troika)\//.test(p)) return 'three'
            if (/\/(@react-three|postprocessing|maath|zustand|its-fine|react-reconciler)\//.test(p))
              return 'r3f'
            if (/\/(gsap|@gsap|lenis)\//.test(p)) return 'motion'
          }
          return undefined
        },
      },
    },
  },
  server: { port: 5173, host: true },
  preview: { port: 4173, host: true },
})
