const express = require('express');
const fetch = require('node-fetch');
const { query } = require('../src/db');

// Headers that must never be forwarded on replay (would break the outgoing request)
const HOP_BY_HOP = new Set([
  'host', 'connection', 'content-length', 'transfer-encoding', 'accept-encoding',
]);

module.exports = function replayRouter() {
  const router = express.Router();

  // Resend a previously captured request to a target URL, without needing
  // to trigger the original external event again.
  router.post('/:token/requests/:id/replay', async (req, res) => {
    const start = Date.now();
    try {
      const targetUrl = req.body && req.body.targetUrl;
      if (!targetUrl) return res.status(400).json({ error: 'targetUrl is required' });

      const { rows } = await query(
        `SELECT r.* FROM requests r
         JOIN inspections i ON i.id = r.inspection_id
         WHERE i.token = $1 AND r.id = $2`,
        [req.params.token, req.params.id]
      );
      if (rows.length === 0) return res.status(404).json({ error: 'Request not found' });
      const original = rows[0];

      const headers = {};
      for (const [key, value] of Object.entries(original.headers || {})) {
        if (!HOP_BY_HOP.has(key.toLowerCase())) headers[key] = value;
      }

      const hasBody = !['GET', 'HEAD'].includes(original.method);

      let replayStatus = null;
      let replayBody = '';
      let replayError = null;

      try {
        const response = await fetch(targetUrl, {
          method: original.method,
          headers,
          body: hasBody ? (original.body_raw || undefined) : undefined,
          redirect: 'manual',
          timeout: 15000,
        });
        replayStatus = response.status;
        replayBody = await response.text();
      } catch (fetchErr) {
        replayError = fetchErr.message;
      }

      const durationMs = Date.now() - start;

      const { rows: replayRows } = await query(
        `INSERT INTO replays (request_id, target_url, status_code, response_body, error, duration_ms)
         VALUES ($1,$2,$3,$4,$5,$6) RETURNING *`,
        [original.id, targetUrl, replayStatus, replayBody.slice(0, 20000), replayError, durationMs]
      );

      if (replayError) {
        return res.status(502).json({ error: replayError, replay: replayRows[0] });
      }
      res.json({ replay: replayRows[0] });
    } catch (err) {
      console.error('Failed to replay request', err);
      res.status(500).json({ error: 'Failed to replay request' });
    }
  });

  // History of replay attempts for a given captured request
  router.get('/:token/requests/:id/replays', async (req, res) => {
    try {
      const { rows } = await query(
        `SELECT rep.* FROM replays rep
         JOIN requests r ON r.id = rep.request_id
         JOIN inspections i ON i.id = r.inspection_id
         WHERE i.token = $1 AND r.id = $2
         ORDER BY rep.replayed_at DESC`,
        [req.params.token, req.params.id]
      );
      res.json(rows);
    } catch (err) {
      console.error('Failed to fetch replay history', err);
      res.status(500).json({ error: 'Failed to fetch replay history' });
    }
  });

  return router;
};
