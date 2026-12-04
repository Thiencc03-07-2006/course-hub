# Production Environment Variables Reference

> [!CAUTION]
> NEVER commit real passwords, API secrets, or `.env` files to Git. Store secrets strictly in Vercel Environment Variables, Railway/Render/Fly secrets manager, or a locked `.env` (`chmod 600`) on your VPS.

## 1. Backend Environment Variables (`coursehub`)

| Variable | Required | Production Example / Rule | Notes |
| --- | --- | --- | --- |
| `SPRING_PROFILES_ACTIVE` | Yes | `prod` | Activates `application-prod.yml` |
| `PORT` | Auto/Yes | `8080` | Port injected by Railway/Render/Docker |
| `DB_URL` | Yes | `jdbc:mysql://<PRIVATE_HOST>:3306/coursehub?useSSL=true&serverTimezone=UTC&characterEncoding=UTF-8` | Never `localhost` in cloud |
| `DB_USERNAME` | Yes | `coursehub_app` | Least-privilege MySQL user |
| `DB_PASSWORD` | Yes | `<strong-random-password>` | Required — no default fallback |
| `REDIS_HOST` | Yes | `<private-redis-host>` | Cloud Redis host |
| `REDIS_PORT` | Yes | `6379` | Cloud Redis port |
| `REDIS_PASSWORD` | Yes | `<redis-auth-token>` | Required on cloud Redis |
| `REDIS_SSL_ENABLED` | Conditional | `true` (Upstash/TLS) / `false` (private VPC) | Enable when provider uses `rediss://` |
| `JWT_SECRET` | Yes | Output of `openssl rand -base64 48` | Minimum 32 bytes for HS256 |
| `JWT_ACCESS_EXPIRATION_MS` | Optional | `900000` | 15 minutes default (also falls back to `JWT_ACCESS_EXPIRATION`) |
| `JWT_REFRESH_EXPIRATION_MS` | Optional | `604800000` | 7 days default (also falls back to `JWT_REFRESH_EXPIRATION`) |
| `JWT_ISSUER` | Optional | `coursehub-api` | JWT `iss` claim (enforced during token verification) |
| `FRONTEND_URL` | Yes | `https://yourdomain.com` | Used in password reset email links |
| `CORS_ALLOWED_ORIGINS` | Yes | `https://yourdomain.com,https://www.yourdomain.com` | Comma-separated allowed origins/patterns |
| `APP_COOKIE_SECURE` | Yes | `true` | Must be `true` over HTTPS |
| `APP_COOKIE_SAME_SITE` | Yes | `None` | Required for cross-domain Vercel <-> API refresh cookie |
| `APP_AUTH_MOCK_OAUTH2_ENABLED` | Fixed | `false` | Always `false` in production |
| `APP_PAYMENT_MOCK_ENABLED` | Fixed | `false` | Always `false` in production (disables `/orders/*/complete` mock) |
| `GOOGLE_CLIENT_ID` | Optional | `<google-oauth-client-id>` | Required if enabling `/auth/oauth2/google` (fail-closed when blank) |
| `CLOUDINARY_CLOUD_NAME` | Yes | `<cloud-name>` | Media storage account |
| `CLOUDINARY_API_KEY` | Yes | `<api-key>` | Stored only in secret manager |
| `CLOUDINARY_API_SECRET` | Yes | `<api-secret>` | Stored only in secret manager |
| `MAIL_HOST` | Yes | `smtp.gmail.com` | Real SMTP host |
| `MAIL_PORT` | Yes | `587` | STARTTLS port |
| `MAIL_USERNAME` | Yes | `noreply@yourdomain.com` | Real sender address |
| `MAIL_PASSWORD` | Yes | `<smtp-app-password>` | Gmail App Password / SMTP key |
| `ADMIN_BOOTSTRAP_EMAIL` | First boot | `admin@yourdomain.com` | Creates initial admin if email not found |
| `ADMIN_BOOTSTRAP_PASSWORD` | First boot | `<strong-initial-admin-password>` | Rotate/remove after initial login |
| `MAX_FILE_SIZE` | Optional | `100MB` | Max uploaded video/file size |
| `MAX_REQUEST_SIZE` | Optional | `100MB` | Max multipart HTTP request size |
| `APP_RATE_LIMIT_ENABLED` | Optional | `true` | Enables Redis/memory rate limiter |
| `APP_RATE_LIMIT_AUTH_PER_MIN` | Optional | `20` | Auth requests/min/IP |
| `APP_RATE_LIMIT_API_PER_MIN` | Optional | `120` | General API requests/min/IP |

---

## 2. Frontend Environment Variables (`coursehub-frontend` / Vercel)

| Variable | Required | Production Value | Notes |
| --- | --- | --- | --- |
| `VITE_API_URL` | Yes | `https://api.yourdomain.com/api/v1` | Must point to HTTPS backend URL |
| `VITE_ENABLE_MOCK_OAUTH2` | Yes | `false` | Disables mock Google button |
| `VITE_ENABLE_MOCK_PAYMENT` | Yes | `false` | Disables mock checkout confirmation modal in production |
| `VITE_GOOGLE_CLIENT_ID` | Optional | `<google-web-client-id>` | Public OAuth Web Client ID (enables Google Sign-In button on `/login`) |

