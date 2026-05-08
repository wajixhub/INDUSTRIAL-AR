import { useRef, useState, useEffect, useCallback } from 'react';

const COLORS = ['#dc2626', '#16a34a', '#f59e0b', '#ffffff'];
const TOOLS  = ['box', 'arrow', 'text', 'warning', 'circle'];
const TOOL_LABELS = { box: '▭ Box', arrow: '→ Freccia', text: 'T Testo', warning: '⚠ Warning', circle: '◎ Cerchio' };

export default function AnnotationEditor({ framePath, overlayData, onChange }) {
  const canvasRef  = useRef(null);
  const imgRef     = useRef(null);
  const [items, setItems]       = useState([]);
  const [tool, setTool]         = useState('box');
  const [color, setColor]       = useState('#dc2626');
  const [drawing, setDrawing]   = useState(false);
  const [startPt, setStartPt]   = useState(null);
  const [imgLoaded, setImgLoaded] = useState(false);

  // Load existing overlay_data
  useEffect(() => {
    try {
      const parsed = typeof overlayData === 'string' ? JSON.parse(overlayData) : overlayData;
      setItems(Array.isArray(parsed) ? parsed : []);
    } catch {
      setItems([]);
    }
  }, []);

  const getRelativePos = (e) => {
    const rect = canvasRef.current.getBoundingClientRect();
    return {
      x: (e.clientX - rect.left) / rect.width,
      y: (e.clientY - rect.top)  / rect.height,
    };
  };

  const redraw = useCallback((currentItems) => {
    const canvas = canvasRef.current;
    if (!canvas || !imgLoaded) return;
    const ctx = canvas.getContext('2d');
    const W = canvas.width;
    const H = canvas.height;
    ctx.clearRect(0, 0, W, H);

    currentItems.forEach((item) => {
      const x = item.x * W;
      const y = item.y * H;
      const c = item.color || '#dc2626';
      ctx.save();

      switch (item.type) {
        case 'box': {
          ctx.strokeStyle = c; ctx.lineWidth = 3; ctx.setLineDash([6, 3]);
          ctx.strokeRect(x, y, item.w * W, item.h * H);
          ctx.setLineDash([]);
          break;
        }
        case 'arrow': {
          const x2 = item.x2 * W; const y2 = item.y2 * H;
          const ang = Math.atan2(y2 - y, x2 - x); const hl = 16;
          ctx.strokeStyle = c; ctx.fillStyle = c; ctx.lineWidth = 3;
          ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x2, y2); ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(x2, y2);
          ctx.lineTo(x2 - hl * Math.cos(ang - Math.PI / 6), y2 - hl * Math.sin(ang - Math.PI / 6));
          ctx.lineTo(x2 - hl * Math.cos(ang + Math.PI / 6), y2 - hl * Math.sin(ang + Math.PI / 6));
          ctx.closePath(); ctx.fill();
          break;
        }
        case 'text': {
          ctx.font = 'bold 18px Inter,sans-serif';
          const m = ctx.measureText(item.text || '');
          ctx.fillStyle = 'rgba(0,0,0,0.7)';
          ctx.fillRect(x - 4, y - 20, m.width + 8, 24);
          ctx.fillStyle = c; ctx.fillText(item.text || '', x, y);
          break;
        }
        case 'warning':
          ctx.font = '28px serif'; ctx.fillText('⚠️', x - 14, y + 14);
          break;
        case 'circle': {
          const r = (item.r || 0.05) * Math.min(W, H);
          ctx.strokeStyle = c; ctx.lineWidth = 3;
          ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.stroke();
          break;
        }
      }
      ctx.restore();
    });
  }, [imgLoaded]);

  useEffect(() => { redraw(items); }, [items, redraw]);

  const handleMouseDown = (e) => {
    if (tool === 'warning') {
      const p = getRelativePos(e);
      const next = [...items, { type: 'warning', x: p.x, y: p.y, color }];
      setItems(next); onChange(next); return;
    }
    if (tool === 'text') {
      const p = getRelativePos(e);
      const text = prompt('Testo da aggiungere:');
      if (!text) return;
      const next = [...items, { type: 'text', x: p.x, y: p.y, text, color }];
      setItems(next); onChange(next); return;
    }
    setDrawing(true);
    setStartPt(getRelativePos(e));
  };

  const handleMouseUp = (e) => {
    if (!drawing || !startPt) return;
    setDrawing(false);
    const end = getRelativePos(e);
    let item;
    if (tool === 'box') {
      item = { type: 'box', x: startPt.x, y: startPt.y, w: end.x - startPt.x, h: end.y - startPt.y, color };
    } else if (tool === 'arrow') {
      item = { type: 'arrow', x: startPt.x, y: startPt.y, x2: end.x, y2: end.y, color };
    } else if (tool === 'circle') {
      const dx = end.x - startPt.x; const dy = end.y - startPt.y;
      const r = Math.sqrt(dx * dx + dy * dy);
      item = { type: 'circle', x: startPt.x, y: startPt.y, r, color };
    }
    if (item) {
      const next = [...items, item];
      setItems(next); onChange(next);
    }
    setStartPt(null);
  };

  const clear = () => { setItems([]); onChange([]); };

  return (
    <div className="space-y-2">
      {/* Toolbar */}
      <div className="flex flex-wrap gap-2 items-center">
        {TOOLS.map((t) => (
          <button
            key={t}
            onClick={() => setTool(t)}
            className={`px-2 py-1 text-xs rounded font-semibold border transition-colors ${
              tool === t
                ? 'bg-[#0066cc] border-blue-400 text-white'
                : 'bg-[#0f3460] border-[#1e40af] text-[#94a3b8] hover:text-white'
            }`}
          >
            {TOOL_LABELS[t]}
          </button>
        ))}
        <div className="flex gap-1 ml-2">
          {COLORS.map((c) => (
            <button
              key={c}
              onClick={() => setColor(c)}
              className="w-6 h-6 rounded-full border-2 transition-transform hover:scale-110"
              style={{ background: c, borderColor: color === c ? 'white' : 'transparent' }}
            />
          ))}
        </div>
        <button onClick={clear} className="ml-auto text-xs px-2 py-1 bg-red-900/50 border border-red-700 text-red-300 rounded hover:bg-red-900">
          🗑 Cancella tutto
        </button>
      </div>

      {/* Canvas over image */}
      <div className="relative select-none" style={{ cursor: drawing ? 'crosshair' : 'default' }}>
        {framePath ? (
          <img
            ref={imgRef}
            src={framePath}
            alt="frame"
            className="w-full rounded-lg"
            onLoad={() => setImgLoaded(true)}
            draggable={false}
          />
        ) : (
          <div className="w-full h-40 bg-[#0f3460] rounded-lg flex items-center justify-center text-[#94a3b8]">
            Nessuna immagine
          </div>
        )}
        <canvas
          ref={canvasRef}
          width={800}
          height={450}
          className="absolute inset-0 w-full h-full rounded-lg"
          style={{ cursor: 'crosshair' }}
          onMouseDown={handleMouseDown}
          onMouseUp={handleMouseUp}
        />
      </div>
    </div>
  );
}
