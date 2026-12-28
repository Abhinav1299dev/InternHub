# Putting InternHub online

You need a PostgreSQL database and somewhere to run Node 22. Set these on the host:

| Name | Value |
| --- | --- |
| `DATABASE_URL` | the connection string |
| `DATABASE_SSL` | `true` if the database needs SSL and its connection string does not already ask for it |
| `JWT_SECRET` | a random string of at least 32 characters |
| `DEMO_MODE` | `true` only for a public demo with made-up data |
| `CRON_SECRET` | demo only: a random string of at least 16 characters, used by the nightly reset |

**Never turn on `DEMO_MODE` where real students have accounts.** It lets anyone enter the demo accounts without a password, and the nightly reset replaces everything in the database. In return, a demo refuses real email addresses and does not keep uploaded résumés or logos.

## Vercel with Neon

[`vercel.json`](../vercel.json) has the settings. The website is served as static files and the API runs as one function ([`api/index.js`](../api/index.js)).

1. Import the repository in Vercel and add the variables above, except `DATABASE_URL`.
2. Under Storage, create a Neon database in Singapore, next to the function, and connect it to Production only. This sets `DATABASE_URL`.
3. Deploy again. The build creates the tables and, on a demo, loads the sample data the first time.

The build is the only thing that changes the tables. Preview deployments have no database, so they cannot touch the live one.

## Any other host

The website and API also run as one process, with the [`Dockerfile`](../Dockerfile) or without it.

- Build: `npm ci && npm run build`
- Start: `npm start`, with `NODE_ENV=production`
- Health check: `/api/health`

Do not set `API_PORT`; the host provides `PORT`. Tables are created on first start. For a demo, run `npm run db:seed` once, and have a scheduler call `/api/demo/reset` with `Authorization: Bearer <CRON_SECRET>`.
