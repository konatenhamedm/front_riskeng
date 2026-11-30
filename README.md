# RISE'ING — Front web (React 19 · Vite · TanStack Router/Query · Tailwind 4)

```bash
npm install
cp .env.example .env     # VITE_API_URL=http://127.0.0.1:8000/api/v1
npm run dev              # http://localhost:5173  (génère src/routeTree.gen.ts)
npm run build && npm test
```
Structure : `src/routes` (routes fichiers + gardes de rôles) · `src/lib` (api, auth, query, format) ·
`src/presentation/{layout,components/ui,modules/*}`. Compte démo : `admin@riseing.test` / `Password_Demo_1`.
