import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import { fileURLToPath, URL } from 'node:url'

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

export default defineConfig({
  plugins: [
    react(),
    // must match criticalFonts in src/styles/fonts.ts
    preloadFonts([
      /cormorant-garamond-latin-300-normal/,
      /manrope-latin-400-normal/,
      /jetbrains-mono-latin-300-normal/,
    ]),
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
