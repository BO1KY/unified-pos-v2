# Operations guide

This covers running, upgrading, backing up and restoring Unified POS. For the interface itself see [back-office-guide.md](back-office-guide.md); for what the ERP does see [erp-feature-matrix.md](erp-feature-matrix.md).

## Deployment shapes

| Shape | Data | Use |
| --- | --- | --- |
| Docker Compose (`docker compose up -d --build`) | PostgreSQL in the `pgdata` volume; Caddy for HTTPS | Normal self-hosted deployment |
| Render Blueprint (`render.yaml`) | Managed Render PostgreSQL; Docker web service | Small hosted test/production instance |
| Local development | PostgreSQL on `localhost`; `npm run dev` | Development and API test suites |

Secrets live in `.env` or the platform's environment settings. They are never stored in the database or sent to the browser.

## Environment variables

| Variable | Purpose | Notes |
| --- | --- | --- |
| `DATABASE_URL` | Prisma connection string | `postgresql://user:password@host:5432/pos?schema=public` |
| `JWT_SECRET` | Signs 15-minute access tokens | 32+ random characters; rotating it signs everyone out |
| `COOKIE_SECURE` | `true` when served over HTTPS | Caddy on a real domain handles HTTPS |
| `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB` | Docker database container | Compose only; keep in sync with `DATABASE_URL` |
| `SEED_ADMIN_EMAIL`, `SEED_ADMIN_PASSWORD` | Demo/admin account created by the seed | Seed only. Change the password after first sign-in |
| `SEED_CASHIER_EMAIL`, `SEED_CASHIER_PASSWORD` | Demo cashier created by the seed | Seed only |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` | Receipt email and enquiry notifications | Leave `SMTP_HOST` empty to disable email |
| `DOMAIN`, `SITE_DOMAIN` | Caddy hostnames | `SITE_DOMAIN` only for the separate `website/` stack |

For local development, set `DATABASE_URL` and `JWT_SECRET` in the shell before `npx prisma migrate deploy` and `npm run dev`.

## Start, upgrade and migrate

```powershell
# Start or rebuild
docker compose up -d --build

# App and database logs
docker compose logs -f app
docker compose logs -f db

