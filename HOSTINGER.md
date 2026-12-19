# Hostinger deployment

The two apps are separate Node.js applications. Deploy `studio-backend/` as a
private HTTPS app and `registration-app/` as the public HTTPS app. Use a
Hostinger plan that supports persistent Node.js applications, MySQL 8+ or
MariaDB 10.6+, and Node.js 22 or newer.

## Configure the database and secrets

Create a MySQL database and user in hPanel. Hostinger's database setup adds a
`DATABASE_URL` automatically; the Studio app accepts it or the manual `MYSQL_*`
settings in `studio-backend/.env.hostinger.example`. Set the remaining Studio
environment variables from that example and the public app's variables from
`registration-app/.env.hostinger.example`. Use the actual private Studio HTTPS
origin and the same random `PRIVATE_STUDIO_AUTH` value in both apps. Keep
passwords and secrets in Hostinger's environment settings, not in Git.

Set `HOSTINGER_UPLOAD_DIR` to a persistent writable directory outside the
public web root. This stores student photos and diet PDFs that previously used
R2. Back up this directory along with the MySQL database.

Set `HOSTINGER_PUBLIC_ORIGINS` in the Studio app to the exact HTTPS origins
served by it, comma-separated (for example, the bare Studio domain and its
`www` alias). Studio uses this allowlist to validate browser-originated API
requests behind Hostinger's reverse proxy. Do not add origins you do not
control.

## Initialize and build

In `studio-backend/`, install the locked dependencies and run
`pnpm db:hostinger-migrate` once. It generates MySQL DDL from the checked-in
SQLite migration history and creates the tables and indexes; it does not copy
application data. To restore a SQLite database file or a SQLite `.sql` export,
use a fresh Hostinger database and run `pnpm db:hostinger-import <backup-file>`
from `studio-backend/` after configuring its MySQL environment variables. The
importer adds any runtime-created tables and indexes found in the backup,
imports their rows in a transaction, and stops if any destination table already
contains data. Keep an untouched copy of the backup and verify the restored
workspace and student records before switching the public app over.

The database import does not copy files from Cloudflare R2. Export the existing
`BUCKET` objects separately and place each object at the same key beneath
`HOSTINGER_UPLOAD_DIR` (for example, `diet/<owner>/<id>.pdf`); the database
backup contains references to those keys. If you skip this, previously uploaded
diet PDFs and nutrition photos will be unavailable after cutover.

For each app, run:

```text
pnpm install --frozen-lockfile
pnpm build:hostinger
pnpm start:hostinger
```

The Hostinger build creates a Next.js standalone server with Webpack and copies
its static assets into the standalone bundle. Configure each Hostinger Node.js
app to run the `start:hostinger` package script; it uses the `PORT` value
supplied by the host. In hPanel, use
`npm run start:hostinger` if it expects an npm startup command. Do not use the
default `npm start`, which intentionally remains the Cloudflare Wrangler
command. Map the public domain to
`registration-app/` and a private subdomain to `studio-backend/`. Keep the
Studio subdomain on HTTPS; the public registration app sends its service token
server-to-server.

For the Hostinger `registration-app` deployment, set `HOSTINGER_BUILD=1` in
hPanel and keep its output directory set to `.next`. This makes the configured
`pnpm run build` command use the standalone Next.js build; without the flag it
continues to use the Cloudflare/Vinext build.
Also set `REGISTRATION_PUBLIC_ORIGINS=https://register.shlokamyoga.com`. The
registration app reads and writes student registration data through the
private Studio API, so it uses the Studio MySQL database and does not need a
separate registration database.

The Studio owner signs in at `/login` using the configured owner email and
password. `HOSTINGER_OWNER_ID` must remain unchanged after the first use because it
identifies the workspace. If restoring an existing workspace backup, configure
it to the same owner ID as that data; otherwise, use a new stable value. The
first owner session creates the default workspace in the new database.

Hostinger deployment uses Next.js' Node server and the MySQL/file-storage
adapters. The existing Cloudflare `dev`, `build`, and `start` scripts remain
available for the current Cloudflare deployment.
