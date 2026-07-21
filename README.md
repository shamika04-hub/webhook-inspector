# Webhook Inspector

A self-hosted, RequestBin/ngrok-style tool for debugging webhooks and HTTP
callbacks. Generate a unique inspection URL, hand it to Stripe, GitHub, an
IoT device, or anything else that sends HTTP requests, and watch every
request land on a live dashboard the instant it arrives — headers, body,
query params, and timing included. When something breaks downstream, replay
the exact same request to your local server without waiting for the
original event to fire again.

## Stack

- **Backend:** Node.js, Express, `ws` (WebSocket), PostgreSQL (`pg`)
- **Frontend:** React 18, Vite, native WebSocket client
- **Storage:** PostgreSQL (captured requests, inspection endpoints, replay history)

## How it works

1. **Create an endpoint** in the dashboard → get a unique URL like
   `http://your-host:4000/capture/aB3xQ9kLmP2z`.
2. **Point any service at that URL.** The server accepts *any* HTTP method
   and path underneath the token, and stores the method, path, query
   string, headers, and raw body exactly as received (raw body is
   preserved byte-for-byte, which matters for providers like Stripe that
   sign the raw payload).
3. **Watch it live.** The dashboard holds a WebSocket connection per
   inspection endpoint; new requests are pushed to every open dashboard the
   moment they're captured, no polling.
4. **Replay it.** Pick any captured request and resend it — same method,
   headers, and body — to a target URL of your choice (e.g. your local dev
   server), as many times as you need while you fix a bug.

## Project layout

```
webhook-inspector/
├── backend/
│   ├── server.js          # Express app + WebSocket server bootstrap
│   ├── src/
│   │   ├── db.js          # PostgreSQL connection pool
│   │   ├── schema.sql     # Table definitions
│   │   ├── migrate.js     # Applies schema.sql
│   │   ├── tokens.js      # Unique inspection token generator
│   │   └── wsHub.js       # Tracks WebSocket subscribers per inspection token
│   ├── routes/
│   │   ├── inspections.js # CRUD for inspection endpoints + listing captured requests
│   │   ├── capture.js     # Catches incoming requests at /capture/:token/*
│   │   └── replay.js      # Resends a captured request to a target URL
│   └── Dockerfile
├── frontend/
│   └── src/
│       ├── App.jsx
│       ├── api.js                  # REST client
│       ├── useInspectionSocket.js  # WebSocket hook with auto-reconnect
│       └── components/
│           ├── Sidebar.jsx         # Endpoint list + create form
│           ├── RequestFeed.jsx     # Live-updating request log
│           └── RequestDetail.jsx   # Headers/body/query tabs + replay UI
└── docker-compose.yml
```

## Quick start (Docker)

```bash
docker compose up --build
```

This starts PostgreSQL and the backend on port `4000`. Then build the
frontend and let the backend serve it as static files:

```bash
cd frontend
npm install
npm run build
```

The backend automatically serves `frontend/dist` at `http://localhost:4000`.

## Quick start (manual / local dev)

**1. PostgreSQL**

Have a PostgreSQL server running locally, then create the database:

```bash
createdb webhook_inspector
```

**2. Backend**

```bash
cd backend
cp .env.example .env    # adjust DB credentials if needed
npm install
npm run migrate         # creates the inspections / requests / replays tables
npm run dev              # http://localhost:4000
```

**3. Frontend (dev mode with hot reload)**

```bash
cd frontend
npm install
npm run dev              # http://localhost:5173, proxies /api and /ws to :4000
```

Open `http://localhost:5173`, create an endpoint, and start sending it
requests:

```bash
curl -X POST http://localhost:4000/capture/<your-token>/webhooks/test \
  -H "Content-Type: application/json" \
  -d '{"hello": "world"}'
```

It'll show up on the dashboard instantly.

## API reference

| Method | Path | Description |
|---|---|---|
| `POST` | `/api/inspections` | Create a new inspection endpoint |
| `GET` | `/api/inspections` | List all inspection endpoints |
| `GET` | `/api/inspections/:token` | Get one inspection endpoint |
| `DELETE` | `/api/inspections/:token` | Delete an endpoint and its captured requests |
| `GET` | `/api/inspections/:token/requests` | List captured requests (newest first) |
| `GET` | `/api/inspections/:token/requests/:id` | Full detail of one captured request |
| `DELETE` | `/api/inspections/:token/requests` | Clear the log for an endpoint |
| `POST` | `/api/inspections/:token/requests/:id/replay` | Resend a captured request to `{ "targetUrl": "..." }` |
| `GET` | `/api/inspections/:token/requests/:id/replays` | Replay history for a request |
| `ALL` | `/capture/:token/*` | Capture endpoint — point external services here |
| `WS` | `/ws?token=:token` | Live feed of newly captured requests for one endpoint |

## Notes on design decisions

- **Raw body capture:** the capture route uses `body-parser`'s text parser
  with `type: '*/*'` instead of `express.json()`, so the exact bytes sent by
  the caller are preserved. This is scoped so it never runs on `/api`
  routes (which use normal JSON parsing), and it means webhook signature
  verification (Stripe, GitHub, etc.) against the stored raw body will match.
- **Fast response:** the capture handler responds `200 OK` as soon as the
  request is persisted, since most webhook providers will retry aggressively
  on non-2xx or slow responses.
- **WebSocket rooms:** each inspection token gets its own subscriber set in
  `wsHub.js`, so broadcasts never leak between different endpoints' dashboards.
