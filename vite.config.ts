import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { TanStackRouterVite } from '@tanstack/router-plugin/vite'
import path from 'path'
import fs from 'fs'

/** Après le build : liste de tous les fichiers de l'app (précache hors connexion) et empreinte de build dans le service worker. */
function pwaPrecache() {
  return {
    name: 'rg-pwa-precache',
    apply: 'build' as const,
    closeBundle() {
      const dist = path.resolve(__dirname, 'dist')
      const list = fs.existsSync(path.join(dist, 'assets')) ? fs.readdirSync(path.join(dist, 'assets')).filter(f => /\.(js|css)$/.test(f) || /(latin|latin-ext)-wght-normal.*\.woff2$/.test(f)).map(f => `/assets/${f}`) : []
      fs.writeFileSync(path.join(dist, 'precache.json'), JSON.stringify(list))
      const sw = path.join(dist, 'sw.js')
      if (fs.existsSync(sw)) fs.writeFileSync(sw, fs.readFileSync(sw, 'utf8').replace('__BUILD__', String(Date.now())))
    },
  }
}

export default defineConfig({
  plugins: [
    TanStackRouterVite({ routesDirectory: './src/routes', generatedRouteTree: './src/routeTree.gen.ts', autoCodeSplitting: true }),
    tailwindcss(),
    react(),
    pwaPrecache(),
  ],
  resolve: { alias: { '@/components': path.resolve(__dirname, './src/presentation/components/shared'), '@': path.resolve(__dirname, './src') } },
  build: { chunkSizeWarningLimit: 450 },   // recharts reste dans les chunks des pages qui l'utilisent : pas chargé à la connexion
  server: { port: 5173 },
  test: { environment: 'node', include: ['src/**/*.test.ts'] },
})
