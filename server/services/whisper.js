const { execFile } = require('child_process');
const path = require('path');
const fs   = require('fs');
const cfg  = require('../../config');

/**
 * Check whether whisper binary and model exist.
 * Returns { available: bool, reason: string }
 */
function checkAvailable() {
  if (!fs.existsSync(cfg.WHISPER_BIN))
    return { available: false, reason: `whisper-cli.exe non trovato: ${cfg.WHISPER_BIN}` };
  if (!fs.existsSync(cfg.WHISPER_MODEL))
    return { available: false, reason: `Modello Whisper non trovato: ${cfg.WHISPER_MODEL}` };
  return { available: true };
}

/**
 * Transcribes audio/video file using local whisper.cpp v1.8.x.
 * Returns { segments: [{start,end,text}], fullText: string }
 */
function transcribe(videoPath) {
  return new Promise((resolve, reject) => {
    const check = checkAvailable();
    if (!check.available)
      return reject(new Error(`⚠️ Whisper non configurato — ${check.reason}`));

    const base    = videoPath.replace(/\.[^.]+$/, '');
    const wavPath = base + '_tmp.wav';
    const outBase = base + '_out';         // whisper adds .json automatically

    // Step 1: extract 16 kHz mono WAV via ffmpeg
    execFile(cfg.FFMPEG_BIN, [
      '-y', '-i', videoPath,
      '-ar', '16000', '-ac', '1', '-f', 'wav', wavPath,
    ], { timeout: 60_000 }, (err) => {
      if (err) {
        try { fs.unlinkSync(wavPath); } catch (_) {}
        return reject(new Error(`⚠️ ffmpeg non disponibile — ${err.message}`));
      }

      const args = [
        '-m', cfg.WHISPER_MODEL,
        '-f', wavPath,
        '-l', cfg.WHISPER_LANG,
        '--output-json',
        '-of', outBase,
        '--no-prints',          // suppress progress noise
      ];

      execFile(cfg.WHISPER_BIN, args, { timeout: 300_000 }, (werr, _stdout, stderr) => {
        try { fs.unlinkSync(wavPath); } catch (_) {}

        if (werr)
          return reject(new Error(`Whisper fallito: ${werr.message}\n${stderr}`));

        const resultFile = outBase + '.json';
        if (!fs.existsSync(resultFile))
          return reject(new Error('Whisper non ha prodotto output JSON'));

        try {
          const raw = JSON.parse(fs.readFileSync(resultFile, 'utf8'));
          fs.unlinkSync(resultFile);
          const segments = (raw.transcription || []).map((s) => ({
            start: (s.offsets?.from ?? 0) / 1000,   // ms → seconds
            end:   (s.offsets?.to   ?? 0) / 1000,
            text:  (s.text || '').trim(),
          }));
          const fullText = segments.map((s) => s.text).join(' ').trim();
          resolve({ segments, fullText });
        } catch (parseErr) {
          reject(new Error(`Whisper JSON parse error: ${parseErr.message}`));
        }
      });
    });
  });
}

module.exports = { transcribe, checkAvailable };
