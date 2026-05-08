const { execFile } = require('child_process');
const path = require('path');
const fs = require('fs');
const cfg = require('../../config');

/**
 * Extracts one frame per step from videoPath at the given timestamps.
 * Returns array of relative URL paths (accessible via /uploads/frames/...).
 */
function extractFrames(videoPath, steps) {
  return new Promise((resolve, reject) => {
    fs.mkdirSync(cfg.FRAMES_DIR, { recursive: true });

    const framePromises = steps.map((step, idx) => {
      return new Promise((res, rej) => {
        const timestamp = step.timestamp_start || 0;
        const frameName = `frame_${Date.now()}_${idx}.jpg`;
        const framePath = path.join(cfg.FRAMES_DIR, frameName);

        execFile(cfg.FFMPEG_BIN, [
          '-y',
          '-ss', String(timestamp),
          '-i', videoPath,
          '-vframes', '1',
          '-q:v', '2',
          framePath,
        ], { timeout: 30_000 }, (err) => {
          if (err) {
            console.warn(`Frame extract warning at ${timestamp}s: ${err.message}`);
            return res(null);   // non-fatal — step just won't have a frame
          }
          res(`/uploads/frames/${frameName}`);
        });
      });
    });

    Promise.all(framePromises)
      .then(resolve)
      .catch(reject);
  });
}

module.exports = { extractFrames };
