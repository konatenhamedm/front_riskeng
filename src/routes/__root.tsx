import { createRootRoute, Link, Outlet } from '@tanstack/react-router'

export const Route = createRootRoute({
  component: () => <Outlet />,
  notFoundComponent: () => (
    <div className="flex min-h-screen flex-col items-center justify-center gap-3 p-6 text-center">
      <div className="text-6xl font-bold text-brand">404</div>
      <p className="text-muted">Cette page n’existe pas.</p>
      <Link to="/" className="font-bold text-brand underline">Retour au tableau de bord</Link>
    </div>
  ),
})
