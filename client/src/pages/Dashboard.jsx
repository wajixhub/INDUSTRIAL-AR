import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import HealthBadge from '../components/HealthBadge';

function SystemBanner({ health }) {
  if (!health) return null;
  const issues = [];
  if (!health.ffmpeg?.ok)  issues.push({ icon: '⚠️', txt: 'ffmpeg non trovato — estrazione frame disabilitata', color: 'yellow' });
  if (!health.whisper?.ok) issues.push({ icon: '⚠️', txt: 'Whisper non configurato — usa trascrizione manuale nel Training', color: 'yellow' });
  if (!health.ollama?.ok)  issues.push({ icon: '⚠️', txt: 'Ollama non attivo — step AI disabilitati, inserimento manuale', color: 'yellow' });
  if (health.ollama?.ok && !health.ollama?.models?.some(m => m.includes('llama3')))
    issues.push({ icon: '⏳', txt: `Modello ${health.ollama?.models?.length ? health.ollama.models[0] : 'llama3.1:8b'} ancora in download — riprova fra qualche minuto`, color: 'blue' });
  if (issues.length === 0) return (
    <div className="mb-4 flex items-center gap-2 bg-green-900/30 border border-green-700 rounded-xl px-4 py-2 text-green-300 text-sm font-semibold">
      ✅ Tutti i servizi AI operativi — Whisper, Ollama, ffmpeg pronti
    </div>
  );
  return (
    <div className="mb-4 space-y-1">
      {issues.map((i, idx) => (
        <div key={idx} className={`flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold border ${
          i.color === 'yellow' ? 'bg-yellow-900/20 border-yellow-700 text-yellow-300'
                               : 'bg-blue-900/20 border-blue-700 text-blue-300'
        }`}>
          <span>{i.icon}</span>
          <span>{i.txt}</span>
        </div>
      ))}
      <div className="flex items-center gap-2 bg-[#0f3460]/60 border border-[#1e40af] rounded-xl px-4 py-2 text-[#94a3b8] text-xs">
        ℹ️ Il sistema funziona normalmente — crea procedure e aggiungi step manualmente. L'AI è opzionale.
      </div>
    </div>
  );
}

