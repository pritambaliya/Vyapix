# Vyapix Multi-Frontend & API Deployment Guide

## Architecture Overview

| Service | Local URL | Production URL | Source Root |
|---|---|---|---|
| Vyapix Main Client | `http://localhost:5173` | `https://vyapix.com` | `client/` |
| Vyapix Super Admin Portal | `http://localhost:5174` | `https://admin.vyapix.com` | `admin/` |
| Vyapix Backend API | `http://localhost:5000` | `https://api.vyapix.com` | `server/` |

---

## 1. Backend Server (`server/`)

### Required Environment Variables
Configure `server/.env` (see `server/.env.example`):

- `PORT=5000`
- `NODE_ENV=production`
- `MONGO_URI=<MongoDB Atlas Replica Set connection string>`
- `CLIENT_URL=https://vyapix.com`
- `ADMIN_CLIENT_URL=https://admin.vyapix.com`
- `CORS_ORIGINS=https://vyapix.com,https://www.vyapix.com,https://admin.vyapix.com`
- `JWT_SECRET=<strong random secret>`
- `BILLING_JWT_SECRET=<strong random secret>`
- `ADMIN_EMAIL=<single super admin login email>`
- `ADMIN_PASSWORD=<strong super admin password>`
- `ADMIN_JWT_SECRET=<strong independent 24+ char random secret>`
- `ADMIN_COOKIE_DOMAIN=.vyapix.com` (recommended when `admin.vyapix.com` and `api.vyapix.com` share root domain)
- `CLOUD_NAME`, `API_KEY`, `API_SECRET` (Cloudinary)
- `EMAIL_USER`, `EMAIL_PASS`, `EMAIL_FROM`, `EMAIL_FROM_NAME` (Gmail SMTP)
- `GEMINI_API_KEY`, `CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_API_TOKEN`

### Super Admin Authentication Configuration
Super Admin authentication is verified directly against backend environment variables (`ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ADMIN_JWT_SECRET`) with no database admin user collection or seed script required:

1. **Local Development (`server/.env`):** Set `ADMIN_EMAIL`, `ADMIN_PASSWORD`, and a strong random `ADMIN_JWT_SECRET` (24+ chars). Never commit `server/.env` and never copy admin credentials into `admin/.env`.
2. **Production Hosting (Render / Railway / VPS):** Configure `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ADMIN_JWT_SECRET`, `ADMIN_CLIENT_URL`, and `ADMIN_COOKIE_DOMAIN` in the host's encrypted environment variable settings.
3. **Credential Updates:** Changing `ADMIN_EMAIL`, `ADMIN_PASSWORD`, or `ADMIN_JWT_SECRET` takes effect immediately after restarting or redeploying the backend server and invalidates prior admin sessions.

```bash
cd server
npm install --omit=dev
npm start
```

> Note: `server.js` enables `app.set("trust proxy", 1)` in `NODE_ENV=production`, so reverse proxies (Render, Railway, Nginx, Cloudflare) must forward `X-Forwarded-Proto: https` and `X-Forwarded-For`.

---

## 2. Main Vyapix Frontend (`client/`)

### Environment Variables
Set before running `npm run build` in your hosting platform (Vercel / Netlify / Cloudflare Pages):

```env
VITE_API_URL=https://api.vyapix.com/api
```

### Build & SPA Routing
- Root Directory: `client`
- Build Command: `npm install && npm run build`
- Output Directory: `dist`
- SPA Fallback: Handled automatically via `client/vercel.json` (Vercel) and `client/public/_redirects` (Netlify/Render/Cloudflare Pages).

---

## 3. Super Admin Portal Frontend (`admin/`)

### Environment Variables
Set independently in a separate frontend project/deployment for `admin.vyapix.com`:

```env
VITE_ADMIN_API_URL=https://api.vyapix.com/api
```

> Do not embed `localhost` URLs in production environment variables; `admin/src/services/api.js` reads exclusively from `import.meta.env.VITE_ADMIN_API_URL || '/api'`.

### Build & SPA Routing
- Root Directory: `admin`
- Build Command: `npm install && npm run build`
- Output Directory: `dist`
- SPA Fallback & Security Headers: Configured via `admin/vercel.json` (`X-Robots-Tag: noindex, nofollow`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`) and `admin/public/_redirects`.

---

## 4. Custom Domain & Cookie Configuration (`admin.vyapix.com` & `api.vyapix.com`)

1. **DNS Records:**
   - `vyapix.com` / `www.vyapix.com` → Point A/CNAME to Main Client host.
   - `admin.vyapix.com` → Point CNAME to Admin Client host.
   - `api.vyapix.com` → Point CNAME to Backend Server host.
2. **HTTPS / TLS:** Enforce HTTPS on all three origins; production cookies (`adminToken`, `token`, `billingToken`) set `Secure=true` and `HttpOnly=true`.
3. **Subdomain Cookie Rules:**
   - Because `admin.vyapix.com` communicates with `api.vyapix.com` across subdomains, set `ADMIN_COOKIE_DOMAIN=.vyapix.com` only if both share `.vyapix.com` and keep `SameSite=none; Secure=true` in production.
   - All `admin/` API calls use Axios `withCredentials: true`.
4. **Google AdSense Public Readiness (Optional):**
   - When enabling AdSense in `/adsense`, serve your Publisher `ads.txt` file at `https://vyapix.com/ads.txt` and ensure ads are only rendered on public marketing pages (`client/src/Components/common/PublicAdSlot.jsx`).
