const express = require('express');
const { query } = require('../src/db');
const { generateToken } = require('../src/tokens');

module.exports = function inspectionsRouter() {
  const router = express.Router();

  // Create a new inspection endpoint
  router.post('/', async (req, res) => {
    try {
      const name = (req.body && req.body.name) || 'Untitled Endpoint';
      const token = generateToken(12);

      const { rows } = await query(
        `INSERT INTO inspections (token, name) VALUES ($1, $2) RETURNING *`,
        [token, name]
      );

      res.status(201).json(rows[0]);
    } catch (err) {
      console.error('Failed to create inspection', err);
      res.status(500).json({ error: 'Failed to create inspection' });
    }
  });

  // List all inspections (most recent first)
  router.get('/', async (req, res) => {
    try {
      const { rows } = await query(
        `SELECT i.*, COUNT(r.id)::int AS request_count
         FROM inspections i
         LEFT JOIN requests r ON r.inspection_id = i.id
         GROUP BY i.id
         ORDER BY i.created_at DESC`
      );
      res.json(rows);
    } catch (err) {
      console.error('Failed to list inspections', err);
      res.status(500).json({ error: 'Failed to list inspections' });
    }
  });

  // Get a single inspection by token
  router.get('/:token', async (req, res) => {
    try {
      const { rows } = await query(`SELECT * FROM inspections WHERE token = $1`, [req.params.token]);
      if (rows.length === 0) return res.status(404).json({ error: 'Inspection not found' });
      res.json(rows[0]);
    } catch (err) {
      console.error('Failed to fetch inspection', err);
      res.status(500).json({ error: 'Failed to fetch inspection' });
    }
  });

  // Delete an inspection (and its captured requests, via cascade)
  router.delete('/:token', async (req, res) => {
    try {
      const { rowCount } = await query(`DELETE FROM inspections WHERE token = $1`, [req.params.token]);
      if (rowCount === 0) return res.status(404).json({ error: 'Inspection not found' });
      res.status(204).end();
    } catch (err) {
      console.error('Failed to delete inspection', err);
      res.status(500).json({ error: 'Failed to delete inspection' });
    }
  });

  // List captured requests for an inspection
  router.get('/:token/requests', async (req, res) => {
    try {
      const limit = Math.min(parseInt(req.query.limit, 10) || 100, 500);
      const { rows: inspectionRows } = await query(`SELECT id FROM inspections WHERE token = $1`, [req.params.token]);
      if (inspectionRows.length === 0) return res.status(404).json({ error: 'Inspection not found' });

      const { rows } = await query(
        `SELECT id, method, path, query, headers, content_type, content_length, ip, received_at, process_ms
         FROM requests WHERE inspection_id = $1
         ORDER BY received_at DESC LIMIT $2`,
        [inspectionRows[0].id, limit]
      );
      res.json(rows);
    } catch (err) {
      console.error('Failed to list requests', err);
      res.status(500).json({ error: 'Failed to list requests' });
    }
  });

  // Get full detail (including body) for one captured request
  router.get('/:token/requests/:id', async (req, res) => {
    try {
      const { rows } = await query(
        `SELECT r.* FROM requests r
         JOIN inspections i ON i.id = r.inspection_id
         WHERE i.token = $1 AND r.id = $2`,
        [req.params.token, req.params.id]
      );
      if (rows.length === 0) return res.status(404).json({ error: 'Request not found' });
      res.json(rows[0]);
    } catch (err) {
      console.error('Failed to fetch request', err);
      res.status(500).json({ error: 'Failed to fetch request' });
    }
  });

  // Clear all captured requests for an inspection
  router.delete('/:token/requests', async (req, res) => {
    try {
      const { rows: inspectionRows } = await query(`SELECT id FROM inspections WHERE token = $1`, [req.params.token]);
      if (inspectionRows.length === 0) return res.status(404).json({ error: 'Inspection not found' });
      await query(`DELETE FROM requests WHERE inspection_id = $1`, [inspectionRows[0].id]);
      res.status(204).end();
    } catch (err) {
      console.error('Failed to clear requests', err);
      res.status(500).json({ error: 'Failed to clear requests' });
    }
  });

  return router;
};
