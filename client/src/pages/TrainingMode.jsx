import { useEffect, useRef, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { io } from 'socket.io-client';
import AnnotationEditor from '../components/AnnotationEditor';

const PHASES = { RECORD: 'record', PROCESSING: 'processing', REVIEW: 'review' };

export default function TrainingMode() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [proc, setProc]         = useState(null);
  const [phase, setPhase]       = useState(PHASES.RECORD);
  const [recording, setRecording] = useState(false);
  const [elapsed, setElapsed]   = useState(0);
  const [transcript, setTranscript] = useState('');
  const [progress, setProgress] = useState({ step: 0, message: '' });
  const [steps, setSteps]       = useState([]);
  const [trainingId, setTrainingId] = useState(null);
  const [saving, setSaving]     = useState(false);
  const [approverName, setApproverName] = useState('');

  const localVideoRef  = useRef(null);
  const mediaRecRef    = useRef(null);
  const chunksRef      = useRef([]);
  const timerRef       = useRef(null);
  const socketRef      = useRef(null);
  const peerRef        = useRef(null);

  useEffect(() => {
    fetch(`/api/procedures/${id}`).then((r) => r.json()).then(setProc);

    // Connect to WebRTC namespace to receive camera stream
    const sock = io('/webrtc');
    socketRef.current = sock;
    sock.emit('join', { room: 'production', role: 'viewer' });

    sock.on('peer-joined', async ({ socketId, role }) => {
      if (role !== 'publisher') return;
      // Create offer to pull camera feed
      const pc = createPeerConnection(sock);
      peerRef.current = pc;
      const offer = await pc.createOffer({ offerToReceiveVideo: true, offerToReceiveAudio: true });
      await pc.setLocalDescription(offer);
      sock.emit('offer', { sdp: offer, to: socketId });
    });

    sock.on('answer', async ({ sdp }) => {
      if (peerRef.current) await peerRef.current.setRemoteDescription(sdp);
    });

    sock.on('candidate', async ({ candidate }) => {
      if (peerRef.current) await peerRef.current.addIceCandidate(candidate);
    });

    return () => { sock.disconnect(); peerRef.current?.close(); };
  }, [id]);

  function createPeerConnection(sock) {
    const pc = new RTCPeerConnection({ iceServers: [] });
    pc.onicecandidate = ({ candidate }) => { if (candidate) sock.emit('candidate', { candidate, to: sock.id }); };
    pc.ontrack = (ev) => {
      if (localVideoRef.current) localVideoRef.current.srcObject = ev.streams[0];
    };
    return pc;
  }

  const startRecording = async () => {
    chunksRef.current = [];
    let stream;
    try {
      // Try to get local camera as fallback if no WebRTC feed
      if (!localVideoRef.current?.srcObject) {
        stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
        if (localVideoRef.current) localVideoRef.current.srcObject = stream;
      } else {
        stream = localVideoRef.current.srcObject;
      }
    } catch {
      stream = null;
    }

    if (stream) {
      const rec = new MediaRecorder(stream, { mimeType: 'video/webm;codecs=vp9,opus' });
      rec.ondataavailable = (e) => { if (e.data.size > 0) chunksRef.current.push(e.data); };
      rec.start(1000);
      mediaRecRef.current = rec;
    }

    setRecording(true);
    setElapsed(0);
    timerRef.current = setInterval(() => setElapsed((t) => t + 1), 1000);
  };

  const stopRecording = async () => {
    clearInterval(timerRef.current);
    setRecording(false);

    if (mediaRecRef.current && mediaRecRef.current.state !== 'inactive') {
      mediaRecRef.current.stop();
    }

    await new Promise((r) => setTimeout(r, 800));

    if (chunksRef.current.length === 0) {
      alert('Nessun video registrato. Assicurati che la camera sia connessa.');
      return;
    }

    const blob = new Blob(chunksRef.current, { type: 'video/webm' });
    const formData = new FormData();
    formData.append('video', blob, 'training.webm');
    formData.append('procedure_id', id);

    const uploadRes = await fetch('/api/training/upload', { method: 'POST', body: formData });
    const { trainingId: tid } = await uploadRes.json();
    setTrainingId(tid);

    setPhase(PHASES.PROCESSING);
    startProcessing(tid);
  };

  const startProcessing = (tid) => {
    const evtSource = new EventSource(`/api/training/process/${tid}`);
    evtSource.addEventListener('progress', (e) => {
      const d = JSON.parse(e.data);
      setProgress(d);
    });
    evtSource.addEventListener('done', (e) => {
      const d = JSON.parse(e.data);
      setSteps(d.steps || []);
      setTranscript(d.transcript || '');
      setPhase(PHASES.REVIEW);
      evtSource.close();
    });
    evtSource.addEventListener('error', (e) => {
      try {
        const d = JSON.parse(e.data);
        alert(`Errore elaborazione: ${d.message}`);
      } catch {}
      setPhase(PHASES.RECORD);
      evtSource.close();
    });
  };

  const approveAndPublish = async () => {
    if (!approverName.trim()) { alert('Inserisci il nome del supervisore'); return; }
    setSaving(true);

    // Delete old steps, insert new
    const existingSteps = await fetch(`/api/procedures/${id}/steps`).then((r) => r.json());
    for (const s of existingSteps) {
      await fetch(`/api/steps/${s.id}`, { method: 'DELETE' });
    }
    for (const s of steps) {
      await fetch(`/api/procedures/${id}/steps`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: s.title,
          instruction: s.instruction,
          warning: s.warning || '',
          is_critical: s.is_critical || false,
          frame_path: s.frame_path || null,
          overlay_data: s.overlay_data || null,
          duration_estimate: s.duration_estimate || null,
        }),
      });
    }

    await fetch(`/api/procedures/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ approved_by: approverName, status: 'approved' }),
    });

    setSaving(false);
    navigate('/');
  };

  const fmt = (s) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;

  if (!proc) return <div className="min-h-screen flex items-center justify-center text-[#94a3b8]">Caricamento...</div>;

  // ── PHASE: RECORD ─────────────────────────────────────────────────────────────
  if (phase === PHASES.RECORD) return (
    <div className="min-h-screen p-4">
      <div className="flex items-center gap-3 mb-4">
        <button onClick={() => navigate('/')} className="text-[#94a3b8] hover:text-white text-2xl">←</button>
        <div>
          <h1 className="text-2xl font-black text-white">🎬 Training Mode</h1>
          <p className="text-[#94a3b8] text-sm">{proc.name}</p>
        </div>
      </div>

      <div className="grid md:grid-cols-2 gap-4">
        {/* Camera feed */}
        <div className="card rounded-xl overflow-hidden aspect-video bg-black relative">
          <video ref={localVideoRef} autoPlay muted playsInline className="w-full h-full object-cover" />
          {recording && (
            <div className="absolute top-3 left-3 flex items-center gap-2 bg-red-600/90 px-3 py-1 rounded-full">
              <span className="w-2 h-2 rounded-full bg-white animate-pulse" />
              <span className="text-white font-bold text-sm">REC {fmt(elapsed)}</span>
            </div>
          )}
          {!localVideoRef.current?.srcObject && (
            <div className="absolute inset-0 flex flex-col items-center justify-center text-[#94a3b8] gap-2">
              <span className="text-4xl">📷</span>
              <p className="text-sm">In attesa camera iPhone...</p>
              <p className="text-xs">Apri <strong>http://&lt;IP-SERVER&gt;:3000/camera</strong> sul dispositivo</p>
            </div>
          )}
        </div>

        {/* Controls */}
        <div className="card rounded-xl p-5 flex flex-col gap-4">
          <div>
            <h2 className="font-bold text-white mb-1">Istruzioni</h2>
            <p className="text-[#94a3b8] text-sm">
              Parla chiaramente davanti alla camera mentre esegui la procedura step by step.
              L'AI analizzerà la tua spiegazione e genererà i passaggi automaticamente.
            </p>
          </div>

          {!recording ? (
            <button
              onClick={startRecording}
              className="mt-auto w-full py-5 bg-red-600 hover:bg-red-700 rounded-xl text-white font-black text-2xl transition-colors"
            >
              ⏺ INIZIA REGISTRAZIONE
            </button>
          ) : (
            <div className="space-y-4 mt-auto">
              <div className="text-center">
                <div className="text-6xl font-black text-red-400">{fmt(elapsed)}</div>
                <p className="text-[#94a3b8] text-sm mt-1">Stai registrando...</p>
              </div>
              <button
                onClick={stopRecording}
                className="w-full py-5 bg-[#0f3460] hover:bg-[#1e40af] border-2 border-[#0066cc] rounded-xl text-white font-black text-2xl transition-colors"
              >
                ⏹ FINE REGISTRAZIONE
              </button>
            </div>
          )}

          {transcript && (
            <div>
              <h3 className="text-xs text-[#94a3b8] mb-1">Trascrizione live</h3>
              <div className="bg-[#0f3460] rounded-lg p-3 text-sm text-white max-h-40 overflow-y-auto">
                {transcript}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );

  // ── PHASE: PROCESSING ─────────────────────────────────────────────────────────
  if (phase === PHASES.PROCESSING) return (
    <div className="min-h-screen flex items-center justify-center">
      <div className="card p-10 max-w-md w-full text-center">
        <div className="text-6xl mb-6">⚙️</div>
        <h1 className="text-2xl font-black text-white mb-2">Elaborazione in corso</h1>
        <p className="text-[#94a3b8] text-sm mb-8">Non chiudere questa finestra.</p>

        <div className="space-y-3">
          {[
            'Finalizzazione trascrizione audio...',
            'Estrazione frame chiave dal video...',
            'AI sta generando i passaggi...',
            'Pronto per revisione!',
          ].map((msg, i) => (
            <div key={i} className={`flex items-center gap-3 text-left rounded-lg px-4 py-2 transition-colors ${
              i + 1 < progress.step ? 'bg-green-900/30 text-green-300' :
              i + 1 === progress.step ? 'bg-[#0066cc]/20 text-white' :
              'text-[#94a3b8]'
            }`}>
              <span className="text-lg">
                {i + 1 < progress.step ? '✅' : i + 1 === progress.step ? '⏳' : '○'}
              </span>
              <span className="text-sm">{msg}</span>
            </div>
          ))}
        </div>

        {progress.step === 4 && (
          <div className="mt-6 text-green-400 font-bold text-lg animate-pulse">
            ✅ Elaborazione completata!
          </div>
        )}
      </div>
    </div>
  );

  // ── PHASE: REVIEW ─────────────────────────────────────────────────────────────
  return (
    <div className="min-h-screen p-4">
      <div className="flex items-center gap-3 mb-4">
        <button onClick={() => setPhase(PHASES.RECORD)} className="text-[#94a3b8] hover:text-white text-2xl">←</button>
        <div className="flex-1">
          <h1 className="text-2xl font-black text-white">Revisione Step Generati</h1>
          <p className="text-[#94a3b8] text-sm">{steps.length} step generati dall'AI — verifica e modifica</p>
        </div>
        <div className="flex gap-2">
          <input
            value={approverName}
            onChange={(e) => setApproverName(e.target.value)}
            placeholder="Nome supervisore"
            className="bg-[#0f3460] border border-[#1e40af] rounded-lg px-3 py-2 text-white text-sm focus:outline-none focus:border-[#0066cc] w-44"
          />
          <button
            onClick={approveAndPublish}
            disabled={saving}
            className="px-4 py-2 bg-[#16a34a] hover:bg-green-700 text-white font-bold rounded-lg text-sm transition-colors disabled:opacity-50"
          >
            {saving ? '...' : '✅ Approva e Pubblica'}
          </button>
        </div>
      </div>

      {transcript && (
        <details className="card rounded-xl mb-4">
          <summary className="p-3 cursor-pointer text-sm text-[#94a3b8] hover:text-white">
            📝 Mostra trascrizione completa
          </summary>
          <div className="px-4 pb-4 text-sm text-white leading-relaxed">{transcript}</div>
        </details>
      )}

      <div className="space-y-4">
        {steps.map((step, idx) => (
          <div key={idx} className="card rounded-xl p-4 space-y-3">
            <div className="flex items-center gap-2">
              <span className="text-[#0066cc] font-black text-xl w-8">{idx + 1}</span>
              <input
                value={step.title}
                onChange={(e) => setSteps((prev) => prev.map((s, i) => i === idx ? { ...s, title: e.target.value } : s))}
                className="flex-1 bg-[#0f3460] border border-[#1e40af] rounded-lg px-3 py-2 text-white font-bold focus:outline-none focus:border-[#0066cc]"
              />
              <button
                onClick={() => setSteps((prev) => prev.filter((_, i) => i !== idx))}
                className="text-red-400 hover:text-red-300 px-2 text-lg"
              >🗑</button>
            </div>

            <textarea
              value={step.instruction}
              onChange={(e) => setSteps((prev) => prev.map((s, i) => i === idx ? { ...s, instruction: e.target.value } : s))}
              rows={2}
              className="w-full bg-[#0f3460] border border-[#1e40af] rounded-lg px-3 py-2 text-white text-sm focus:outline-none focus:border-[#0066cc] resize-none"
            />

            <input
              value={step.warning || ''}
              onChange={(e) => setSteps((prev) => prev.map((s, i) => i === idx ? { ...s, warning: e.target.value } : s))}
              placeholder="Warning (opzionale)"
              className="w-full bg-[#0f3460] border border-yellow-800 rounded-lg px-3 py-2 text-yellow-200 text-sm focus:outline-none focus:border-yellow-500"
            />

            <div className="flex items-center gap-3">
              <label className="flex items-center gap-2 cursor-pointer text-sm text-[#94a3b8]">
                <div
                  onClick={() => setSteps((prev) => prev.map((s, i) => i === idx ? { ...s, is_critical: !s.is_critical } : s))}
                  className={`w-10 h-5 rounded-full relative transition-colors ${step.is_critical ? 'bg-red-600' : 'bg-[#0f3460]'}`}
                >
                  <div className={`absolute top-0.5 w-4 h-4 rounded-full bg-white transition-transform ${step.is_critical ? 'translate-x-5' : 'translate-x-0.5'}`} />
                </div>
                Step Critico ⚠️
              </label>
            </div>

            {step.frame_path && (
              <AnnotationEditor
                framePath={step.frame_path}
                overlayData={step.overlay_data}
                onChange={(data) => setSteps((prev) => prev.map((s, i) => i === idx ? { ...s, overlay_data: data } : s))}
              />
            )}
          </div>
        ))}
      </div>

      <button
        onClick={() => setSteps((prev) => [...prev, { title: 'Nuovo step', instruction: '', warning: '', is_critical: false }])}
        className="mt-4 w-full py-3 border-2 border-dashed border-[#0f3460] hover:border-[#0066cc] rounded-xl text-[#94a3b8] hover:text-white font-semibold transition-colors"
      >
        + Aggiungi Step Manuale
      </button>

      <div className="mt-6 flex justify-end gap-3">
        <input
          value={approverName}
          onChange={(e) => setApproverName(e.target.value)}
          placeholder="Nome supervisore"
          className="bg-[#0f3460] border border-[#1e40af] rounded-lg px-3 py-2 text-white text-sm focus:outline-none focus:border-[#0066cc] w-52"
        />
        <button
          onClick={approveAndPublish}
          disabled={saving || !approverName.trim()}
          className="px-6 py-2 bg-[#16a34a] hover:bg-green-700 text-white font-bold rounded-lg transition-colors disabled:opacity-50"
        >
          {saving ? 'Salvataggio...' : '✅ APPROVA E PUBBLICA'}
        </button>
      </div>
    </div>
  );
}
