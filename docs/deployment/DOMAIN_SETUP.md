# Custom Domain & HTTPS Configuration Guide (CourseHub)

Target production URLs:
- **Frontend**: `https://DOMAIN_CUA_TOI` (and optional `https://www.DOMAIN_CUA_TOI` redirect)
- **Backend API**: `https://api.DOMAIN_CUA_TOI`

> [!IMPORTANT]
> Do not purchase domains automatically. Use reputable registrars (Cloudflare Registrar, Namecheap, Porkbun, Google/Squarespace Domains) and verify DNS values directly inside your Vercel and Cloud Provider dashboards — never guess DNS records.

---

## 1. Domain Selection Tips

- Prefer short, clean names without hyphens (`.com`, `.vn`, `.edu.vn`, `.dev`, `.io`).
- Managing authoritative DNS through **Cloudflare DNS** (free plan) is strongly recommended for fast propagation, DNSSEC, and unified management.

---

## 2. Connect Frontend Domain to Vercel

1. Open **Vercel Dashboard -> Your Project -> Settings -> Domains**.
2. Enter `DOMAIN_CUA_TOI` and click **Add**. Add `www.DOMAIN_CUA_TOI` if you want `www` redirected to apex (or vice versa).
3. Copy the **exact** DNS records displayed by Vercel (typically an `A` record for the apex domain and a `CNAME` record for `www` — use ONLY the exact values Vercel generates for your account).
4. In your DNS provider (e.g., Cloudflare):
   - Add the exact `A` and `CNAME` records.
   - If using Cloudflare Proxy (orange cloud) with Vercel, set SSL mode to **Full (strict)** or disable proxy (DNS-only / gray cloud) during initial Vercel SSL issuance to avoid ACME validation loops.
5. Wait for Vercel to display **Valid Configuration** and **SSL Certificate Issued**.

---

## 3. Connect Backend Subdomain (`api.DOMAIN_CUA_TOI`)

### If using Railway / Render / Fly.io
1. Open your backend service **Custom Domains** panel and add `api.DOMAIN_CUA_TOI`.
2. Copy the exact `CNAME` (or `A`/`AAAA` for Fly.io) target provided by the platform (plus any TXT domain verification record if requested).
3. Add that exact record in your DNS manager.
4. Keep SSL terminated via the cloud provider (or Cloudflare **Full (strict)**). Do **NOT** use Cloudflare "Flexible" SSL (causes infinite redirect loops or insecure HTTP origin).

### If using a Cloud VPS (Nginx + Let's Encrypt)
1. Point `api.DOMAIN_CUA_TOI` `A` record directly to the VPS public IPv4 address.
2. Once DNS resolves, run:
   ```bash
   sudo certbot --nginx -d api.DOMAIN_CUA_TOI
   ```
3. Verify automatic certificate renewal timer:
   ```bash
   sudo systemctl status certbot.timer
   sudo certbot renew --dry-run
   ```

---

## 4. Align Cross-Origin Environment Variables After Domain Cutover

1. **Vercel (`coursehub-frontend`)**:
   - `VITE_API_URL=https://api.DOMAIN_CUA_TOI/api/v1`
   - Redeploy frontend so Vite embeds the custom API domain.
2. **Backend (`coursehub`)**:
   - `FRONTEND_URL=https://DOMAIN_CUA_TOI`
   - `CORS_ALLOWED_ORIGINS=https://DOMAIN_CUA_TOI,https://www.DOMAIN_CUA_TOI`
   - `APP_COOKIE_SECURE=true`
   - `APP_COOKIE_SAME_SITE=None`
   - Restart backend service.

---

## 5. DNS, HTTPS & Redirect Verification

Run from a terminal after DNS changes propagate:
```bash
# 1. Verify DNS records
nslookup DOMAIN_CUA_TOI
nslookup api.DOMAIN_CUA_TOI

# 2. Verify HTTPS & HTTP->HTTPS redirect on Frontend
curl -I http://DOMAIN_CUA_TOI
curl -I https://DOMAIN_CUA_TOI

# 3. Verify Backend HTTPS, SSL cert & health endpoint
curl -fsS https://api.DOMAIN_CUA_TOI/actuator/health

# 4. Verify CORS preflight header from Frontend origin
curl -i -X OPTIONS https://api.DOMAIN_CUA_TOI/api/v1/courses/public/stats \
  -H "Origin: https://DOMAIN_CUA_TOI" \
  -H "Access-Control-Request-Method: GET"
```
Confirm `Access-Control-Allow-Origin: https://DOMAIN_CUA_TOI` and `Access-Control-Allow-Credentials: true` appear in the response headers.

