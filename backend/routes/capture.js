const express = require('express');
const bodyParser = require('body-parser');
const { query } = require('../src/db');

// Headers that are noisy or connection-specific and not useful to display/replay
const STRIP_HEADERS = new Set(['host', 'connection', 'content-length']);

function cleanHeaders(headers) {
  const out = {};
  for (const [key, value] of Object.entries(headers || {})) {
    if (!STRIP_HEADERS.has(key.toLowerCase())) out[key] = value;
  }
  return out;
}

module.exports = function captureRouter(wsHub) {
  const router = express.Router();

  // Capture the raw body for ANY content-type so we never drop/mangle payloads
  // (webhook providers like Stripe/GitHub sign the raw body, so we must keep it verbatim).
  const rawTextParser = bodyParser.text({ type: '*/*', limit: '10mb' });

  router.all('/:token/*?', rawTextParser, async (req, res) => {
    const start = Date.now();
    try {
      const { rows: inspectionRows } = await query(
        `SELECT id FROM inspections WHERE token = $1`,
        [req.params.token]
      );

      if (inspectionRows.length === 0) {
        return res.status(404).json({ error: 'Unknown inspection token' });
      }
      const inspectionId = inspectionRows[0].id;

      const rawBody = typeof req.body === 'string' ? req.body : '';
      let bodyJson = null;
      const contentType = req.headers['content-type'] || '';
      if (rawBody && contentType.includes('json')) {
        try { bodyJson = JSON.parse(rawBody); } catch { /* not valid JSON, keep as raw text only */ }
      }

      const capturedPath = '/' + (req.params[0] || '');
      const ip = (req.headers['x-forwarded-for'] || req.socket.remoteAddress || '').toString();
      const processMs = Date.now() - start;

      const { rows } = await query(
        `INSERT INTO requests
          (inspection_id, method, path, query, headers, body_raw, body_json, content_type, content_length, ip, process_ms)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
         RETURNING *`,
        [
          inspectionId,
          req.method,
          capturedPath,
          JSON.stringify(req.query || {}),
          JSON.stringify(cleanHeaders(req.headers)),
          rawBody,
          bodyJson ? JSON.stringify(bodyJson) : null,
          contentType,
          Buffer.byteLength(rawBody || ''),
          ip,
          processMs,
        ]
      );

      await query(`UPDATE inspections SET last_used_at = now() WHERE id = $1`, [inspectionId]);

      // Push the newly captured request to any open dashboard in real time
      wsHub.broadcast(req.params.token, { type: 'request:new', payload: rows[0] });

      // Respond quickly so the calling service (Stripe, GitHub, etc.) doesn't retry/timeout
      res.status(200).json({ received: true, id: rows[0].id });
    } catch (err) {
      console.error('Failed to capture request', err);
      res.status(500).json({ error: 'Failed to capture request' });
    }
  });

  return router;
};
