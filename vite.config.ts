import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'

/**
 * Link previews need absolute URLs. Vercel provides the production domain at
 * build time; set SITE_URL to override it (for example with a custom domain).
 */
function siteUrl(): Plugin {
  const host = process.env.VERCEL_PROJECT_PRODUCTION_URL
  const url = (process.env.SITE_URL ?? (host ? `https://${host}` : '')).replace(/\/$/, '')
  return {
    name: 'site-url',
    transformIndexHtml: (html) => html.replaceAll('%SITE_URL%', url),
  }
}

export default defineConfig({
  plugins: [react(), siteUrl()],
  build: {
    target: 'es2022',
    // three.js + postprocessing is inherently ~1 MB; it is lazy-loaded behind the loader.
    chunkSizeWarningLimit: 1400,
  },
})