export default function Dashboard() {
  const [procedures, setProcedures] = useState([]);
  const [loading, setLoading]       = useState(true);
  const [showNew, setShowNew]       = useState(false);
  const [newForm, setNewForm]       = useState({ name: '', description: '', machine: '' });
  const [health, setHealth]         = useState(null);
  const navigate = useNavigate();

  const load = () =>
    fetch('/api/procedures')
      .then((r) => r.json())
      .then((d) => { setProcedures(d); setLoading(false); });

  useEffect(() => {
    load();
    fetch('/api/health').then(r => r.json()).then(setHealth).catch(() => {});
  }, []);

  const createProcedure = async () => {
    if (!newForm.name.trim()) return;
    const res = await fetch('/api/procedures', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(newForm),
    });
    const { id } = await res.json();
    setShowNew(false);
    setNewForm({ name: '', description: '', machine: '' });
    navigate(`/procedure/${id}`);
  };

  const deleteProcedure = async (id, name) => {
    if (!confirm(`Eliminare la procedura "${name}"?`)) return;
    await fetch(`/api/procedures/${id}`, { method: 'DELETE' });
    load();
  };

  return (
    <div className="min-h-screen p-6">
      {/* AI system status banner */}
      <SystemBanner health={health} />

      {/* Header */}
      <div className="flex items-center justify-between mb-8">
        <div className="flex items-center gap-3">
          <img src="/favicon.svg" alt="" className="w-10 h-10" />
          <div>
            <h1 className="text-3xl font-black text-white">WorkGuide Industrial</h1>
            <p className="text-[#94a3b8] text-sm">Sistema guida operatori — Supervisore</p>
          </div>
        </div>
        <button
          onClick={() => setShowNew(true)}
          className="flex items-center gap-2 px-6 py-3 bg-[#0066cc] hover:bg-blue-600 text-white font-bold rounded-xl text-lg transition-colors"
        >
          + Nuova Procedura
        </button>
      </div>

      {/* Stats bar */}
      <div className="grid grid-cols-3 gap-4 mb-8">
        {[
          { label: 'Procedure totali', value: procedures.length, color: 'text-blue-400' },
          { label: 'Approvate',        value: procedures.filter(p => p.status === 'approved').length, color: 'text-green-400' },
          { label: 'Da approvare',     value: procedures.filter(p => p.status !== 'approved').length, color: 'text-yellow-400' },
        ].map((s) => (
          <div key={s.label} className="card p-4 text-center">
            <div className={`text-4xl font-black ${s.color}`}>{s.value}</div>
            <div className="text-[#94a3b8] text-sm mt-1">{s.label}</div>
          </div>
        ))}
      </div>

      {/* Procedure list */}
      {loading ? (
        <div className="text-center text-[#94a3b8] py-20 text-xl">Caricamento...</div>
      ) : procedures.length === 0 ? (
        <div className="text-center py-20">
          <p className="text-[#94a3b8] text-xl mb-4">Nessuna procedura ancora.</p>
          <button onClick={() => setShowNew(true)} className="px-6 py-3 bg-[#0066cc] hover:bg-blue-600 rounded-xl font-bold text-white">
            + Crea la prima procedura
          </button>
        </div>
      ) : (
        <div className="grid gap-4">
          {procedures.map((p) => (
            <div key={p.id} className="card p-5 flex flex-col md:flex-row md:items-center gap-4">
              {/* Info */}
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-3 flex-wrap">
                  <h2 className="text-xl font-bold text-white truncate">{p.name}</h2>
                  <HealthBadge procedure={p} />
                </div>
                <div className="flex flex-wrap gap-x-4 gap-y-1 mt-1 text-sm text-[#94a3b8]">
                  {p.machine && <span>🏭 {p.machine}</span>}
                  <span>📋 {p.step_count} step</span>
                  {p.approved_by && (
                    <span>
                      ✅ Approvata da <strong className="text-white">{p.approved_by}</strong>
                      {p.approved_at && ` il ${new Date(p.approved_at).toLocaleDateString('it-IT')}`}
                    </span>
                  )}
                  {p.description && <span className="truncate max-w-xs">{p.description}</span>}
                </div>
              </div>

              {/* Actions */}
              <div className="flex gap-2 flex-shrink-0 flex-wrap">
                <button
                  onClick={() => navigate(`/production/${p.id}`)}
                  className="flex items-center gap-1 px-4 py-2 bg-[#16a34a] hover:bg-green-700 text-white font-bold rounded-lg text-sm transition-colors"
                >
                  ▶ Avvia
                </button>
                <button
                  onClick={() => navigate(`/procedure/${p.id}`)}
                  className="flex items-center gap-1 px-4 py-2 bg-[#0066cc] hover:bg-blue-600 text-white font-bold rounded-lg text-sm transition-colors"
                >
                  ✏️ Modifica
                </button>
                <button
                  onClick={() => navigate(`/training/${p.id}`)}
                  className="flex items-center gap-1 px-4 py-2 bg-[#0f3460] hover:bg-[#1e40af] border border-[#0f3460] text-white font-bold rounded-lg text-sm transition-colors"
                >
                  🎬 Training
                </button>
                <button
                  onClick={() => deleteProcedure(p.id, p.name)}
                  className="px-3 py-2 bg-red-900/40 hover:bg-red-900/70 border border-red-800 text-red-400 rounded-lg text-sm transition-colors"
                >
                  🗑
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* New procedure modal */}
      {showNew && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4">
          <div className="card p-6 w-full max-w-md">
            <h2 className="text-xl font-bold text-white mb-4">Nuova Procedura</h2>
            <div className="space-y-3">
              <div>
                <label className="block text-sm text-[#94a3b8] mb-1">Nome procedura *</label>
                <input
                  autoFocus
                  type="text"
                  value={newForm.name}
                  onChange={(e) => setNewForm({ ...newForm, name: e.target.value })}
                  onKeyDown={(e) => e.key === 'Enter' && createProcedure()}
                  className="w-full bg-[#0f3460] border border-[#1e40af] rounded-lg px-3 py-2 text-white focus:outline-none focus:border-[#0066cc]"
                  placeholder="es. Sostituzione filtro linea A"
                />
              </div>
              <div>
                <label className="block text-sm text-[#94a3b8] mb-1">Macchina</label>
                <input
                  type="text"
                  value={newForm.machine}
                  onChange={(e) => setNewForm({ ...newForm, machine: e.target.value })}
                  className="w-full bg-[#0f3460] border border-[#1e40af] rounded-lg px-3 py-2 text-white focus:outline-none focus:border-[#0066cc]"
                  placeholder="es. Pressa idraulica B3"
                />
              </div>
              <div>
                <label className="block text-sm text-[#94a3b8] mb-1">Descrizione</label>
                <textarea
                  value={newForm.description}
                  onChange={(e) => setNewForm({ ...newForm, description: e.target.value })}
                  rows={2}
                  className="w-full bg-[#0f3460] border border-[#1e40af] rounded-lg px-3 py-2 text-white focus:outline-none focus:border-[#0066cc] resize-none"
                />
              </div>
            </div>
            <div className="flex gap-3 mt-5">
              <button onClick={() => setShowNew(false)} className="flex-1 py-2 bg-[#0f3460] rounded-lg text-[#94a3b8] hover:text-white transition-colors">
                Annulla
              </button>
              <button onClick={createProcedure} className="flex-1 py-2 bg-[#0066cc] hover:bg-blue-600 rounded-lg text-white font-bold transition-colors">
                Crea
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
