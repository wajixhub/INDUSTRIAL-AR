import { useEffect, useRef, useState, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { io } from 'socket.io-client';
import StepCard from '../components/StepCard';
import OverlayCanvas from '../components/OverlayCanvas';

export default function ProductionMode() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [proc, setProc]           = useState(null);
  const [steps, setSteps]         = useState([]);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [phase, setPhase]         = useState('start'); // start | running | done
  const [operatorName, setOperatorName] = useState('');
  const [sessionId, setSessionId] = useState(null);
  const [stepStart, setStepStart] = useState(Date.now());
  const [totalStart, setTotalStart] = useState(null);
  const [problemModal, setProblemModal] = useState(false);
  const [problemNote, setProblemNote]   = useState('');
  const [streamActive, setStreamActive] = useState(false);

  const videoRef  = useRef(null);
  const socketRef = useRef(null);
  const peerRef   = useRef(null);

  useEffect(() => {
    fetch(`/api/procedures/${id}`)
      .then((r) => r.json())
      .then((d) => { setProc(d); setSteps(d.steps || []); });

    // WebRTC: join as viewer
    const sock = io('/webrtc');
    socketRef.current = sock;
    sock.emit('join', { room: 'production', role: 'viewer' });

    sock.on('peer-joined', async ({ socketId, role }) => {
      if (role !== 'publisher') return;
      const pc = new RTCPeerConnection({ iceServers: [] });
      peerRef.current = pc;
      pc.onicecandidate = ({ candidate }) => { if (candidate) sock.emit('candidate', { candidate, to: socketId }); };
      pc.ontrack = (ev) => {
        if (videoRef.current) {
          videoRef.current.srcObject = ev.streams[0];
          setStreamActive(true);
        }
      };
      const offer = await pc.createOffer({ offerToReceiveVideo: true, offerToReceiveAudio: false });
      await pc.setLocalDescription(offer);
      sock.emit('offer', { sdp: offer, to: socketId });
    });

    sock.on('answer', async ({ sdp }) => { if (peerRef.current) await peerRef.current.setRemoteDescription(sdp); });
    sock.on('candidate', async ({ candidate }) => { if (peerRef.current) await peerRef.current.addIceCandidate(candidate); });
    sock.on('procedure:updated', ({ procedureId }) => {
      if (String(procedureId) === String(id)) {
        fetch(`/api/procedures/${id}`).then((r) => r.json()).then((d) => setSteps(d.steps || []));
      }
    });

    return () => { sock.disconnect(); peerRef.current?.close(); };
  }, [id]);

  const startSession = async () => {
    if (!operatorName.trim()) return;
    const res = await fetch('/api/sessions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ procedure_id: id, operator_name: operatorName }),
    });
    const { id: sid } = await res.json();
    setSessionId(sid);
    setTotalStart(Date.now());
    setStepStart(Date.now());
    setPhase('running');
  };

  const completeStep = useCallback(async (idx) => {
    const timeSpent = Math.round((Date.now() - stepStart) / 1000);
    if (sessionId && steps[idx]) {
      await fetch(`/api/sessions/${sessionId}/step-done`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ step_id: steps[idx].id, time_spent: timeSpent }),
      });
      socketRef.current?.emit('session:stepDone', { sessionId, stepId: steps[idx].id, timeSpent });
    }
    setStepStart(Date.now());
  }, [sessionId, steps, stepStart]);

  const goNext = async () => {
    await completeStep(currentIdx);
    if (currentIdx === steps.length - 1) {
      // Complete session
      if (sessionId) {
        await fetch(`/api/sessions/${sessionId}/complete`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({}),
        });
      }
      setPhase('done');
    } else {
      setCurrentIdx((i) => i + 1);
    }
  };

  const goPrev = () => {
    if (currentIdx > 0) { setCurrentIdx((i) => i - 1); setStepStart(Date.now()); }
  };

  const submitProblem = async () => {
    if (sessionId && steps[currentIdx]) {
      await fetch(`/api/sessions/${sessionId}/step-done`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ step_id: steps[currentIdx].id }),
      });
      socketRef.current?.emit('session:problem', { sessionId, stepId: steps[currentIdx].id, note: problemNote });
    }
    setProblemModal(false);
    setProblemNote('');
  };

  const currentStep = steps[currentIdx];
  const isCritical  = currentStep?.is_critical;
  const totalElapsed = totalStart ? Math.round((Date.now() - totalStart) / 1000) : 0;
  const fmt = (s) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;

  if (!proc) return <div className="min-h-screen flex items-center justify-center text-[#94a3b8] text-xl">Caricamento...</div>;

  // ── START ─────────────────────────────────────────────────────────────────────
  if (phase === 'start') return (
    <div className="min-h-screen flex items-center justify-center p-4">
      <div className="card p-8 w-full max-w-md text-center">
        <div className="text-5xl mb-4">🏭</div>
        <h1 className="text-2xl font-black text-white mb-1">{proc.name}</h1>
        {proc.machine && <p className="text-[#94a3b8] text-sm mb-6">{proc.machine} — {steps.length} step</p>}
        <input
          autoFocus
          type="text"
          value={operatorName}
          onChange={(e) => setOperatorName(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && startSession()}
          placeholder="Nome operatore"
          className="w-full bg-[#0f3460] border border-[#1e40af] rounded-xl px-4 py-3 text-white text-lg focus:outline-none focus:border-[#0066cc] mb-4 text-center"
        />
        <button
          onClick={startSession}
          disabled={!operatorName.trim()}
          className="w-full py-4 bg-[#16a34a] hover:bg-green-700 text-white font-black text-xl rounded-xl transition-colors disabled:opacity-50"
        >
          ▶ AVVIA CICLO
        </button>
        <button onClick={() => navigate('/')} className="mt-3 w-full py-2 text-[#94a3b8] hover:text-white text-sm">
          ← Torna alla dashboard
        </button>
      </div>
    </div>
  );

  // ── DONE ──────────────────────────────────────────────────────────────────────
  if (phase === 'done') return (
    <div className="min-h-screen flex items-center justify-center p-4">
      <div className="card p-10 w-full max-w-md text-center">
        <div className="text-7xl mb-4">✅</div>
        <h1 className="text-3xl font-black text-white mb-2">CICLO COMPLETATO</h1>
        <p className="text-[#94a3b8] mb-6">Ottimo lavoro, {operatorName}!</p>
        <div className="grid grid-cols-2 gap-4 mb-8">
          <div className="bg-[#0f3460] rounded-xl p-4">
            <div className="text-3xl font-black text-[#0066cc]">{fmt(totalElapsed)}</div>
            <div className="text-xs text-[#94a3b8] mt-1">Tempo totale</div>
          </div>
          <div className="bg-[#0f3460] rounded-xl p-4">
            <div className="text-3xl font-black text-green-400">{steps.length}</div>
            <div className="text-xs text-[#94a3b8] mt-1">Step completati</div>
          </div>
        </div>
        <div className="flex flex-col gap-3">
          <button
            onClick={() => { setCurrentIdx(0); setPhase('start'); setSessionId(null); setOperatorName(''); }}
            className="py-4 bg-[#0066cc] hover:bg-blue-600 text-white font-bold rounded-xl text-lg transition-colors"
          >
            🔄 Nuovo Ciclo
          </button>
          <button onClick={() => navigate('/')} className="py-3 bg-[#0f3460] hover:bg-[#16213e] text-white font-bold rounded-xl transition-colors">
            ← Dashboard
          </button>
        </div>
      </div>
    </div>
  );

  // ── RUNNING ───────────────────────────────────────────────────────────────────
  return (
    <div className={`h-screen flex flex-col overflow-hidden ${isCritical ? 'critical-pulse' : ''}`}>
      {/* TOP 60% — Camera feed + overlay */}
      <div className="relative flex-[3] bg-black min-h-0">
        <video ref={videoRef} autoPlay playsInline muted className="w-full h-full object-cover" />

        {/* Overlay canvas */}
        {currentStep && (
          <OverlayCanvas
            overlayData={currentStep.overlay_data}
            isCritical={isCritical}
          />
        )}

        {/* Step frame image (if no camera stream) */}
        {!streamActive && currentStep?.frame_path && (
          <img
            src={currentStep.frame_path}
            alt="frame"
            className="absolute inset-0 w-full h-full object-cover opacity-60"
          />
        )}

        {/* Top bar */}
        <div className="absolute top-0 left-0 right-0 flex items-center justify-between px-4 py-2 bg-gradient-to-b from-black/70 to-transparent">
          <span className="text-white font-bold text-sm">{proc.name}</span>
          <div className="flex items-center gap-3">
            {streamActive && (
              <span className="flex items-center gap-1 text-xs bg-red-600/80 px-2 py-1 rounded-full text-white font-bold">
                <span className="w-2 h-2 rounded-full bg-white animate-pulse" />LIVE
              </span>
            )}
            <span className="text-white text-sm font-bold">{fmt(totalElapsed)}</span>
          </div>
        </div>

        {/* Critical vignette */}
        {isCritical && (
          <div className="absolute inset-0 pointer-events-none"
            style={{ boxShadow: 'inset 0 0 120px 40px rgba(220,38,38,0.5)' }} />
        )}
      </div>

      {/* BOTTOM 40% — Step info */}
      <div className="flex-[2] bg-[#16213e] border-t-2 border-[#0f3460] min-h-0 overflow-y-auto">
        {currentStep && (
          <StepCard
            step={currentStep}
            index={currentIdx}
            total={steps.length}
            onNext={goNext}
            onPrev={goPrev}
            onProblem={() => setProblemModal(true)}
          />
        )}
      </div>

      {/* Problem modal */}
      {problemModal && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4">
          <div className="card p-6 w-full max-w-sm">
            <h2 className="text-xl font-bold text-white mb-3">⚠️ Segnala Problema</h2>
            <textarea
              autoFocus
              value={problemNote}
              onChange={(e) => setProblemNote(e.target.value)}
              rows={3}
              placeholder="Descrivi il problema..."
              className="w-full bg-[#0f3460] border border-yellow-700 rounded-lg px-3 py-2 text-white focus:outline-none focus:border-yellow-500 resize-none mb-4"
            />
            <div className="flex gap-3">
              <button onClick={() => setProblemModal(false)} className="flex-1 py-2 bg-[#0f3460] rounded-lg text-[#94a3b8]">Annulla</button>
              <button onClick={submitProblem} className="flex-1 py-2 bg-yellow-700 hover:bg-yellow-600 rounded-lg text-white font-bold">Segnala</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
