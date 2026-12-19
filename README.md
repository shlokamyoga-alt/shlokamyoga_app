# Shlokam Yoga App

Source for Shlokam Yoga registration, the student app, Studio, and the employee Recording Tracker. Install and build the two applications independently.

| Source | Purpose | Live link |
| --- | --- | --- |
| `registration-app/` | Public registration, student PWA, Studio sign-in and employee tracker | [Registration](https://register.shlokamyoga.com/) · [Student app](https://register.shlokamyoga.com/learn) · [Studio](https://register.shlokamyoga.com/studio) · [Recordings](https://register.shlokamyoga.com/recordings) |
| `studio-backend/` | Private Studio, attendance, memberships, staff and recording operations | Existing private Studio deployment |

## Build and hosting

Each application has its own `package.json` and pnpm lockfile. From each application's directory, use `pnpm install --frozen-lockfile` and `pnpm run build`. Use the Node and pnpm versions specified in the package manifest where present.

For Hostinger Node.js hosting with a MySQL/MariaDB database, follow [HOSTINGER.md](./HOSTINGER.md). The Hostinger-specific build and start scripts leave the existing Cloudflare deployment scripts unchanged.

The live applications use Vinext and Cloudflare runtime bindings. This GitHub repository stores source. Pushing to it does not automatically publish to the existing Sites deployments or migrate their databases. Configure runtime values through the host: the registration app needs `PRIVATE_STUDIO_ORIGIN` and `PRIVATE_STUDIO_AUTH`; Studio needs the Cloudflare `DB` and `BUCKET` bindings and its platform authentication and integration settings. Do not store live data, credentials, tokens or deployed secrets in Git. Review existing migration history before applying schema changes to a production database.

## Imported source revisions

- `registration-app/`: `24e60c18a68cc72bb4273e7e12419caaac61ef51`
- `studio-backend/`: `2207f381fd8c8bfea0a5f221e6b37ebbc57d9878`

The import excludes generated TypeScript caches. Zoom URLs in test fixtures use synthetic values.
