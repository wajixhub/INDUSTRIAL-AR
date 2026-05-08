import { useEffect, useState, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  DndContext, closestCenter, KeyboardSensor, PointerSensor, useSensor, useSensors,
} from '@dnd-kit/core';
import {
  SortableContext, sortableKeyboardCoordinates, verticalListSortingStrategy, useSortable, arrayMove,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import AnnotationEditor from '../components/AnnotationEditor';

function SortableStep({ step, index, total, onUpdate, onDelete, expanded, onToggle }) {
  const { attributes, listeners, setNodeRef, transform, transition } = useSortable({ id: step.id });
  const style = { transform: CSS.Transform.toString(transform), transition };

  return (
    <div ref={setNodeRef} style={style} className="card rounded-xl overflow-hidden">
      {/* Header row */}
      <div className="flex items-center gap-3 p-3 cursor-pointer select-none" onClick={onToggle}>
        <div {...attributes} {...listeners} className="text-[#94a3b8] cursor-grab active:cursor-grabbing px-1" onClick={(e) => e.stopPropagation()}>
          ⠿
        </div>
        <span className="text-[#0066cc] font-black text-lg w-8 text-center">{index + 1}</span>
        <span className="flex-1 font-semibold text-white truncate">{step.title || 'Step senza titolo'}</span>
        {step.is_critical && <span className="text-xs bg-red-900/60 border border-red-700 text-red-300 px-2 py-0.5 rounded-full">⚠️ CRITICO</span>}
        <span className="text-[#94a3b8] text-sm">{expanded ? '▲' : '▼'}</span>
        <button
          onClick={(e) => { e.stopPropagation(); onDelete(step.id); }}
          className="text-red-400 hover:text-red-300 px-2 text-lg"
        >🗑</button>
      </div>

      {/* Expanded editor */}
      {expanded && (
        <div className="border-t border-[#0f3460] p-4 space-y-4">
          <div className="grid md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs text-[#94a3b8] mb-1">Titolo</label>
              <input
                value={step.title}
                onChange={(e) => onUpdate({ ...step, title: e.target.value })}
                className="w-full bg-[#0f3460] border border-[#1e40af] rounded-lg px-3 py-2 text-white focus:outline-none focus:border-[#0066cc]"
              />
            </div>
            <div>
              <label className="block text-xs text-[#94a3b8] mb-1">Durata stimata (secondi)</label>
              <input
                type="number"
                value={step.duration_estimate || ''}
                onChange={(e) => onUpdate({ ...step, duration_estimate: parseInt(e.target.value) || null })}
                className="w-full bg-[#0f3460] border border-[#1e40af] rounded-lg px-3 py-2 text-white focus:outline-none focus:border-[#0066cc]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs text-[#94a3b8] mb-1">Istruzione</label>
            <textarea
              value={step.instruction}
              onChange={(e) => onUpdate({ ...step, instruction: e.target.value })}
              rows={3}
              className="w-full bg-[#0f3460] border border-[#1e40af] rounded-lg px-3 py-2 text-white focus:outline-none focus:border-[#0066cc] resize-none"
            />
          </div>

          <div>
            <label className="block text-xs text-[#94a3b8] mb-1">Warning (opzionale)</label>
            <input
              value={step.warning || ''}
              onChange={(e) => onUpdate({ ...step, warning: e.target.value })}
              className="w-full bg-[#0f3460] border border-[#1e40af] rounded-lg px-3 py-2 text-yellow-200 focus:outline-none focus:border-yellow-500"
              placeholder="Es: Attenzione — superficie calda"
            />
          </div>

          <div className="flex items-center gap-3">
            <label className="flex items-center gap-2 cursor-pointer">
              <div
                onClick={() => onUpdate({ ...step, is_critical: !step.is_critical })}
                className={`w-12 h-6 rounded-full transition-colors relative ${step.is_critical ? 'bg-red-600' : 'bg-[#0f3460]'}`}
              >
                <div className={`absolute top-1 w-4 h-4 rounded-full bg-white transition-transform ${step.is_critical ? 'translate-x-7' : 'translate-x-1'}`} />
              </div>
              <span className="text-sm text-[#94a3b8]">Step Critico ⚠️</span>
            </label>
          </div>

          {/* Annotation editor */}
          <div>
            <label className="block text-xs text-[#94a3b8] mb-2">Annotazioni sull'immagine</label>
            <AnnotationEditor
              framePath={step.frame_path}
              overlayData={step.overlay_data}
              onChange={(data) => onUpdate({ ...step, overlay_data: data })}
            />
          </div>
        </div>
      )}
    </div>
  );
}

export default function ProcedureEditor() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [proc, setProc]       = useState(null);
  const [steps, setSteps]     = useState([]);
  const [expanded, setExpanded] = useState(null);
  const [saving, setSaving]   = useState(false);
  const [approveModal, setApproveModal] = useState(false);
  const [approverName, setApproverName] = useState('');

  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  useEffect(() => {
    fetch(`/api/procedures/${id}`)
      .then((r) => r.json())
      .then((d) => {
        setProc(d);
        setSteps(d.steps || []);
        if ((d.steps || []).length > 0) setExpanded(d.steps[0].id);
      });
  }, [id]);

  const saveAll = useCallback(async () => {
    setSaving(true);
    // Save procedure meta
    await fetch(`/api/procedures/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: proc.name, description: proc.description, machine: proc.machine }),
    });
    // Save each step
    for (const s of steps) {
      await fetch(`/api/steps/${s.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: s.title, instruction: s.instruction, warning: s.warning || '',
          is_critical: s.is_critical, overlay_data: s.overlay_data,
          duration_estimate: s.duration_estimate,
        }),
      });
    }
    // Reorder
    await fetch(`/api/procedures/${id}/steps/reorder`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ids: steps.map((s) => s.id) }),
    });
    setSaving(false);
  }, [proc, steps, id]);

  const addStep = async () => {
    const res = await fetch(`/api/procedures/${id}/steps`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: 'Nuovo step', instruction: 'Descrivi le azioni da eseguire.' }),
    });
    const { id: newId } = await res.json();
    const newStep = { id: newId, title: 'Nuovo step', instruction: 'Descrivi le azioni da eseguire.', is_critical: false, warning: '', overlay_data: null, frame_path: null };
    setSteps((prev) => [...prev, newStep]);
    setExpanded(newId);
  };

  const deleteStep = async (stepId) => {
    if (!confirm('Eliminare questo step?')) return;
    await fetch(`/api/steps/${stepId}`, { method: 'DELETE' });
    setSteps((prev) => prev.filter((s) => s.id !== stepId));
  };

  const handleDragEnd = (event) => {
    const { active, over } = event;
    if (active.id !== over?.id) {
      setSteps((items) => {
        const oldIdx = items.findIndex((i) => i.id === active.id);
        const newIdx = items.findIndex((i) => i.id === over.id);
        return arrayMove(items, oldIdx, newIdx);
      });
    }
  };

  const approve = async () => {
    if (!approverName.trim()) return;
    await saveAll();
    await fetch(`/api/procedures/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ approved_by: approverName, status: 'approved' }),
    });
    setApproveModal(false);
    navigate('/');
  };

  if (!proc) return <div className="min-h-screen flex items-center justify-center text-[#94a3b8] text-xl">Caricamento...</div>;

  return (
    <div className="min-h-screen p-4 md:p-6">
      {/* Header */}
      <div className="flex items-center gap-3 mb-6">
        <button onClick={() => navigate('/')} className="text-[#94a3b8] hover:text-white text-2xl">←</button>
        <div className="flex-1 min-w-0">
          <input
            value={proc.name}
            onChange={(e) => setProc({ ...proc, name: e.target.value })}
            className="text-2xl font-black text-white bg-transparent border-b border-transparent hover:border-[#0f3460] focus:border-[#0066cc] focus:outline-none w-full"
          />
          <div className="flex gap-3 mt-1">
            <input
              value={proc.machine || ''}
              onChange={(e) => setProc({ ...proc, machine: e.target.value })}
              placeholder="Macchina..."
              className="text-sm text-[#94a3b8] bg-transparent border-b border-transparent hover:border-[#0f3460] focus:outline-none focus:border-[#0066cc]"
            />
          </div>
        </div>
        <div className="flex gap-2 flex-shrink-0">
          <button
            onClick={saveAll}
            disabled={saving}
            className="px-4 py-2 bg-[#0066cc] hover:bg-blue-600 text-white font-bold rounded-lg text-sm transition-colors disabled:opacity-50"
          >
            {saving ? '...' : '💾 Salva'}
          </button>
          <button
            onClick={() => setApproveModal(true)}
            className="px-4 py-2 bg-[#16a34a] hover:bg-green-700 text-white font-bold rounded-lg text-sm transition-colors"
          >
            ✅ Approva
          </button>
        </div>
      </div>

      {/* Steps */}
      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
        <SortableContext items={steps.map((s) => s.id)} strategy={verticalListSortingStrategy}>
          <div className="space-y-2">
            {steps.map((step, idx) => (
              <SortableStep
                key={step.id}
                step={step}
                index={idx}
                total={steps.length}
                expanded={expanded === step.id}
                onToggle={() => setExpanded(expanded === step.id ? null : step.id)}
                onUpdate={(updated) => setSteps((prev) => prev.map((s) => s.id === updated.id ? updated : s))}
                onDelete={deleteStep}
              />
            ))}
          </div>
        </SortableContext>
      </DndContext>

      <button
        onClick={addStep}
        className="mt-4 w-full py-3 border-2 border-dashed border-[#0f3460] hover:border-[#0066cc] rounded-xl text-[#94a3b8] hover:text-white font-semibold transition-colors"
      >
        + Aggiungi Step
      </button>

      {/* Approve modal */}
      {approveModal && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4">
          <div className="card p-6 w-full max-w-sm">
            <h2 className="text-xl font-bold text-white mb-2">Approva Procedura</h2>
            <p className="text-[#94a3b8] text-sm mb-4">Inserisci il tuo nome per approvare e pubblicare questa procedura.</p>
            <input
              autoFocus
              type="text"
              value={approverName}
              onChange={(e) => setApproverName(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && approve()}
              placeholder="Nome supervisore"
              className="w-full bg-[#0f3460] border border-[#1e40af] rounded-lg px-3 py-2 text-white focus:outline-none focus:border-[#0066cc] mb-4"
            />
            <div className="flex gap-3">
              <button onClick={() => setApproveModal(false)} className="flex-1 py-2 bg-[#0f3460] rounded-lg text-[#94a3b8]">Annulla</button>
              <button onClick={approve} className="flex-1 py-2 bg-[#16a34a] hover:bg-green-700 rounded-lg text-white font-bold transition-colors">
                ✅ Approva e Pubblica
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
