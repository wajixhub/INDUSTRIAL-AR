const express = require('express');
const router  = express.Router();
const db      = require('../database');

// PUT /api/steps/:id
router.put('/:id', (req, res) => {
  const { title, instruction, warning, is_critical, frame_path, overlay_data, duration_estimate } = req.body;
  db.prepare(`
    UPDATE steps
    SET title             = COALESCE(?, title),
        instruction       = COALESCE(?, instruction),
        warning           = ?,
        is_critical       = COALESCE(?, is_critical),
        frame_path        = COALESCE(?, frame_path),
        overlay_data      = ?,
        duration_estimate = COALESCE(?, duration_estimate)
    WHERE id = ?
  `).run(
    title, instruction,
    warning !== undefined ? warning : db.prepare('SELECT warning FROM steps WHERE id=?').get(req.params.id)?.warning,
    is_critical !== undefined ? (is_critical ? 1 : 0) : null,
    frame_path,
    overlay_data !== undefined
      ? (overlay_data === null ? null : JSON.stringify(overlay_data))
      : db.prepare('SELECT overlay_data FROM steps WHERE id=?').get(req.params.id)?.overlay_data,
    duration_estimate,
    req.params.id,
  );
  res.json({ ok: true });
});

// DELETE /api/steps/:id
router.delete('/:id', (req, res) => {
  db.prepare('DELETE FROM steps WHERE id = ?').run(req.params.id);
  res.json({ ok: true });
});

module.exports = router;
