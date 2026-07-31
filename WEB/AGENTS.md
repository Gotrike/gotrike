# GOTRIKE WEB — Admin Dashboard

GOTRIKE WEB is the **admin-only** Vite + React app. The passenger/driver client lives in `../MOBILE`. The Express API lives in `../BACKEND`.

## Conventions

- Mirror MOBILE `src/` folder layout: `services/`, `types/`, `theme/`, `utils/`
- Use `pages/` instead of MOBILE's `screens/` (React Router convention)
- One `*Service.ts` module per domain; screens call services, not raw `api`
- Env vars use `VITE_*` prefix (MOBILE uses `EXPO_PUBLIC_*`)
- Response unwrap: `response.data.data`
- Admin routes require `user.role === 'admin'`
