# Putting InternHub online

You need a PostgreSQL database and a host that runs a Node 22 process or a Docker image. The website and API are one service.

1. Create a database (Neon and Supabase both have free plans) and copy its connection string.
2. Create a web service from this repository.
   - Build: `npm ci && npm run build`
   - Start: `npm start`
   - Health check: `/api/health`
3. Set the environment:

| Name | Value |
| --- | --- |
| `NODE_ENV` | `production` |
| `DATABASE_URL` | the connection string |
| `DATABASE_SSL` | `true` for hosted databases |
| `JWT_SECRET` | a random string of at least 32 characters |
| `DEMO_MODE` | `true` only for a public demo with made-up data |

Do not set `API_PORT`. The host provides `PORT`. Tables are created on first start.

For a public demo, load the sample data once with `npm run db:seed`. **Never turn on `DEMO_MODE` where real students have accounts:** it lets anyone enter the demo accounts without a password.
