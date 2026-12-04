# CourseHub Frontend

React + TypeScript + Vite SPA for the CourseHub online learning platform.

## Tech Stack
- React 19 + TypeScript 6 + Vite 8
- Ant Design 6 + `@ant-design/icons`
- React Router 7 + Axios + DOMPurify

## Environment Variables
Copy `.env.example` to `.env.local` (or set in Vercel):
- `VITE_API_URL` (e.g. `http://localhost:8080/api/v1`)
- `VITE_GOOGLE_CLIENT_ID` (optional Google Sign-In client ID)
- `VITE_ENABLE_MOCK_PAYMENT` (`true` for local dev only; disabled automatically in production builds)
- `VITE_ENABLE_MOCK_OAUTH2` (`true` for local dev only)

## Scripts
- `npm run dev` — Start local dev server
- `npm run lint` — Run Oxlint checks
- `npm run build` — Type-check (`tsc -b`) and build production bundle (`dist/`)
- `npm run preview` — Preview built production bundle locally
