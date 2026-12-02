import { Monitor, FlaskConical, SlidersHorizontal, RotateCcw, LogOut, HardDrive } from 'lucide-react';

interface FacilitatorBarProps {
  projectorMode: boolean;
  onToggleProjector: () => void;
  demoMode: boolean;
  onToggleDemo: () => void;
  onOpenConfig: () => void;
  onOpenReset: () => void;
  onLockFacilitator: () => void;
  memberCount: number;
  submittedEx1Count: number;
  onOpenBackup: () => void;
  storagePersistent: boolean;
}

export function FacilitatorBar({
  projectorMode,
  onToggleProjector,
  demoMode,
  onToggleDemo,
  onOpenConfig,
  onOpenReset,
  onLockFacilitator,
  memberCount,
  submittedEx1Count,
  onOpenBackup,
  storagePersistent,
}: FacilitatorBarProps) {
  return (
    <div className="bg-[#1E293B] text-[#F8FAFC] border-b border-[#334155]">
      <div className="max-w-[75rem] mx-auto px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs sm:text-sm">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[#CBD5E1]">
          <span className="font-semibold text-white">Facilitator Controls</span>
          <span aria-hidden="true">·</span>
          <span className="font-mono tabular-nums">
            {memberCount} joined
          </span>
          <span aria-hidden="true">·</span>
          <span className="font-mono tabular-nums">
            {submittedEx1Count} Ex 1 submitted
          </span>
          {projectorMode && (
            <>
              <span aria-hidden="true">·</span>
              <span className="text-amber-300 font-medium">
                Projector-Safe Active (Private lens &amp; names hidden)
              </span>
            </>
          )}
          {demoMode && (
            <>
              <span aria-hidden="true">·</span>
              <span className="text-emerald-300 font-medium">
                Local Demo Sandbox (Live session untouched)
              </span>
            </>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onToggleProjector}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] rounded text-xs font-medium whitespace-nowrap transition-colors ${
              projectorMode
                ? 'bg-amber-400 text-[#0F172A] hover:bg-amber-300'
                : 'bg-[#334155] text-[#F8FAFC] hover:bg-[#475569]'
            }`}
          >
            <Monitor className="w-3.5 h-3.5 shrink-0" />
            {projectorMode ? 'Exit Projector-Safe' : 'Projector-Safe Mode'}
          </button>

          <button
            type="button"
            onClick={onToggleDemo}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] rounded text-xs font-medium whitespace-nowrap transition-colors ${
              demoMode
                ? 'bg-emerald-500 text-[#0F172A] hover:bg-emerald-400'
                : 'bg-[#334155] text-[#F8FAFC] hover:bg-[#475569]'
            }`}
          >
            <FlaskConical className="w-3.5 h-3.5 shrink-0" />
            {demoMode ? 'Exit Demo Mode' : 'Local Demo Mode'}
          </button>

          <button
            type="button"
            onClick={onOpenConfig}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] rounded text-xs font-medium whitespace-nowrap bg-[#334155] text-[#F8FAFC] hover:bg-[#475569] transition-colors"
          >
            <SlidersHorizontal className="w-3.5 h-3.5 shrink-0" />
            Edit Pillars
          </button>

          <button
            type="button"
            onClick={onOpenReset}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] rounded text-xs font-medium whitespace-nowrap bg-[#B91C1C] text-white hover:bg-[#DC2626] transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5 shrink-0" />
            {demoMode ? 'Reset Demo' : 'Reset Session'}
          </button>

          <button
            type="button"
            onClick={onOpenBackup}
            title={storagePersistent ? 'Backup' : 'Server is not on permanent storage: this browser keeps a backup'}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] rounded text-xs font-medium whitespace-nowrap transition-colors bg-[#334155] text-[#F8FAFC] hover:bg-[#475569]"
          >
            <HardDrive className="w-3.5 h-3.5 shrink-0" />
            Backup
            {!storagePersistent && <span className="w-2 h-2 rounded-full bg-amber-400" aria-label="not on permanent storage" />}
          </button>

          <button
            type="button"
            onClick={onLockFacilitator}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] rounded text-xs font-medium whitespace-nowrap text-[#CBD5E1] hover:text-white hover:bg-[#334155] transition-colors"
          >
            <LogOut className="w-3.5 h-3.5 shrink-0" />
            Exit Facilitator
          </button>
        </div>
      </div>
    </div>
  );
}
