# Teacher's PET deployment pipeline

Every push to `main` flows through three environments with two manual approval gates:

```
push to main ──▶ DEV (automatic) ──▶ smoke test ──▶ UAT (approval) ──▶ PROD (approval) ──▶ smoke test
```

GitHub Actions owns all deploys via the Vercel CLI (`.github/workflows/deploy.yml`).
The Vercel Git integration must stay **disconnected** on the `teachers-pet`
project — if it is ever reconnected, Vercel deploys every push straight to
production and bypasses the gates.

Pull requests run `.github/workflows/ci.yml` (`lint-and-build`), which branch
protection requires before merging.

## Environments

| Env  | URL | Backend (Supabase) | Gate |
|------|-----|--------------------|------|
| DEV  | https://innobuntu-teachers-pet-dev.vercel.app | production project ⚠ | none — deploys on every push to main |
| UAT  | https://innobuntu-teachers-pet-uat.vercel.app | production project ⚠ | required reviewer on the `uat` environment |
| PROD | https://www.innobuntu.co.za | production project | required reviewer on the `production` environment |

> ⚠ **Shared database (decided 2026-11-29):** DEV and UAT talk to the live
> Supabase project. Anything done while testing — sign-ups, staff invites,
> learner imports — lands in real data and sends real emails. Use a test
> school for testing. To split it later: create a Supabase project, run
> `supabase/schema.sql` and the `migration-*.sql` files in order, then set
> `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` and
> `NEXT_SUPABASE_SERVICE_ROLE_KEY` on the `dev` and `uat` environments.
> Nothing else in the pipeline changes.

- **UAT is not a rebuild.** Approving the UAT gate re-aliases the exact DEV
  deployment, so UAT signs off on the byte-identical artifact. Because
  `NEXT_PUBLIC_SITE_URL` is baked in at build, links in emails sent from UAT
  point at the DEV URL.
- **PROD is a separate build** of the same commit, with production values and
  `VERCEL_ENV=production` — the only build whose `robots.txt` and meta tags
  allow search engines to index. DEV/UAT are always `noindex`.

## Configuration

All values live in GitHub (*Settings → Secrets and variables → Actions*), not Vercel.

**Repository secrets** (deploy plumbing and shared values)

| Name | Value |
|------|-------|
| `VERCEL_TOKEN` | token from vercel.com → Account Settings → Tokens |
| `VERCEL_ORG_ID` | Vercel account/team ID (`.vercel/project.json` → `orgId`) |
| `VERCEL_PROJECT_ID` | `teachers-pet` project ID (`.vercel/project.json` → `projectId`) |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase anon key |
| `NEXT_SUPABASE_SERVICE_ROLE_KEY` | Supabase service role key |
| `RESEND_API_KEY` | Resend API key |

**Repository variables**

| Name | Value |
|------|-------|
| `VERCEL_SCOPE` | Vercel account slug the project lives under |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL |
| `EMAIL_FROM` | optional; defaults to `Teacher's PET <no-reply@innobuntu.co.za>` |

**Environment variables** (*Settings → Environments*)

| Environment | `NEXT_PUBLIC_SITE_URL` |
|-------------|------------------------|
| `dev` | `https://innobuntu-teachers-pet-dev.vercel.app` |
| `production` | `https://www.innobuntu.co.za` (the prod job refuses anything else) |

Environment-level values override repository-level ones, so a future
per-environment Supabase project only needs entries on that environment.

Supabase must also accept the DEV and UAT URLs as auth redirects:
*Authentication → URL Configuration → Redirect URLs* →
`https://innobuntu-teachers-pet-dev.vercel.app/**` and
`https://innobuntu-teachers-pet-uat.vercel.app/**`.

## Approving a release

Actions → the running **Deploy** workflow → *Review deployments* → tick
`uat` (or `production`) → *Approve and deploy*. Rejecting simply stops the
pipeline; DEV keeps the new build, UAT/PROD keep the old one.

Database migrations are not part of the pipeline. When a release includes a
`supabase/migration-*.sql` file, run it in the Supabase SQL Editor right
before approving `production`, and check that it is safe for the code that is
still live.

## Rolling back

- **PROD (fastest):** Vercel dashboard → `teachers-pet` → Deployments → pick
  the previous production deployment → ⋯ → *Promote to Production*. Instant,
  no rebuild. CLI equivalent: `vercel rollback --token=…`.
- **PROD (reproducible):** revert the offending commit on `main` (via a PR)
  and let the pipeline run again, or re-run the last good Deploy workflow from
  the Actions tab (gates are re-approved).
- **DEV/UAT:** re-point the alias at any older deployment:
  `vercel alias set <older-deployment-url> innobuntu-teachers-pet-uat.vercel.app --scope=<VERCEL_SCOPE>`.

A rollback does not undo a database migration.

## Smoke test

`scripts/smoke.mjs` runs after every DEV deploy and after every PROD deploy.
It is read-only: the landing page, FAQ and structured data render, the login,
register and privacy pages load, `/dashboard` sends signed-out visitors to
`/login`, `/set-password` rejects a bogus token (proving the server can reach
Supabase), the crawler files (`robots.txt`, `sitemap.xml`, `llms.txt`, share
image, manifest) respond, and there are no console errors. On production it
also requires `robots.txt` to allow crawling; everywhere else it must block it.

Run it locally against any URL:

```
yarn smoke https://innobuntu-teachers-pet-dev.vercel.app
yarn smoke https://www.innobuntu.co.za --indexable
```

Locally, `SMOKE_BROWSER_CHANNEL=chrome` uses your installed Chrome instead of
Playwright's browser download.

## Toolchain

Node 24 everywhere (`package.json` `engines`, both workflows; set the Vercel
project's Node.js version to 24.x to match). Yarn 4 via corepack
(`packageManager` in `package.json`); `yarn.lock` is the only lockfile.

## Upgrade path (Vercel Pro)

The Hobby plan is for non-commercial use. Moving the project to a Pro team
only changes `VERCEL_ORG_ID`, `VERCEL_SCOPE` and the token; Pro custom
environments could later replace the alias flips. Secrets, gates and workflow
structure stay as-is.
