import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { QueryClientProvider } from '@tanstack/react-query'
import { createRouter, RouterProvider } from '@tanstack/react-router'
import { queryClient } from './lib/query'
import { ToastProvider } from './presentation/components/ui/Toast'
import { PwaPrompts } from './presentation/layout/PwaPrompts'
import { registerServiceWorker } from './lib/pwa'
import { startOfflineCache } from './lib/offline'
import { routeTree } from './routeTree.gen'
import '@fontsource-variable/geist'
import '@fontsource-variable/geist-mono'
import './index.css'

const router = createRouter({ routeTree, defaultPreload: 'intent', context: {} })
declare module '@tanstack/react-router' { interface Register { router: typeof router } }

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <ToastProvider><RouterProvider router={router} /><PwaPrompts /></ToastProvider>
    </QueryClientProvider>
  </StrictMode>,
)

registerServiceWorker()
startOfflineCache(queryClient)
