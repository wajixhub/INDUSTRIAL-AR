const express = require('express');
const router  = express.Router();
const db      = require('../database');

// GET /api/sessions?procedure_id=X
router.get('/', (req, res) => {
  const { procedure_id } = req.query;
  let rows;
  if (procedure_id) {
    rows = db.prepare(
      'SELECT * FROM sessions WHERE procedure_id = ? ORDER BY started_at DESC'
    ).all(procedure_id);
  } else {
    rows = db.prepare(
      'SELECT s.*, p.name AS procedure_name FROM sessions s JOIN procedures p ON p.id = s.procedure_id ORDER BY s.started_at DESC LIMIT 100'
    ).all();
  }
  res.json(rows);
});

// POST /api/sessions
router.post('/', (req, res) => {
  const { procedure_id, operator_name } = req.body;
  if (!procedure_id || !operator_name)
    return res.status(400).json({ error: 'procedure_id and operator_name required' });
  const result = db.prepare(
    'INSERT INTO sessions (procedure_id, operator_name) VALUES (?, ?)'
  ).run(procedure_id, operator_name);
  res.status(201).json({ id: result.lastInsertRowid });
});

// PUT /api/sessions/:id/complete
router.put('/:id/complete', (req, res) => {
  const { notes } = req.body;
  db.prepare(`
    UPDATE sessions
    SET completed    = 1,
        completed_at = CURRENT_TIMESTAMP,
        notes        = COALESCE(?, notes)
    WHERE id = ?
  `).run(notes || null, req.params.id);
  res.json({ ok: true });
});

// POST /api/sessions/:id/step-done
router.post('/:id/step-done', (req, res) => {
  const { step_id, time_spent } = req.body;
  db.prepare(
    'INSERT INTO session_steps (session_id, step_id, time_spent) VALUES (?, ?, ?)'
  ).run(req.params.id, step_id, time_spent || null);
  res.json({ ok: true });
});

module.exports = router;
