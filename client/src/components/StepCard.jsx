export default function StepCard({ step, index, total, onNext, onPrev, onProblem }) {
  return (
    <div className="flex flex-col h-full p-4 gap-3">
      {/* Step counter */}
      <div className="flex items-center justify-between">
        <span className="text-5xl font-black text-white tracking-tight">
          {index + 1}
          <span className="text-2xl text-[#94a3b8] font-bold">/{total}</span>
        </span>
        {step.is_critical ? (
          <span className="flex items-center gap-1 bg-red-900/60 border border-red-600 text-red-300 px-3 py-1 rounded-full text-sm font-bold">
            ⚠️ STEP CRITICO
          </span>
        ) : null}
      </div>

      {/* Progress bar */}
      <div className="w-full bg-[#0f3460] rounded-full h-2">
        <div
          className="bg-[#0066cc] h-2 rounded-full transition-all duration-500"
          style={{ width: `${((index + 1) / total) * 100}%` }}
        />
      </div>

      {/* Title */}
      <h2 className="text-2xl font-bold text-white leading-tight">{step.title}</h2>

      {/* Instruction */}
      <p className="text-lg text-[#cbd5e1] leading-relaxed flex-1">{step.instruction}</p>

      {/* Warning */}
      {step.warning && (
        <div className="flex items-start gap-2 bg-yellow-900/40 border border-yellow-600 rounded-lg px-3 py-2">
          <span className="text-yellow-400 text-xl mt-0.5">⚠️</span>
          <p className="text-yellow-200 font-semibold text-base">{step.warning}</p>
        </div>
      )}

      {/* Nav buttons */}
      <div className="flex gap-3 mt-auto pt-2">
        <button
          onClick={onPrev}
          disabled={index === 0}
          className="flex-1 h-16 text-xl font-bold bg-[#16213e] border border-[#0f3460] rounded-xl disabled:opacity-30 hover:bg-[#0f3460] transition-colors"
        >
          ◀ INDIETRO
        </button>
        <button
          onClick={onProblem}
          className="h-16 px-5 text-xl font-bold bg-yellow-700/40 border border-yellow-600 rounded-xl hover:bg-yellow-700/60 transition-colors text-yellow-200"
        >
          ⚠️
        </button>
        <button
          onClick={onNext}
          className="flex-1 h-16 text-xl font-bold bg-[#0066cc] hover:bg-blue-600 rounded-xl transition-colors"
        >
          {index === total - 1 ? 'COMPLETA ✅' : 'AVANTI ▶'}
        </button>
      </div>
    </div>
  );
}
