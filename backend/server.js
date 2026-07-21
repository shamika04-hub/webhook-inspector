require('dotenv').config();
const http = require('http');
const express = require('express');
const cors = require('cors');
const path = require('path');

const { WsHub } = require('./src/wsHub');
const inspectionsRouter = require('./routes/inspections');
const replayRouter = require('./routes/replay');
const captureRouter = require('./routes/capture');

const app = express();
const server = http.createServer(app);
const wsHub = new WsHub(server);

app.use(cors());

// --- API routes (dashboard talks to these) ---
// JSON body parsing is scoped to /api only so it never consumes the body
// of incoming /capture requests, which must be read raw (see routes/capture.js).
app.use('/api/inspections', express.json({ limit: '2mb' }), inspectionsRouter());
app.use('/api/inspections', express.json({ limit: '2mb' }), replayRouter());

// --- Capture routes (external services like Stripe/GitHub/IoT hit these) ---
// Mounted with NO json/body parsing above so capture.js can read the raw body itself.
app.use('/capture', captureRouter(wsHub));

app.get('/api/health', (req, res) => res.json({ status: 'ok', time: new Date().toISOString() }));

// Serve the built React dashboard in production
const frontendDist = path.join(__dirname, '..', 'frontend', 'dist');
app.use(express.static(frontendDist));
app.get('*', (req, res, next) => {
  if (req.path.startsWith('/api') || req.path.startsWith('/capture') || req.path.startsWith('/ws')) {
    return next();
  }
  res.sendFile(path.join(frontendDist, 'index.html'), (err) => {
    if (err) next();
  });
});

const PORT = process.env.PORT || 4000;
server.listen(PORT, () => {
  console.log(`Webhook Inspector backend listening on http://localhost:${PORT}`);
  console.log(`  - Dashboard API:  http://localhost:${PORT}/api`);
  console.log(`  - Capture URLs:   http://localhost:${PORT}/capture/<token>`);
  console.log(`  - WebSocket:      ws://localhost:${PORT}/ws?token=<token>`);
});
