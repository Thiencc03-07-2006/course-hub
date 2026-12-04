# Backend Cloud Deployment Guide (Spring Boot API)

## 1. Architecture Assessment

- **Runtime**: Java 21 + Spring Boot `3.4.0` (`coursehub/`).
- **Why not Vercel**: Spring Boot is a stateful-connection persistent JVM server relying on HikariCP connection pools to MySQL, Redis, Flyway migrations, scheduled tasks (`TokenCleanupScheduler`), and `multipart` uploads up to 100 MB. It requires an always-on container host or Linux VM rather than Vercel Serverless Functions.
- **Packaged Container**: [`coursehub/Dockerfile`](../../coursehub/Dockerfile) builds a multi-stage `eclipse-temurin:21-jre-alpine` non-root container exposing port `8080` (respecting cloud-injected `${PORT}`) with a built-in `/actuator/health` `HEALTHCHECK`.

---

## 2. Production Profile Behavior (`application-prod.yml`)

Activate production mode by setting `SPRING_PROFILES_ACTIVE=prod`:
- Disables `springdoc` / Swagger UI (`swagger-ui.enabled=false`).
- Disables `app.dev.mock-email` (uses real SMTP credentials), `app.auth.mock-oauth2-enabled=false`, and `app.payment.mock-enabled=false` (blocks mock order completion).
- Sets `management.health.mail.enabled=false` so `/actuator/health` reflects DB/Redis/app availability rather than transient SMTP egress checks.
- Enforces `HttpOnly; Secure; SameSite=None` refresh token cookies (`APP_COOKIE_SECURE=true`, `APP_COOKIE_SAME_SITE=None`).
- Enforces `server.forward-headers-strategy=framework` for HTTPS proxy termination (`X-Forwarded-*`).
- Exposes ONLY `/actuator/health` and `/actuator/info` publicly; restricts `/actuator/**` to `ROLE_ADMIN`.
- Requires all secrets via environment variables (fail-fast if `DB_URL`, `DB_PASSWORD`, `JWT_SECRET`, or Cloudinary credentials are missing) and fails closed on `/auth/oauth2/google` if `GOOGLE_CLIENT_ID` is empty.

---

## 3. Recommended Cloud Deployment Options

### Option A: Railway (Fastest Container + Managed MySQL & Redis)
1. Push repository changes to GitHub.
2. Create a new project in [Railway](https://railway.app) -> **Deploy from GitHub repo**.
3. Set Service **Root Directory** to `coursehub` (Railway automatically detects `coursehub/Dockerfile`).
4. Add managed **MySQL** and **Redis** services in the same Railway project.
5. Reference private internal network URLs (`${{MySQL.MYSQL_URL}}` or JDBC format, `${{Redis.REDISHOST}}`) in Backend service **Variables** (see [`PRODUCTION_ENV.md`](./PRODUCTION_ENV.md)).
6. Set `SPRING_PROFILES_ACTIVE=prod`.
7. Under **Settings -> Networking**, configure custom domain `api.yourdomain.com` and Healthcheck Path `/actuator/health`.

### Option B: Render (Web Service Docker)
1. Create a **New Web Service** connected to GitHub with **Root Directory** `coursehub` and **Runtime** `Docker`.
2. Set **Health Check Path** to `/actuator/health`.
3. Configure all production environment variables from `.env.example` / `PRODUCTION_ENV.md`.
4. Pair with a managed MySQL 8 database (Aiven / AWS RDS / DigitalOcean Managed DB — Render provides PostgreSQL natively, so use an external managed MySQL 8 host via TLS) and managed Redis (Upstash / Redis Cloud with `REDIS_SSL_ENABLED=true`).

### Option C: Fly.io
1. Install `flyctl`, log in, and initialize from `coursehub/`:
   ```bash
   cd coursehub
   fly launch --dockerfile Dockerfile --no-deploy
   ```
2. Set secrets (`fly secrets set SPRING_PROFILES_ACTIVE=prod DB_URL=... JWT_SECRET=...`).
3. Deploy: `fly deploy`.
4. Attach custom domain TLS cert: `fly certs add api.yourdomain.com`.

### Option D: Cloud VPS (Ubuntu 22.04/24.04 + Docker Compose + Nginx + Certbot)
A production reference stack is provided in [`docker-compose.prod.yml`](../../docker-compose.prod.yml), keeping MySQL and Redis strictly on an internal Docker bridge network (`coursehub-internal`) and binding the backend only to `127.0.0.1:8080`.

1. Install Docker Engine, Compose plugin, Nginx, and Certbot on VPS:
   ```bash
   sudo apt update && sudo apt install -y docker.io docker-compose-v2 nginx certbot python3-certbot-nginx
   ```
2. Clone repo to `/opt/coursehub` and create `/opt/coursehub/.env` from `.env.example` (`chmod 600 .env`).
3. Start containers:
   ```bash
   cd /opt/coursehub
   docker compose -f docker-compose.prod.yml up -d --build
   ```
4. Configure Nginx reverse proxy for `api.yourdomain.com`:
   ```nginx
   server {
       server_name api.yourdomain.com;
       client_max_body_size 105M;

       location / {
           proxy_pass http://127.0.0.1:8080;
           proxy_http_version 1.1;
           proxy_set_header Host $host;
           proxy_set_header X-Real-IP $remote_addr;
           proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
           proxy_set_header X-Forwarded-Proto $scheme;
           proxy_read_timeout 120s;
       }
   }
   ```
5. Issue Let's Encrypt HTTPS certificate:
   ```bash
   sudo certbot --nginx -d api.yourdomain.com
   ```
6. Ensure firewall exposes ONLY ports `22`, `80`, `443` (`ufw allow 22 80 443 && ufw enable`). NEVER open `3306`, `3307`, or `6379`.

---

## 4. Health Check & Monitoring Verification

```bash
# Public health check
curl -fsS https://api.yourdomain.com/actuator/health
# Expected: {"status":"UP"}

# Public API check
curl -fsS https://api.yourdomain.com/api/v1/categories
```

