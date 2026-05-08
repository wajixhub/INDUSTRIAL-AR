import { useEffect, useRef, useState } from 'react';
import { io } from 'socket.io-client';

export default function CameraSource() {
  const videoRef    = useRef(null);
  const socketRef   = useRef(null);
  const peerRef     = useRef(null);
  const streamRef   = useRef(null);
  const [status, setStatus]   = useState('init'); // init | streaming | error
  const [viewers, setViewers] = useState(0);
  const [error, setError]     = useState('');

  useEffect(() => {
    // WakeLock to prevent screen sleep
    let wakeLock = null;
    const requestWakeLock = async () => {
      try {
        if ('wakeLock' in navigator) {
          wakeLock = await navigator.wakeLock.request('screen');
        }
      } catch {}
    };
    requestWakeLock();

    const startCamera = async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 720 } },
          audio: true,
        });
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
        setStatus('streaming');
        connectSignaling(stream);
      } catch (e) {
        setError(`Camera non disponibile: ${e.message}`);
        setStatus('error');
      }
    };

    startCamera();

    return () => {
      wakeLock?.release().catch(() => {});
      socketRef.current?.disconnect();
      peerRef.current?.close();
      streamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  function connectSignaling(stream) {
    const serverBase = window.location.origin;
    const sock = io('/webrtc', { path: '/socket.io' });
    socketRef.current = sock;

    sock.emit('join', { room: 'production', role: 'publisher' });

    sock.on('peer-joined', ({ socketId, role }) => {
      if (role === 'viewer') setViewers((v) => v + 1);
    });

    sock.on('peer-left', () => setViewers((v) => Math.max(0, v - 1)));

    sock.on('offer', async ({ sdp, from }) => {
      const pc = new RTCPeerConnection({ iceServers: [] });
      peerRef.current = pc;

      // Add local stream tracks
      stream.getTracks().forEach((track) => pc.addTrack(track, stream));

      pc.onicecandidate = ({ candidate }) => {
        if (candidate) sock.emit('candidate', { candidate, to: from });
      };

      await pc.setRemoteDescription(sdp);
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);
      sock.emit('answer', { sdp: answer, to: from });
    });

    sock.on('candidate', async ({ candidate }) => {
      if (peerRef.current) await peerRef.current.addIceCandidate(candidate);
    });
  }

  return (
    <div className="min-h-screen bg-black flex flex-col items-center justify-center select-none">
      {/* Camera preview */}
      <video
        ref={videoRef}
        autoPlay
        muted
        playsInline
        className="w-full max-h-[70vh] object-cover"
      />

      {/* Status overlay */}
      <div className="absolute top-4 left-4 right-4 flex items-center justify-between">
        {status === 'streaming' && (
          <span className="flex items-center gap-2 bg-red-600/90 px-4 py-2 rounded-full text-white font-black text-lg">
            <span className="w-3 h-3 rounded-full bg-white animate-pulse" />
            🔴 LIVE
          </span>
        )}
        {status === 'init' && (
          <span className="bg-yellow-700/80 px-4 py-2 rounded-full text-white font-bold">
            ⏳ Connessione camera...
          </span>
        )}
        {viewers > 0 && (
          <span className="bg-black/60 px-3 py-2 rounded-full text-white text-sm font-bold">
            👁 {viewers} monitor
          </span>
        )}
      </div>

      {/* Bottom info */}
      <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/90 to-transparent p-6">
        <div className="text-center">
          <p className="text-white font-black text-xl">WorkGuide Industrial</p>
          <p className="text-[#94a3b8] text-sm mt-1">Camera live attiva — non chiudere questa pagina</p>
          {status === 'streaming' && (
            <p className="text-green-400 text-sm mt-1 font-semibold">✅ Stream in corso</p>
          )}
        </div>
      </div>

      {/* Error */}
      {status === 'error' && (
        <div className="absolute inset-0 flex items-center justify-center bg-black/90 p-6">
          <div className="text-center max-w-sm">
            <div className="text-6xl mb-4">📷</div>
            <h2 className="text-xl font-bold text-white mb-2">Camera non disponibile</h2>
            <p className="text-red-400 text-sm mb-4">{error}</p>
            <p className="text-[#94a3b8] text-sm">
              Assicurati di accedere tramite HTTPS o che Safari abbia i permessi per la camera.
            </p>
            <button
              onClick={() => window.location.reload()}
              className="mt-4 px-6 py-3 bg-[#0066cc] rounded-xl text-white font-bold"
            >
              Riprova
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
