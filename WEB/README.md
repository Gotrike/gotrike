# GOTRIKE WEB — Admin Dashboard

GOTRIKE WEB is the **admin-only** Vite + React app for managing the GoTrike platform.

- **Passenger/driver client:** [MOBILE](../MOBILE) (Expo React Native)
- **API:** [BACKEND](../BACKEND) (Express.js on port 3000)
- **Real-time:** Socket.io on port 3001

## Folder structure

Mirror MOBILE `src/` conventions:

| Folder | Purpose |
|--------|---------|
| `src/pages/` | Admin screens (MOBILE equivalent: `screens/`) |
| `src/routes/` | React Router setup and auth guards |
| `src/services/` | API clients (`api.ts`, `*Service.ts`) |
| `src/components/` | Reusable UI (`ui/`, `layout/`) |
| `src/types/` | Shared TypeScript interfaces |
| `src/theme/` | Brand colors |
| `src/utils/` | Helpers |

## Getting started

```bash
cd WEB
npm install
cp .env.example .env
npm run dev    # http://localhost:5173
```

Requires the BACKEND running on `http://localhost:3000`.

## Environment variables

| Variable | Default | Description |
|----------|---------|-------------|
| `VITE_API_URL` | `http://localhost:3000/api` | Express REST API |
| `VITE_SOCKET_URL` | `http://localhost:3001` | Socket.io server |

## Scripts

| Command | Description |
|---------|-------------|
| `npm run dev` | Start Vite dev server |
| `npm run build` | Type-check and build for production |
| `npm run preview` | Preview production build |
| `npm run lint` | Run ESLint |
