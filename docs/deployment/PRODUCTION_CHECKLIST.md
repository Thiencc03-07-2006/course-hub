# CourseHub Production Readiness Checklist

## Security & Credentials
- [ ] `.env` files excluded from Git (`.gitignore` active at root).
- [ ] `JWT_SECRET` replaced with freshly generated `>= 256-bit` random key.
- [ ] Hardcoded Cloudinary/DB/JWT/Google/MySQL-healthcheck fallbacks removed from `application.yml` & `docker-compose.yml`.
- [ ] `SPRING_PROFILES_ACTIVE=prod` active in cloud backend.
- [ ] `springdoc` / Swagger UI disabled in production (`application-prod.yml`).
- [ ] `/actuator/health` and `/actuator/info` only exposed publicly (`management.health.mail.enabled=false`); `/actuator/**` protected by `ROLE_ADMIN`.
- [ ] `app.auth.mock-oauth2-enabled=false` verified (`/api/v1/auth/oauth2/mock` returns `403`).
- [ ] `app.payment.mock-enabled=false` & `VITE_ENABLE_MOCK_PAYMENT=false` verified (`/orders/{id}/complete` mock blocked in prod).
- [ ] `GOOGLE_CLIENT_ID` configured if Google Login is enabled (endpoint fails closed with `403` when blank).
- [ ] `app.dev.mock-email=false` verified with working SMTP OTP & password reset emails.
- [ ] Refresh token cookie verified `HttpOnly; Secure; SameSite=None` over HTTPS + `Origin` validation active.
- [ ] Rate limiting enabled on `/api/v1/auth/**` and `/api/v1/**`.
- [ ] Upload magic-byte validation active for Avatar (2MB), Thumbnail (5MB), PDF (20MB), and Video (100MB).
- [ ] IDOR protection verified: students cannot submit other students' quizzes, read other courses' quiz configs or un-enrolled lesson comments, complete mismatched course lessons, or alter other notes; instructors cannot view other instructors' student lists/quiz configs or edit others' courses/chapters/lessons/questions.

## Database & Redis
- [ ] Managed MySQL 8.x accessible ONLY via private network / TLS (port `3306`/`3307` NOT open to `0.0.0.0/0`).
- [ ] Managed Redis 7.x protected by password and private network / TLS (port `6379` NOT open to `0.0.0.0/0`).
- [ ] Flyway migrations `V1..V4` applied cleanly (verified on real MySQL 8 + Hibernate `validate`); `db/seed-dev` demo accounts excluded from production DB.
- [ ] Initial `ADMIN` account created via `ADMIN_BOOTSTRAP_EMAIL`/`ADMIN_BOOTSTRAP_PASSWORD` (and verified).
- [ ] Daily automated database backup schedule enabled & restore procedure tested.

## Frontend (Vercel) & Domain
- [ ] `coursehub-frontend` deployed on Vercel with `npm ci` + `npm run build` -> `dist`.
- [ ] `VITE_API_URL` points to `https://api.DOMAIN_CUA_TOI/api/v1` (no `localhost`).
- [ ] `vercel.json` SPA fallback verified on direct page refresh of `/courses/<slug>` & `/dashboard`.
- [ ] Root/www custom domain HTTPS active on Vercel.
- [ ] `api.DOMAIN_CUA_TOI` HTTPS certificate active & `CORS_ALLOWED_ORIGINS` matches exact frontend domains.

## End-to-End Functional Smoke Tests in Production
- [ ] Register -> OTP email arrives -> Verify OTP -> Resend OTP cooldown works -> Login -> Refresh page stays authenticated.
- [ ] Browse `/` live stats & categories -> Filter `/courses` (syncs URL) -> Open `/courses/:slug` -> Watch `isPreview` lesson -> View instructor public profile.
- [ ] Enroll free course & Checkout paid course -> View `/orders` order history -> Learn in `/learning/course/:courseId` -> Video/PDF/Quiz/Notes -> Review blocked under 30%, unlocked >= 30%.
- [ ] Instructor: Create course with thumbnail upload -> Add chapter & Video/PDF upload + Quiz Builder -> Manage `/instructor/students` -> Submit for review.
- [ ] Admin: Dashboard stats -> User Soft Lock / Ban -> Category CRUD -> Course Approve / Reject / Block / Delete -> Report resolution & auto-escalation.

