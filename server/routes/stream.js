const express = require('express');
const router  = express.Router();

// Simple REST endpoint to check stream status (signaling handled via Socket.io)
router.get('/status', (req, res) => {
  res.json({ ok: true, note: 'WebRTC signaling via Socket.io namespace /webrtc' });
});

module.exports = router;
