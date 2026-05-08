const express = require('express');
const router  = express.Router();
const db      = require('../database');

// GET /api/procedures
router.get('/', (req, res) => {
  const rows = db.prepare(`
    SELECT p.*,
           COUNT(s.id) AS step_count
    FROM   procedures p
    LEFT JOIN steps s ON s.procedure_id = p.id
    GROUP BY p.id
    ORDER BY p.updated_at DESC
  `).all();
  res.json(rows);
});

// POST /api/procedures
router.post('/', (req, res) => {
  const { name, description, machine } = req.body;
  if (!name) return res.status(400).json({ error: 'name required' });
  const result = db.prepare(
    'INSERT INTO procedures (name, description, machine) VALUES (?, ?, ?)'
  ).run(name, description || null, machine || null);
  res.status(201).json({ id: result.lastInsertRowid });
});

// GET /api/procedures/:id
router.get('/:id', (req, res) => {
  const proc = db.prepare('SELECT * FROM procedures WHERE id = ?').get(req.params.id);
  if (!proc) return res.status(404).json({ error: 'not found' });
  const steps = db.prepare(
    'SELECT * FROM steps WHERE procedure_id = ? ORDER BY order_index'
  ).all(req.params.id);
  res.json({ ...proc, steps });
});

// PUT /api/procedures/:id
router.put('/:id', (req, res) => {
  const { name, description, machine, approved_by, status } = req.body;
  const now = new Date().toISOString();

  let approvedAt = undefined;
  if (approved_by && status === 'approved') approvedAt = now;

  db.prepare(`
    UPDATE procedures
    SET name        = COALESCE(?, name),
        description = COALESCE(?, description),
        machine     = COALESCE(?, machine),
        approved_by = COALESCE(?, approved_by),
        approved_at = COALESCE(?, approved_at),
        status      = COALESCE(?, status),
        updated_at  = ?
    WHERE id = ?
  `).run(name, description, machine, approved_by, approvedAt, status, now, req.params.id);

  res.json({ ok: true });
});

// DELETE /api/procedures/:id
router.delete('/:id', (req, res) => {
  db.prepare('DELETE FROM procedures WHERE id = ?').run(req.params.id);
  res.json({ ok: true });
});

// ── Steps ─────────────────────────────────────────────────────────────────────

// GET /api/procedures/:id/steps
router.get('/:id/steps', (req, res) => {
  const steps = db.prepare(
    'SELECT * FROM steps WHERE procedure_id = ? ORDER BY order_index'
  ).all(req.params.id);
  res.json(steps);
});

// POST /api/procedures/:id/steps
router.post('/:id/steps', (req, res) => {
  const { title, instruction, warning, is_critical, frame_path, overlay_data, duration_estimate } = req.body;
  const maxIdx = db.prepare(
    'SELECT COALESCE(MAX(order_index), -1) AS m FROM steps WHERE procedure_id = ?'
  ).get(req.params.id);
  const orderIndex = (maxIdx?.m ?? -1) + 1;

  const result = db.prepare(`
    INSERT INTO steps
      (procedure_id, order_index, title, instruction, warning, is_critical, frame_path, overlay_data, duration_estimate)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    req.params.id, orderIndex,
    title, instruction,
    warning || null, is_critical ? 1 : 0,
    frame_path || null,
    overlay_data ? JSON.stringify(overlay_data) : null,
    duration_estimate || null,
  );
  res.status(201).json({ id: result.lastInsertRowid });
});

// PUT /api/procedures/:id/steps/reorder
router.put('/:id/steps/reorder', (req, res) => {
  const { ids } = req.body;  // ordered array of step IDs
  if (!Array.isArray(ids)) return res.status(400).json({ error: 'ids[] required' });
  const update = db.prepare('UPDATE steps SET order_index = ? WHERE id = ?');
  const runAll = db.transaction((arr) => arr.forEach((id, idx) => update.run(idx, id)));
  runAll(ids);
  res.json({ ok: true });
});

module.exports = router;