# Apply pending migrations after an update
docker compose exec app npx prisma migrate deploy
```

The app's start command runs migrations before serving. Run `migrate deploy` explicitly when upgrading a stopped stack or a Render service whose start command does not include it.

**Seeding is for demos and test databases.** `npm run db:seed` (or `npx prisma db seed`) creates the demo business, branch, accounts and products. Do not reseed a live database: it can duplicate or overwrite demo data.

Health check: `GET /login` returns 200. The Render service uses this path.

## Backup

The database is the system of record. The business logo is stored inline in the database, so a dump includes it. Product `imageUrl` values may point to external media; keep those files or URLs in your asset backup too. The app container itself is disposable.

### Docker Compose, consistent custom-format dump

Run `pg_dump` inside the container and copy the file out. This avoids Windows PowerShell `>` re-encoding the dump as UTF-16.

```powershell
$stamp = Get-Date -Format "yyyyMMdd-HHmm"
docker compose exec -T db pg_dump -U pos -d pos -Fc -f /tmp/pos-$stamp.dump
docker compose cp db:/tmp/pos-$stamp.dump ".\backups\pos-$stamp.dump"
docker compose exec db rm "/tmp/pos-$stamp.dump"
```

Create `backups\` first and keep it out of git. A plain SQL dump works too:

```powershell
docker compose exec -T db pg_dump -U pos -d pos -f /tmp/pos.sql
docker compose cp db:/tmp/pos.sql .\backups\pos.sql
```

### Render or an external PostgreSQL

Use the platform's backup feature if it provides one, and also take an independent dump with `pg_dump` from a machine that can reach the database. Use the **external** connection string, not the private hostname, and store the file off the platform.

```powershell
pg_dump "postgresql://USER:PASSWORD@HOST:5432/pos?sslmode=require" -Fc -f .\backups\pos-$(Get-Date -Format "yyyyMMdd-HHmm").dump
```

### Schedule and retention

- Take a dump at least daily; hourly if the shop trades all day.
- Keep 7 daily, 4 weekly and 3 monthly copies, off the server and on storage with access control.
- Test a restore monthly (below), not just when something breaks.
- Back up before every migration, release or bulk import.
- Record the date, file size and checksum next to each copy. A zero-byte or tiny dump is a failed dump.

## Restore

Restore into a **scratch database first**; never experiment on live data.

### Drill into a scratch database

1. Copy the dump into the database container.
2. Create a separate database.
3. Restore and check row counts, then point a temporary `.env` at it if a full app check is needed.

```powershell
docker compose cp .\backups\pos-20260101-0900.dump db:/tmp/restore.dump
docker compose exec -T db psql -U pos -d postgres -c "CREATE DATABASE pos_restore;"
docker compose exec -T db pg_restore -U pos -d pos_restore --no-owner --clean --if-exists /tmp/restore.dump
docker compose exec -T db psql -U pos -d pos_restore -c "SELECT count(*) FROM sales; SELECT count(*) FROM products; SELECT count(*) FROM stock_ledger;"
docker compose exec db rm /tmp/restore.dump
```

For a plain SQL dump, use `psql -f /tmp/pos.sql` instead of `pg_restore`.

### Live restore

1. Put the shop into a safe state: stop the app (`docker compose stop app`) or block new sales.
2. Take one final dump of the damaged database if it still starts.
3. Restore into a fresh database name, verify it, then repoint `DATABASE_URL` to the new database and restart the app.
4. If restoring in place, stop writers, drop/recreate the database and run `pg_restore --clean --if-exists`.
5. Run `npx prisma migrate deploy` so the schema is at the expected migration level.
6. Verify: sign in, open Overview, check the latest sales and stock ledger, then allow trading.

Restoring an older dump loses sales and payments made after it. Reconcile the till and shifts manually before reopening.

## Routine checks

- `npm run test:nav` - no database required; catches broken navigation and role-policy drift.
- `npm run typecheck` and `npm run build` - before every release.
- DB suites - `scripts/api-test.mjs` and `scripts/scenario-test.mjs` only against a freshly reseeded database, never live.
- Sign-in, one test sale, receipt print and email if SMTP is on.
- Dashboard and reports for today's date and branch.
- Disk usage for `pgdata`, backups and Docker images.

## Security operations

- Keep `.env` out of git and restrict it to the service account. It contains database and SMTP secrets.
- Rotate `JWT_SECRET` only during a planned sign-out of all staff. Existing refresh tokens become unusable.
- Change seed passwords immediately on a new deployment and deactivate unused demo accounts.
- SMTP credentials stay in the environment; the Settings email page only shows status and sends a test.
- Admin-only screens are hidden from managers and refused by both middleware and the API, but only give the admin role to people who should change business-wide settings.
- Offline PIN switching is off by default for a reason; read the security note under Settings → Security before enabling it.
- Keep the host, Docker images and Node dependencies patched. Rebuild after updating `package-lock.json`.

## Troubleshooting

| Symptom | Likely cause | Action |
| --- | --- | --- |
| App restarts, database connection refused | Database not healthy or wrong `DATABASE_URL` | `docker compose ps`, `docker compose logs db`; wait for the health check |
| Sign-in loops back to `/login` | `JWT_SECRET` changed/missing, or cookies blocked over plain HTTP with `COOKIE_SECURE=true` | Check the secret and `COOKIE_SECURE`; use HTTPS or false for local HTTP |
| Build succeeds, pages show "Back office unavailable" | Browser needs to re-authenticate or the API is down | Reload, sign in again, check app logs |
| Receipts cannot be emailed | SMTP unset or rejected | Check Settings → Email & integrations and the app logs; test SMTP credentials |
| "Email is not set up" despite `.env` | App not restarted | Restart the app container |
| Back-office URL opens Overview unexpectedly | Role gate refused the page | Confirm the role under Staff → User accounts |
| Stock looks wrong after a count | Sales happened while the count was open | Review the stock ledger and recount in a quiet period |
| Migration fails | Dump taken with a newer schema, or pending migration contention | Restore from backup, inspect migration logs, deploy migrations before starting the new app |

## Deferred operations work

- Scheduled in-app backups and a restore UI are not built; use the commands above.
- No external log aggregation, uptime alerts or metrics stack is bundled. Add platform monitoring where available.
- No in-app audit-log viewer yet. The immutable stock ledger records stock movements; account and settings changes rely on application logs.
