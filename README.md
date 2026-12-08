# Workflow Hub

A client & developer ticket portal. Clients create tasks and send updates; the developer controls four status signals:

| Signal | Status | Meaning |
|---|---|---|
| 🔴 Red `#DC2626` | Not Started | Submitted, waiting in the developer's queue |
| 🟡 Yellow `#EAB308` | In Progress | Developer is working on it |
| 🔵 Light Blue `#38BDF8` | On Hold | Blocked. A reason is required, and you can ask the client for information |
| 🟢 Green `#22C55E` | Completed | Done, with a completion note and optional proof files |

Allowed transitions (enforced on the server in `server/src/config/constants.js`):
Red → Yellow / Blue · Yellow → Blue / Green · Blue → Yellow / Green · Green → Yellow / Red (reopen, reason required).

## Stack
- **client/**: React 18, Vite, Tailwind CSS, React Router, Axios, Socket.IO client, Lucide icons
- **server/**: Node.js, Express, MongoDB/Mongoose, JWT, bcrypt, Socket.IO, node-cron, multer

## Quick start (no MongoDB needed)

```powershell
npm install
npm run install:all
npm run dev:memory
```

Open http://localhost:5173. With `dev:memory` the API starts a throwaway in-memory MongoDB and creates one developer and one client account. Their emails and passwords are the `SEED_*` values in `server/.env.example`. **Data is lost when the server stops.**

## Running with a real MongoDB

1. Copy `server/.env.example` to `server/.env`. Set `MONGO_URI`, set `USE_MEMORY_DB=false`, and set a long random `JWT_SECRET`.
2. Change the `SEED_*` passwords, then run `npm --prefix server run seed` once.
3. Start both servers with `npm run dev`.

## Tests

```powershell
npm test
```

The API suite (`server/tests/api.test.js`) runs against an in-memory database and covers:
- login and portal checks
- the ticket workflow from Red through Green and reopen
- a client being unable to change status, edit tickets, or reach another client's tickets, projects or files
- private notes and private files never reaching client APIs
- file type and magic-byte validation
- search and filters, the CSV export
- reminder de-duplication

## Hosting on Vercel + MongoDB Atlas
`vercel.json` deploys the whole app to Vercel. The website is served as static files, and `api/index.js` runs the Express API as a serverless function. Because Vercel has no always-on server:
- **Live updates** use a check every 30 seconds instead of websockets (the build sets `VITE_REALTIME=polling`).
- **Reminders** run once a day from Vercel Cron (`/api/cron/reminders`, 03:30 UTC). They also run whenever the developer opens the dashboard, at most once every `cronMinutes`.
- **Uploads** are limited to 4 MB per upload, because Vercel caps request size at 4.5 MB. Files are stored in MongoDB (GridFS).

Environment variables to set in Vercel (Settings → Environment Variables):

| Name | Value |
|---|---|
| `NODE_ENV` | `production` |
| `MONGO_URI` | Atlas connection string ending in `/workflow_hub?retryWrites=true&w=majority` |
| `JWT_SECRET` | long random string |
| `CRON_SECRET` | another long random string |
| `SEED_ON_START` | `true` |
| `SEED_DEV_NAME`, `SEED_DEV_EMAIL`, `SEED_DEV_PASSWORD` | first developer account |
| `SEED_CLIENT_NAME`, `SEED_CLIENT_EMAIL`, `SEED_CLIENT_PASSWORD` | first client account |

Atlas Network Access must allow `0.0.0.0/0`, because Vercel has no fixed IP address.

## Hosting on Render + MongoDB Atlas (free tiers)
`render.yaml` sets up one web service. It builds the client and serves the API, Socket.IO and the website from one URL. In production, uploaded files are stored inside MongoDB (GridFS), so no extra file storage is needed.

1. **MongoDB Atlas**: create a free M0 cluster and a database user. Under Network Access, allow `0.0.0.0/0` (Render's free plan has no fixed IP). Copy the connection string and add a database name, e.g. `…mongodb.net/workflow_hub?retryWrites=true&w=majority`.
2. **Render**: go to New → Blueprint and pick this GitHub repo. Render reads `render.yaml` and asks for:
   - `MONGO_URI`: the Atlas connection string
   - `SEED_DEV_NAME`, `SEED_DEV_EMAIL`, `SEED_DEV_PASSWORD`: the first developer account
   - `SEED_CLIENT_NAME`, `SEED_CLIENT_EMAIL`, `SEED_CLIENT_PASSWORD`: the first client account

   Use real, strong passwords. `JWT_SECRET` is generated automatically.
3. Once the deploy is live, open the `https://….onrender.com` URL and sign in. The accounts are created only when the database has no users, so you can then change passwords in Settings.

Free-plan limits:
- The service sleeps after about 15 minutes without visitors, and the first visit after that takes 30–60 s. Reminders do not run while it sleeps.
- A paid instance, or an uptime pinger hitting `/api/health`, keeps it awake.

Other hosts: run `npm run build`, then start the server with `NODE_ENV=production npm start`, and set the same variables. Set `CLIENT_ORIGIN` to your public URL if the host doesn't provide `RENDER_EXTERNAL_URL`. Set `STORAGE_DRIVER=local` to keep files on disk instead (needs a persistent volume). Files are only served through `/api/attachments/:id`, which checks login, ownership and private flags.

## Architecture notes
- **Multi-client ready.** Every ticket and project has a `client` field. Client requests are always filtered by the user ID taken from the verified JWT (`services/access.js`). Request bodies are never trusted for identity or role. Add clients from **Clients** in the developer sidebar.
- **Private notes** live in a separate `InternalNote` collection that is only reachable through developer-only routes. Private activity entries (`internal: true`) are filtered out of client responses.
- **Activity log** is append-only: update and delete hooks on the model throw an error.
- **Ticket IDs** (`TKT-0001`, …) come from an atomic counter.
- **Notifications** are stored in MongoDB and pushed over Socket.IO to `user:<id>` rooms. `services/notify.js` is the single place to add email delivery later; users already have an `emailNotifications` preference.
- **Reminders** (`jobs/reminders.js`) cover:
  - stale tickets
  - approaching deadlines
  - overdue tickets
  - unread client updates
  - clients who have not answered an information request
  - custom reminders
  - a daily summary

  Each reminder has a unique `dedupeKey`, so it fires once per occurrence. Reminders skip completed and archived tickets. Intervals are set under **Settings** by the developer.
- **Security:**
  - helmet
  - CORS allow-list
  - global and login rate limits
  - bcrypt with cost 12
  - input validation on every route
  - centralized error handler (it hides 5xx details in production)
