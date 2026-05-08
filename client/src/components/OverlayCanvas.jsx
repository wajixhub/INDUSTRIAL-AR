import { useEffect, useRef } from 'react';

/**
 * Renders saved overlay_data on top of the live camera feed.
 * overlay_data uses relative coords (0-1). Canvas scales to container.
 */
export default function OverlayCanvas({ overlayData, isCritical }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const W = canvas.width;
    const H = canvas.height;
    ctx.clearRect(0, 0, W, H);

    if (!overlayData) return;

    let items = [];
    try {
      items = typeof overlayData === 'string' ? JSON.parse(overlayData) : overlayData;
    } catch { return; }

    items.forEach((item) => {
      const x = item.x * W;
      const y = item.y * H;
      const w = (item.w || 0) * W;
      const h = (item.h || 0) * H;
      const color = item.color || '#dc2626';

      ctx.save();
      switch (item.type) {
        case 'box':
          ctx.strokeStyle = color;
          ctx.lineWidth = Math.max(3, W * 0.004);
          ctx.setLineDash([8, 4]);
          ctx.strokeRect(x, y, w, h);
          ctx.setLineDash([]);
          break;

        case 'arrow': {
          const x2 = item.x2 * W;
          const y2 = item.y2 * H;
          const headLen = Math.max(18, W * 0.025);
          const angle = Math.atan2(y2 - y, x2 - x);
          ctx.strokeStyle = color;
          ctx.fillStyle = color;
          ctx.lineWidth = Math.max(4, W * 0.005);
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(x2, y2);
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(x2, y2);
          ctx.lineTo(x2 - headLen * Math.cos(angle - Math.PI / 6), y2 - headLen * Math.sin(angle - Math.PI / 6));
          ctx.lineTo(x2 - headLen * Math.cos(angle + Math.PI / 6), y2 - headLen * Math.sin(angle + Math.PI / 6));
          ctx.closePath();
          ctx.fill();
          break;
        }

        case 'text': {
          const fontSize = Math.max(20, W * 0.028);
          ctx.font = `bold ${fontSize}px Inter, sans-serif`;
          const metrics = ctx.measureText(item.text || '');
          const pad = fontSize * 0.4;
          ctx.fillStyle = 'rgba(0,0,0,0.75)';
          ctx.fillRect(x - pad, y - fontSize - pad / 2, metrics.width + pad * 2, fontSize + pad);
          ctx.fillStyle = color;
          ctx.fillText(item.text || '', x, y);
          break;
        }

        case 'warning': {
          const sz = Math.max(32, W * 0.045);
          ctx.font = `${sz}px serif`;
          ctx.fillText('⚠️', x - sz / 2, y + sz / 2);
          break;
        }

        case 'circle': {
          const r = (item.r || 0.05) * Math.min(W, H);
          ctx.strokeStyle = color;
          ctx.lineWidth = Math.max(3, W * 0.004);
          ctx.beginPath();
          ctx.arc(x, y, r, 0, Math.PI * 2);
          ctx.stroke();
          break;
        }

        default:
          break;
      }
      ctx.restore();
    });
  }, [overlayData]);

  return (
    <canvas
      ref={canvasRef}
      width={1280}
      height={720}
      className={`absolute inset-0 w-full h-full pointer-events-none ${isCritical ? 'critical-vignette' : ''}`}
      style={isCritical ? {
        boxShadow: 'inset 0 0 80px 20px rgba(220,38,38,0.6)',
      } : {}}
    />
  );
}
