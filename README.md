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

## Production deployment
1. `npm run build` builds the client into `client/dist`.
2. `NODE_ENV=production npm start`. Express serves the API, Socket.IO and the built client from one port.
3. Set `CLIENT_ORIGIN` to your public URL (comma-separate several), and put the server behind HTTPS.
4. Uploaded files are stored in `server/uploads/` (`UPLOAD_DIR`) under random names. They are only served through `/api/attachments/:id`, which checks login, ownership and private flags. Use a persistent volume for this folder. To move to S3 or Cloudinary, change `server/src/middleware/upload.js` and `server/src/routes/attachments.js`.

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
