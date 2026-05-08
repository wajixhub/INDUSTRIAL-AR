const express = require('express');
const router  = express.Router();
const { execFile } = require('child_process');
const http    = require('http');
const fs      = require('fs');
const cfg     = require('../../config');
const { checkAvailable: checkWhisper } = require('../services/whisper');

function checkFfmpeg() {
  return new Promise((resolve) => {
    if (!fs.existsSync(cfg.FFMPEG_BIN)) {
      return resolve({ ok: false, msg: `ffmpeg.exe non trovato: ${cfg.FFMPEG_BIN}` });
    }
    execFile(cfg.FFMPEG_BIN, ['-version'], { timeout: 5000 }, (err, stdout) => {
      if (err) return resolve({ ok: false, msg: err.message });
      const ver = (stdout || '').split('\n')[0].trim();
      resolve({ ok: true, msg: ver });
    });
  });
}

function checkOllama() {
  return new Promise((resolve) => {
    const url = new URL(cfg.OLLAMA_URL + '/api/tags');
    const req = http.request({ hostname: url.hostname, port: url.port || 11434, path: url.pathname, timeout: 3000 }, (res) => {
      let data = '';
      res.on('data', (c) => { data += c; });
      res.on('end', () => {
        try {
          const json = JSON.parse(data);
          const models = (json.models || []).map((m) => m.name);
          const hasLlama = models.some((m) => m.includes('llama3'));
          resolve({
            ok: true,
            hasModel: hasLlama,
            msg: hasLlama
              ? `✅ Ollama OK — modello ${cfg.OLLAMA_MODEL} disponibile`
              : `⚠️ Ollama attivo ma modello ${cfg.OLLAMA_MODEL} non ancora scaricato`,
            models,
          });
        } catch {
          resolve({ ok: true, hasModel: false, msg: '⚠️ Ollama risponde ma risposta non parsabile' });
        }
      });
    });
    req.on('error', () => resolve({ ok: false, msg: '⚠️ Ollama non in esecuzione — avvia con: ollama serve' }));
    req.on('timeout', () => { req.destroy(); resolve({ ok: false, msg: '⚠️ Ollama timeout' }); });
    req.end();
  });
}

// GET /api/health
router.get('/', async (_req, res) => {
  const whisper = checkWhisper();
  const [ffmpeg, ollama] = await Promise.all([checkFfmpeg(), checkOllama()]);

  const status = {
    server: { ok: true, msg: `WorkGuide Industrial v1.0 — porta ${cfg.PORT}` },
    ffmpeg: { ok: ffmpeg.ok, msg: ffmpeg.ok ? `✅ ffmpeg OK — ${ffmpeg.msg}` : `⚠️ ${ffmpeg.msg}` },
    whisper: {
      ok: whisper.available,
      msg: whisper.available
        ? `✅ Whisper OK — modello medium caricato`
        : `⚠️ ${whisper.reason}`,
    },
    ollama: { ok: ollama.ok && ollama.hasModel, msg: ollama.msg, models: ollama.models || [] },
    manualMode: !whisper.available || !ollama.ok,
  };

  res.json(status);
});

module.exports = router;
