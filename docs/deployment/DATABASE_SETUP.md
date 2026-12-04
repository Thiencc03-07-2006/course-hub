# Cloud Database (MySQL 8) & Redis Production Setup

## 1. Local vs Production Changes Made

To eliminate demo credentials and destructive DDL from production:
1. **`V1__coursehub_schema.sql`**: Removed `DROP TABLE IF EXISTS` statements and converted `CREATE TABLE` to `CREATE TABLE IF NOT EXISTS`.
2. **Seed data split**:
   - Production migrations (`classpath:db/migration`): [`V1__coursehub_schema.sql`](../../coursehub/src/main/resources/db/migration/V1__coursehub_schema.sql) (27 tables), [`V2__coursehub_constraints.sql`](../../coursehub/src/main/resources/db/migration/V2__coursehub_constraints.sql) (FKs, enums, domain & `'DELETE'`/`'UNBLOCK'` audit checks), [`V3__coursehub_indexes.sql`](../../coursehub/src/main/resources/db/migration/V3__coursehub_indexes.sql) (deduplicated performance & cleanup indexes), and [`V4__seed_roles.sql`](../../coursehub/src/main/resources/db/migration/V4__seed_roles.sql) (seeds ONLY `ROLE_STUDENT`, `ROLE_INSTRUCTOR`, `ROLE_ADMIN`). Legacy duplicate scripts in `database/` have been removed so Flyway is the single source of truth.
   - Local dev seed (`classpath:db/seed-dev`): [`V99__dev_sample_data.sql`](../../coursehub/src/main/resources/db/seed-dev/V99__dev_sample_data.sql) runs ONLY when `SPRING_PROFILES_ACTIVE=dev`.
3. **One-time Production Admin Bootstrap**: Instead of shipping hardcoded passwords in SQL migrations, `AdminBootstrapInitializer` creates an initial administrator account on startup **only** if `ADMIN_BOOTSTRAP_EMAIL` and `ADMIN_BOOTSTRAP_PASSWORD` are configured and that email does not exist yet.
4. **Docker Compose hardening**: [`docker-compose.yml`](../../docker-compose.yml) binds local MySQL (`127.0.0.1:3307`) and Redis (`127.0.0.1:6379`) to loopback and uses `${MYSQL_ROOT_PASSWORD}` consistently in both container initialization and `mysqladmin` healthcheck. [`docker-compose.prod.yml`](../../docker-compose.prod.yml) keeps both services on an unexposed internal Docker network and enforces required SMTP/DB/JWT secrets via `:?`.

> [!WARNING]
> If upgrading an existing **local** MySQL volume that previously executed older migration versions, Flyway checksums will differ. For clean local initialization, recreate the local Docker volume (`docker compose down -v && docker compose up -d`). Production databases initialize cleanly from `V1..V4` or add new versioned migrations (`V5+`) when live data must be preserved.

---

## 2. Cloud MySQL 8.x Provisioning

Recommended providers: **AWS RDS MySQL 8**, **Aiven for MySQL**, **DigitalOcean Managed MySQL**, **Cloud SQL (MySQL 8)**, or **Railway private MySQL**.

1. Create a MySQL `8.0.x` instance with `utf8mb4` character set (`utf8mb4_unicode_ci`).
2. Create a dedicated least-privilege database user (avoid `root` for application connections):
   ```sql
   CREATE DATABASE IF NOT EXISTS coursehub CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
   CREATE USER 'coursehub_app'@'%' IDENTIFIED BY '<STRONG_RANDOM_PASSWORD>';
   GRANT SELECT, INSERT, UPDATE, DELETE, CREATE, ALTER, INDEX, REFERENCES ON coursehub.* TO 'coursehub_app'@'%';
   FLUSH PRIVILEGES;
   ```
3. Network security:
   - Place MySQL in a private VPC / private project network reachable only from the backend service.
   - Do **NOT** allow `0.0.0.0/0` access on port `3306`.
   - Enforce TLS in connection string when crossing networks:
     `jdbc:mysql://<PRIVATE_HOST>:3306/coursehub?useSSL=true&requireSSL=true&serverTimezone=UTC&characterEncoding=UTF-8`
4. Let Flyway run automatically on backend boot (`spring.flyway.enabled=true`). Keep `spring.jpa.hibernate.ddl-auto=validate`.

---

## 3. Cloud Redis Provisioning

Used by CourseHub for:
- OTP storage & verification attempt counters
- Login brute-force lockout counters
- Distributed API & Auth endpoint rate limiting (`RateLimitFilter`)

Recommended providers: **Upstash Redis (TLS)**, **Redis Cloud**, **AWS ElastiCache**, or **Railway private Redis**.
- Configure `REDIS_HOST`, `REDIS_PORT`, `REDIS_PASSWORD`, and `REDIS_SSL_ENABLED=true` (required for Upstash / TLS endpoints).
- Enable password authentication (`requirepass`) and block public unauthenticated access.

---

## 4. Backup & Disaster Recovery

1. **Managed Cloud DB**: Enable automated daily snapshots (minimum 7–30 day retention) and Point-in-Time Recovery (PITR binary logging).
2. **VPS / Self-hosted automated daily dump cron**:
   ```bash
   # /etc/cron.d/coursehub-backup (runs 02:30 UTC daily)
   30 2 * * * root docker exec coursehub-mysql-prod mysqldump -u"$DB_USERNAME" -p"$DB_PASSWORD" --single-transaction --routines --triggers coursehub | gzip > /var/backups/coursehub/coursehub_$(date +\%F).sql.gz
   ```
   Encrypt off-host (e.g., upload to S3 / Cloudflare R2 with retention lifecycle) and test restoration quarterly:
   ```bash
   gunzip < coursehub_YYYY-MM-DD.sql.gz | docker exec -i coursehub-mysql-prod mysql -u"$DB_USERNAME" -p"$DB_PASSWORD" coursehub
   ```

