const express  = require('express');
const router   = express.Router();
const multer   = require('multer');
const path     = require('path');
const fs       = require('fs');
const db       = require('../database');
const cfg      = require('../../config');
const { transcribe }     = require('../services/whisper');
const { callOllama }     = require('../services/ollama');
const { extractFrames }  = require('../services/frameExtractor');

fs.mkdirSync(cfg.UPLOADS_DIR, { recursive: true });

const storage = multer.diskStorage({
  destination: cfg.UPLOADS_DIR,
  filename: (_req, file, cb) =>
    cb(null, `training_${Date.now()}${path.extname(file.originalname)}`),
});
const upload = multer({ storage, limits: { fileSize: 2 * 1024 * 1024 * 1024 } });

// POST /api/training/upload   (form-data: video + procedure_id)
router.post('/upload', upload.single('video'), (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'No video file' });
  const procedureId = req.body.procedure_id;
  if (!procedureId) return res.status(400).json({ error: 'procedure_id required' });

  const result = db.prepare(
    'INSERT INTO trainings (procedure_id, video_path) VALUES (?, ?)'
  ).run(procedureId, req.file.path);

  res.status(201).json({ trainingId: result.lastInsertRowid, videoPath: req.file.path });
});

// POST /api/training/process/:trainingId
router.post('/process/:trainingId', async (req, res) => {
  const training = db.prepare('SELECT * FROM trainings WHERE id = ?').get(req.params.trainingId);
  if (!training) return res.status(404).json({ error: 'Training not found' });

  // SSE for progress updates
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  const send = (event, data) => res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);

  try {
    send('progress', { step: 1, message: 'Finalizzazione trascrizione audio...' });
    let transcriptResult;
    try {
      transcriptResult = await transcribe(training.video_path);
    } catch (e) {
      send('error', { message: `Whisper non disponibile: ${e.message}. Usa la trascrizione manuale.` });
      res.end();
      return;
    }

    db.prepare('UPDATE trainings SET transcript = ? WHERE id = ?')
      .run(transcriptResult.fullText, training.id);

    send('progress', { step: 2, message: 'Estrazione frame chiave dal video...' });

    send('progress', { step: 3, message: 'AI sta generando i passaggi...' });
    let aiSteps;
    try {
      aiSteps = await callOllama(transcriptResult.fullText);
    } catch (e) {
      send('error', { message: `Ollama non disponibile: ${e.message}. Inserisci i step manualmente.` });
      res.end();
      return;
    }

    const framePaths = await extractFrames(training.video_path, aiSteps);

    // Attach frame paths to steps
    const stepsWithFrames = aiSteps.map((s, i) => ({ ...s, frame_path: framePaths[i] || null }));

    db.prepare('UPDATE trainings SET ai_generated_steps = ? WHERE id = ?')
      .run(JSON.stringify(stepsWithFrames), training.id);

    send('progress', { step: 4, message: 'Pronto per revisione!' });
    send('done', {
      trainingId: training.id,
      transcript: transcriptResult.fullText,
      segments:   transcriptResult.segments,
      steps:      stepsWithFrames,
    });
  } catch (err) {
    send('error', { message: err.message });
  }

  res.end();
});

// GET /api/training/frames/:trainingId  — list extracted frames
router.get('/frames/:trainingId', (req, res) => {
  const training = db.prepare('SELECT * FROM trainings WHERE id = ?').get(req.params.trainingId);
  if (!training) return res.status(404).json({ error: 'not found' });

  const framesDir = cfg.FRAMES_DIR;
  let frames = [];
  if (fs.existsSync(framesDir)) {
    frames = fs.readdirSync(framesDir)
      .filter((f) => /\.(jpg|jpeg|png)$/i.test(f))
      .map((f) => `/uploads/frames/${f}`);
  }
  res.json({ frames });
});

// GET /api/training/by-procedure/:procedureId
router.get('/by-procedure/:procedureId', (req, res) => {
  const rows = db.prepare(
    'SELECT * FROM trainings WHERE procedure_id = ? ORDER BY created_at DESC'
  ).all(req.params.procedureId);
  res.json(rows);
});

module.exports = router;
