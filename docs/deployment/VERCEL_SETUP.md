# Vercel Frontend Deployment Guide (CourseHub)

> [!NOTE]
> Automated CLI deployment (`vercel`) was not executed in this workspace because no Vercel account/CLI token is configured. All production configurations (`vercel.json`, `.env.example`, CI/CD hooks, and build verification) are prepared and ready to connect.

## 1. Project Settings in Vercel Dashboard

1. Sign in to [Vercel](https://vercel.com) with your GitHub account.
2. Click **Add New... -> Project** and import repository:
   `Thiencc03-07-2006/HN_KS24_CNTT2_CaoChiThien-Example_Project_Holiday-CourseHub`
3. Configure **Build & Development Settings**:
   - **Root Directory**: `coursehub-frontend`
   - **Framework Preset**: `Vite`
   - **Install Command**: `npm ci`
   - **Build Command**: `npm run build` (`tsc -b && vite build`)
   - **Output Directory**: `dist`
   - **Node.js Version**: `20.x`

These settings are also codified in [`coursehub-frontend/vercel.json`](../../coursehub-frontend/vercel.json).

---

## 2. SPA Routing & Security Headers (`vercel.json`)

Because CourseHub uses `react-router-dom` BrowserRouter (`/courses`, `/courses/:slug`, `/dashboard`, `/admin/*`), refreshing nested URLs requires rewriting all non-asset routes to `/index.html`. [`coursehub-frontend/vercel.json`](../../coursehub-frontend/vercel.json) configures:
- **SPA rewrite**: `"/(.*)" -> "/index.html"` so page refreshes and deep links work cleanly.
- **Security headers**: `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`.
- **Immutable caching** for hashed bundles under `/assets/(.*)`.

---

## 3. Environment Variables in Vercel

Add the following variables under **Project Settings -> Environment Variables**:

| Key | Production Value Example | Preview Value Example | Notes |
| --- | --- | --- | --- |
| `VITE_API_URL` | `https://api.yourdomain.com/api/v1` | `https://api-staging.yourdomain.com/api/v1` (or cloud URL) | MUST use HTTPS and never `localhost` |
| `VITE_ENABLE_MOCK_OAUTH2` | `false` | `false` | Must stay `false` outside local dev |
| `VITE_ENABLE_MOCK_PAYMENT` | `false` | `false` | Must stay `false` outside local dev (hides mock checkout UI) |
| `VITE_GOOGLE_CLIENT_ID` | `<your-google-oauth-web-client-id>` | `<optional>` | Renders Google Sign-In button on `/login` when non-empty (must match Backend `GOOGLE_CLIENT_ID`) |

> [!IMPORTANT]
> Vite injects `VITE_*` variables at **build time**. Any change to `VITE_API_URL` requires triggering a new Vercel deployment (Redeploy).

---

## 4. Cross-Origin Cookies & Backend CORS Pairing

CourseHub stores the Refresh Token in an `HttpOnly` cookie (`/api/v1/auth`). **Important browser policy note:** pair Frontend (`https://yourdomain.com`) and Backend (`https://api.yourdomain.com`) under the **same root domain (eTLD+1)** so the cookie stays first-party/same-site across Safari ITP and Chrome Strict cookies (relying solely on `*.vercel.app` <-> `*.railway.app` can lose sessions on page reload if third-party cookies are blocked):
1. Set `CORS_ALLOWED_ORIGINS` on the backend to include your exact Vercel production URL and custom domain (comma-separated), e.g.:
   `https://yourdomain.com,https://www.yourdomain.com,https://*.vercel.app`
2. Set `FRONTEND_URL=https://yourdomain.com`.
3. Set `APP_COOKIE_SECURE=true` and `APP_COOKIE_SAME_SITE=None` (these are already the defaults in `application-prod.yml`).

---

## 5. GitHub CI/CD & CLI Deployment Commands

After linking Vercel via GitHub integration:
- Pushing to a non-production branch or opening a Pull Request creates a **Preview Deployment**.
- Merging into `main` triggers a **Production Deployment**.

Optional manual CLI deployment using Vercel CLI:
```bash
cd coursehub-frontend
npm install -g vercel
vercel login
vercel link
# Deploy preview
vercel
# Deploy production
vercel --prod
```

If using `.github/workflows/ci-cd.yml`, add these repository secrets in GitHub:
- `VERCEL_TOKEN`
- `VERCEL_ORG_ID`
- `VERCEL_PROJECT_ID`

---

## 6. Post-Deploy Verification

1. Open the Vercel URL and navigate directly to `/courses`, `/login`, and `/courses/<valid-slug>`.
2. Press **F5 / Refresh** on nested routes — confirm HTTP 200 (no 404 from Vercel).
3. Open Browser DevTools -> Network -> inspect XHR requests: confirm requests hit `https://api.yourdomain.com/api/v1/...`, NEVER `localhost`.
4. Test login, refresh token cookie renewal, course search, and video/PDF loading.

