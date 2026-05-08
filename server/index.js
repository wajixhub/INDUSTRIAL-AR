const express    = require('express');
const http       = require('http');
const path       = require('path');
const fs         = require('fs');
const cors       = require('cors');
const { Server } = require('socket.io');
const cfg        = require('../config');

// Init DB eagerly
require('./database');

const app    = express();
const server = http.createServer(app);
const io     = new Server(server, { cors: { origin: '*' } });

app.use(cors());
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true }));

// Static uploads
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// API routes
app.use('/api/health',     require('./routes/health'));
app.use('/api/procedures', require('./routes/procedures'));
app.use('/api/steps',      require('./routes/steps'));
app.use('/api/training',   require('./routes/training'));
app.use('/api/sessions',   require('./routes/sessions'));
app.use('/api/stream',     require('./routes/stream'));

// Serve React build in production
const clientDist = path.join(__dirname, '..', 'client', 'dist');
if (fs.existsSync(clientDist)) {
  app.use(express.static(clientDist));
  app.get('*', (_req, res) => res.sendFile(path.join(clientDist, 'index.html')));
}

// ── WebRTC Signaling via Socket.io ────────────────────────────────────────────
const webrtcNs = io.of('/webrtc');

webrtcNs.on('connection', (socket) => {
  console.log('[WebRTC] connected:', socket.id);

  socket.on('join', ({ room = 'production', role }) => {
    socket.join(room);
    socket.data.room = room;
    socket.data.role = role;
    socket.to(room).emit('peer-joined', { socketId: socket.id, role });
    console.log(`[WebRTC] ${role} joined room "${room}"`);
  });

  socket.on('offer', ({ sdp, to }) => {
    socket.to(to).emit('offer', { sdp, from: socket.id });
  });

  socket.on('answer', ({ sdp, to }) => {
    socket.to(to).emit('answer', { sdp, from: socket.id });
  });

  socket.on('candidate', ({ candidate, to }) => {
    socket.to(to).emit('candidate', { candidate, from: socket.id });
  });

  socket.on('disconnect', () => {
    if (socket.data.room) {
      socket.to(socket.data.room).emit('peer-left', { socketId: socket.id });
    }
    console.log('[WebRTC] disconnected:', socket.id);
  });
});

// ── General Socket.io ─────────────────────────────────────────────────────────
io.on('connection', (socket) => {
  socket.on('session:stepDone', ({ sessionId, stepId, timeSpent }) => {
    socket.broadcast.emit('session:stepDone', { sessionId, stepId, timeSpent });
  });

  socket.on('session:problem', ({ sessionId, stepId, note }) => {
    socket.broadcast.emit('session:problem', { sessionId, stepId, note });
  });

  socket.on('procedure:updated', ({ procedureId }) => {
    socket.broadcast.emit('procedure:updated', { procedureId });
  });
});

// ── Start ─────────────────────────────────────────────────────────────────────
server.listen(cfg.PORT, '0.0.0.0', () => {
  const lanIp = cfg.LAN_IP;
  const port  = cfg.PORT;
  console.log(`\n╔══════════════════════════════════════════════════╗`);
  console.log(`║   WorkGuide Industrial — Server avviato         ║`);
  console.log(`╠══════════════════════════════════════════════════╣`);
  console.log(`║  PC locale   : http://localhost:${port}              ║`);
  console.log(`║  Rete LAN    : http://${lanIp}:${port}        ║`);
  console.log(`╠══════════════════════════════════════════════════╣`);
  console.log(`║  ✅ Apri sul telefono: http://${lanIp}:${port}  ║`);
  console.log(`╚══════════════════════════════════════════════════╝\n`);
});
