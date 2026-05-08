export default function HealthBadge({ procedure }) {
  const { status, approved_at, updated_at } = procedure;

  const now = Date.now();
  const updatedMs = updated_at ? new Date(updated_at).getTime() : 0;
  const daysSinceUpdate = (now - updatedMs) / (1000 * 60 * 60 * 24);

  let color, label, dot;

  if (status !== 'approved') {
    color = 'text-red-400 border-red-700 bg-red-900/30';
    dot   = 'bg-red-500';
    label = 'Bozza';
  } else if (daysSinceUpdate > 90) {
    color = 'text-red-400 border-red-700 bg-red-900/30';
    dot   = 'bg-red-500';
    label = 'Scaduta';
  } else if (daysSinceUpdate > 30) {
    color = 'text-yellow-400 border-yellow-700 bg-yellow-900/30';
    dot   = 'bg-yellow-400';
    label = 'Da aggiornare';
  } else {
    color = 'text-green-400 border-green-700 bg-green-900/30';
    dot   = 'bg-green-500';
    label = 'Aggiornata';
  }

  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-full border ${color}`}>
      <span className={`w-2 h-2 rounded-full ${dot}`} />
      {label}
    </span>
  );
}
