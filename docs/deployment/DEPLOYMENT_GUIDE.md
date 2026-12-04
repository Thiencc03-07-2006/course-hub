# CourseHub Production Deployment Guide (End-to-End Runbook)

## 1. Production Architecture Overview

```text
Internet Users (HTTPS)
   ├── Frontend: https://DOMAIN_CUA_TOI (Vercel CDN + Vite React SPA)
   └── Backend:  https://api.DOMAIN_CUA_TOI (Cloud Container / VPS + Spring Boot 3.4)
                    ├── Private Network: Managed MySQL 8.x (Flyway V1..V4; V99 dev only)
                    ├── Private Network / TLS: Managed Redis 7.x (OTP, Lockout, Rate Limit)
                    ├── Cloudinary API (HTTPS Media: Avatars, Thumbnails, Videos, PDFs)
                    └── SMTP / Gmail App Password (OTP & Password Reset Emails)
```

---

## 2. Step-by-Step Deployment Order

### Step 1: Provision Managed MySQL 8 & Redis
Follow [`DATABASE_SETUP.md`](./DATABASE_SETUP.md):
1. Create Cloud MySQL `8.0.x` database `coursehub` (`utf8mb4_unicode_ci`) with private network access or TLS.
2. Create least-privilege app DB user (`coursehub_app`). Never expose `3306` to `0.0.0.0/0`.
3. Provision Cloud Redis (Upstash / Redis Cloud / Railway Redis) with authentication password and TLS (`REDIS_SSL_ENABLED=true` when required).

### Step 2: Configure External Services
1. **Cloudinary**: Create production credentials (`CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`).
2. **SMTP Mail**: Create Gmail App Password or transactional SMTP credentials (SendGrid/SES/Mailgun).
3. **JWT Secret**: Generate strong 256-bit+ key:
   ```bash
   openssl rand -base64 48
   ```

### Step 3: Deploy Backend (`coursehub/`)
Follow [`BACKEND_CLOUD_SETUP.md`](./BACKEND_CLOUD_SETUP.md):
1. Build/deploy [`coursehub/Dockerfile`](../../coursehub/Dockerfile) on Railway, Render, Fly.io, or VPS (`docker-compose.prod.yml`).
2. Set `SPRING_PROFILES_ACTIVE=prod` and all required variables from [`PRODUCTION_ENV.md`](./PRODUCTION_ENV.md).
3. Temporarily set `ADMIN_BOOTSTRAP_EMAIL` and `ADMIN_BOOTSTRAP_PASSWORD` on first boot (remove or keep idempotently after verifying admin login).
4. Verify `/actuator/health` returns `{"status":"UP"}`.

### Step 4: Deploy Frontend (`coursehub-frontend/`) on Vercel
Follow [`VERCEL_SETUP.md`](./VERCEL_SETUP.md):
1. Connect GitHub repository to Vercel with Root Directory `coursehub-frontend`.
2. Configure `VITE_API_URL=https://api.DOMAIN_CUA_TOI/api/v1`, `VITE_ENABLE_MOCK_OAUTH2=false`, and `VITE_ENABLE_MOCK_PAYMENT=false`.
3. Deploy and test SPA page reloads (`/courses`, `/login`, `/dashboard`).

### Step 5: Connect Custom Domain & HTTPS
Follow [`DOMAIN_SETUP.md`](./DOMAIN_SETUP.md):
1. Attach apex/www domain in Vercel and configure DNS per Vercel instructions.
2. Attach `api.DOMAIN_CUA_TOI` to backend host with TLS (`certbot` on VPS or platform managed TLS).
3. Update `FRONTEND_URL`, `CORS_ALLOWED_ORIGINS`, and `VITE_API_URL` cleanly and verify.

### Step 6: CI/CD Automation
GitHub Actions workflow [`.github/workflows/ci-cd.yml`](../../.github/workflows/ci-cd.yml) automatically validates:
- Frontend: `npm ci`, `npm run lint`, `tsc -b && vite build`
- Backend: `./gradlew test`, `./gradlew bootJar -x test`
- Controlled preview/production hooks when secrets (`VERCEL_TOKEN`, `BACKEND_DEPLOY_WEBHOOK`) are configured.

---

## 3. Local Development Quickstart (Post-Hardening)

Because hardcoded DB passwords were removed from `docker-compose.yml` and `application.yml`:
1. Copy `.env.example` to `.env` in repository root and set `MYSQL_ROOT_PASSWORD`:
   ```bash
   cp .env.example .env
   ```
2. Start local MySQL & Redis:
   ```bash
   docker compose up -d
   ```
3. Run Backend (`dev` profile automatically runs `db/seed-dev` sample data and console mock emails):
   ```bash
   cd coursehub
   DB_PASSWORD=<your_MYSQL_ROOT_PASSWORD> ./gradlew bootRun
   ```
4. Run Frontend:
   ```bash
   cd coursehub-frontend
   npm install
   npm run dev
   ```

