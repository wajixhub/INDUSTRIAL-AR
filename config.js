const path = require('path');

module.exports = {
  // Server
  PORT:   process.env.PORT   || 3000,
  LAN_IP: process.env.LAN_IP || '192.168.0.251',

  // Paths
  UPLOADS_DIR: path.join(__dirname, 'server', 'uploads'),
  FRAMES_DIR:  path.join(__dirname, 'server', 'uploads', 'frames'),
  DB_PATH:     path.join(__dirname, 'server', 'workguide.db'),

  // Whisper  (locale in server/bin/)
  WHISPER_BIN:   process.env.WHISPER_BIN   || path.join(__dirname, 'server', 'bin', 'whisper-cli.exe'),
  WHISPER_MODEL: process.env.WHISPER_MODEL || path.join(__dirname, 'server', 'bin', 'ggml-medium.bin'),
  WHISPER_LANG:  'it',

  // Ollama
  OLLAMA_URL:   process.env.OLLAMA_URL   || 'http://localhost:11434',
  OLLAMA_MODEL: process.env.OLLAMA_MODEL || 'llama3.1:8b',

  // FFmpeg (locale in server/bin/)
  FFMPEG_BIN: process.env.FFMPEG_BIN || path.join(__dirname, 'server', 'bin', 'ffmpeg.exe'),

  // WebRTC (offline LAN — no external STUN)
  STUN_SERVERS: [],
};
