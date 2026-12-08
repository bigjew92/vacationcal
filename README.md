# Vacation Home

A self-hosted, mobile-first web app for a shared family vacation home: a color-coded booking calendar, a live `.ics` feed for Apple/Google Calendar, a shared supplies checklist, and pinned house info.

**Stack:** Next.js 15 (App Router) · TypeScript · Tailwind CSS · SQLite (`better-sqlite3` + Drizzle ORM) · `jose` signed session cookies · `bcryptjs` · `ical-generator`.

---

## Quick start (Docker)

```bash
curl -fsSL -o docker-compose.yml https://raw.githubusercontent.com/bigjew92/arrowheadcal/main/docker-compose.yml
curl -fsSL -o .env https://raw.githubusercontent.com/bigjew92/arrowheadcal/main/.env.example
# Put a long random value in SESSION_SECRET:
#   openssl rand -base64 48
# and set NEXT_PUBLIC_APP_NAME (e.g. "Lake House").

docker compose up -d
```

Open `https://<your-hostname>` (see [reverse proxy](#reverse-proxy--cloudflare-tunnel)). **The first account you create becomes the admin.** Everyone else joins with an invite code (Settings → Admin → *New invite*), so no email/SMTP setup is needed.

Data lives in `./data/vacation-home.db` on the host (mapped to `/app/data`). The schema is created and migrated automatically on startup. There is no migration step.

### Updating

```bash
docker compose pull && docker compose up -d
```

### Backups

SQLite runs in WAL mode. For a consistent snapshot while the app is running:

```bash
docker exec vacation-home node -e "require('better-sqlite3')('/app/data/vacation-home.db').backup('/app/data/backup.db').then(()=>console.log('ok'))"
```

Then copy `./data/backup.db` somewhere safe. (Or stop the container and copy the whole `./data` folder.)

---

## Environment variables

| Variable | Required | Description |
|---|---|---|
| `SESSION_SECRET` | **yes** | Random string, at least 32 characters, used to sign session cookies. Changing it signs everyone out. |
| `NEXT_PUBLIC_APP_NAME` | no | Name shown in the header, page title, and calendar events (`"<Name> at <App Name>"`). Default `Vacation Home`. Read at runtime, so a restart is enough. |
| `DATABASE_PATH` | no | SQLite file path. Default `/app/data/vacation-home.db` in Docker, `./data/vacation-home.db` locally. |
| `COOKIE_SECURE` | no | Defaults to `true` in production (cookies only sent over HTTPS). Set `false` **only** if you access the app over plain HTTP, e.g. `http://192.168.1.10:3000` on a LAN with no TLS proxy. |

---

## Reverse proxy / Cloudflare Tunnel

The container listens on port **3000** over plain HTTP and expects TLS to be terminated in front of it. Session cookies are `Secure` by default, so **open the app through your HTTPS hostname**, not `http://ip:3000` (or set `COOKIE_SECURE=false` for HTTP-only LAN use).

**Cloudflare Tunnel** (`cloudflared` config):

```yaml
ingress:
  - hostname: house.example.com
    service: http://localhost:3000
  - service: http_status:404
```

If you put Cloudflare Access (or any SSO) in front of the site, add a **bypass** rule for the path `/api/calendar/feed.ics`. Calendar apps can't log in, and the feed is already protected by its own secret token.

**Caddy:**

```
house.example.com {
  reverse_proxy localhost:3000
}
```

**nginx:**

```nginx
server {
  listen 443 ssl;
  server_name house.example.com;
  # ssl_certificate ...;
  location / {
    proxy_pass http://127.0.0.1:3000;
    proxy_set_header Host $host;
    proxy_set_header X-Forwarded-Host $host;
    proxy_set_header X-Forwarded-Proto $scheme;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
  }
}
```

Keep the `Host` header intact. Next.js server actions reject requests whose origin doesn't match the host.

---

## Features

- **Accounts:** the first user is admin. Admins create single-use invite codes (14-day expiry, shareable link), reset forgotten passwords (generates a temporary password and signs that user out everywhere), promote or demote admins, remove members, and edit or delete any booking or note. Sessions last 30 days (HTTP-only cookie). Changing your password signs out your other devices.
- **Calendar:** monthly grid in each member's color. Tap a check-in day, then a check-out day, or use **+ Book Stay**. An upcoming-stays list sits below the grid. The check-out day is shown faded, and a same-day turnover is *not* a conflict.
- **Conflicts:** overlapping stays are blocked unless the booker turns on **Allow overlap** (sharing the house). Shared stays get a badge.
- **Calendar feed:** `GET /api/calendar/feed.ics?token=…` serves all-day `VEVENT`s (DATE values, so no timezone drift). The **Sync** button in the header offers one-tap subscribe buttons for Apple Calendar and Google Calendar plus a copyable URL for Outlook/other apps. Admins can rotate the token in Settings.
- **House Notes:** dedicated admin-editable **Wi-Fi** (with Share button and scannable QR code) and **Door lock code** sections, a **Checkout checklist** that automatically resets items 24 hours after they're checked off, a **Supplies & shopping** checklist, custom **House info** cards (with optional checkbox mode), and a general **Maintenance & notes** feed (also with optional checklist mode).
- **PWA & mobile-first UI:** installable Progressive Web App with offline fallback, light / dark / system theme, 44px+ touch targets, sticky bottom navigation, and iPhone safe-area support.

---

## Local development

```bash
npm install
cp .env.example .env.local   # set SESSION_SECRET
npm run dev                   # http://localhost:3000
```

`npm run typecheck` runs the TypeScript compiler.

### Changing the schema

Migrations live in `src/db/index.ts` (`MIGRATIONS` array) and are tracked with SQLite's `PRAGMA user_version`. To change the schema, **append** a new SQL string and update `src/db/schema.ts` to match. Never edit an existing entry. Pending migrations run automatically on the next start.

---

## Project layout

```
src/
  app/
    (auth)/login, register     sign-in / invite-code registration
    (app)/page.tsx              calendar
    (app)/notes                 supplies, house info, notes feed
    (app)/settings              profile, color, theme, password, admin panel
    actions/                    server actions (auth, bookings, house, settings)
    api/calendar/feed.ics       public iCal feed (token-protected)
    api/health                  container health check
  components/                   UI (calendar, booking sheet, sync modal, nav…)
  db/                           Drizzle schema + auto-migrating SQLite connection
  lib/                          auth/session, dates, color palette, config
  middleware.ts                 redirects signed-out users to /login
Dockerfile                      multi-stage build (Debian slim, native better-sqlite3)
docker-entrypoint.sh            fixes ./data ownership, then drops to the non-root "node" user
```
