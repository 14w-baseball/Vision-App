import { useState } from 'react';
import type { PriorityAction, PriorityItem, RtbType } from '../shared/rtb.ts';
import type { ClientWorkshopState } from '../shared/types.ts';
import type { SynthesisProgressState } from '../hooks/useWorkshop.ts';
import { TypeTag } from './IdeasView.tsx';
import { RoadmapView } from './RoadmapView.tsx';

interface PrioritiesViewProps {
  state: ClientWorkshopState;
  isFacilitator: boolean;
  synthProgress: SynthesisProgressState;
  onPriorityAction: (action: PriorityAction) => Promise<{ ok: boolean; error?: string }>;
  onRunSynthesis3: () => Promise<{ ok: boolean; error?: string }>;
  onClearSynthError: () => void;
  onGoToIdeas: () => void;
}

const GROUPS: Array<{ name: string; emoji: string; types: RtbType[]; border: string; ink: string }> = [
  { name: 'Keep', emoji: '🌹', types: ['rose'], border: 'border-t-[#E11D48]', ink: 'text-[#E11D48]' },
  { name: 'Stop / Fix', emoji: '🌵', types: ['thorn_fix', 'thorn_stop'], border: 'border-t-[#D97706]', ink: 'text-[#D97706]' },
  { name: 'Build', emoji: '🌱', types: ['bud'], border: 'border-t-[#10B981]', ink: 'text-[#059669]' },
];

const ADD_OPTIONS: Array<{ type: RtbType; label: string }> = [
  { type: 'rose', label: 'Keep (Rose)' },
  { type: 'thorn_fix', label: 'Fix (Thorn)' },
  { type: 'thorn_stop', label: 'Stop (Thorn)' },
  { type: 'bud', label: 'Build (Bud)' },
];


function votesLabel(item: PriorityItem): string {
  if (item.custom) return 'Added in the room';
  const counts = item.sources.filter((s) => s.cardId).map((s) => s.votes);
  const word = counts.length === 1 && counts[0] === 1 ? 'vote' : 'votes';
  return `${counts.join(' + ')} ${word} in Ideas`;
}

export function PrioritiesView({
  state,
  isFacilitator,
  synthProgress,
  onPriorityAction,
  onRunSynthesis3,
  onClearSynthError,
  onGoToIdeas,
}: PrioritiesViewProps) {
  const rtb = state.rtb;
  const items = rtb.priorities;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [addType, setAddType] = useState<RtbType>('thorn_fix');
  const [addText, setAddText] = useState('');

  const act = async (action: PriorityAction) => {
    setBusy(true);
    setError(null);
    const res = await onPriorityAction(action);
    setBusy(false);
    if (!res.ok) setError(res.error ?? 'Could not update the priorities.');
    return res.ok;
  };

  if (!items) {
    return (
      <div className="space-y-5">
        <header className="bg-white border border-[#E2E8F0] rounded-xl shadow-sm p-4 sm:p-5">
          <h1 className="font-display text-[22px] sm:text-3xl font-medium text-[#334155]">Our 2027 Priorities</h1>
        </header>
        <div className="p-5 bg-white border border-[#E2E8F0] rounded-lg text-center space-y-3">
          <p className="font-display text-lg text-[#334155]">Priorities appear when Ideas voting closes</p>
          <p className="text-sm text-[#64748B] max-w-lg mx-auto">
            The top-voted Rose, Thorn and Bud cards become the board’s 2027 priorities.
          </p>
          <button
            type="button"
            onClick={onGoToIdeas}
            className="px-4 py-2.5 min-h-[44px] bg-[#14532D] hover:bg-[#166534] text-white text-sm font-medium rounded-md"
          >
            Go to Ideas
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <header className="bg-white border border-[#E2E8F0] rounded-xl shadow-sm p-4 sm:p-5 space-y-2">
        <h1 className="font-display text-[22px] sm:text-3xl font-medium text-[#334155]">Our 2027 Priorities</h1>
        <p className="text-sm sm:text-base text-[#475569] max-w-3xl">
          The top 3 in each category from the board’s Rose, Thorn &amp; Bud votes.
        </p>
      </header>

      {/* Top 3 per category; in Stop / Fix the Fix priorities come first, then Stop. */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5 items-start">
        {GROUPS.map((group) => {
          const groupItems = group.types.flatMap((t) => items.filter((i) => i.type === t));
          return (
            <section key={group.name} className="space-y-3">
              <h2 className={`text-lg font-semibold ${group.ink}`}>
                {group.emoji} {group.name}
              </h2>
              {groupItems.length === 0 && <p className="text-sm text-[#64748B]">No priority here.</p>}
              {groupItems.map((item) => (
                <article
                  key={item.id}
                  className={`bg-white border border-[#E2E8F0] border-t-4 ${group.border} rounded-lg p-4 space-y-2`}
                >
                  <p className="font-display text-lg leading-snug text-[#334155]">
                    <TypeTag type={item.type} />
                    {item.sources[0].text}
                  </p>
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs text-[#64748B]">{votesLabel(item)}</p>
                    {/* Only priorities added in the room can be taken back out (e.g. a typo). */}
                    {isFacilitator && item.custom && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => act({ kind: 'remove', id: item.id })}
                        className="text-xs font-medium text-[#64748B] hover:text-[#DC2626] disabled:opacity-50"
                      >
                        Remove
                      </button>
                    )}
                  </div>
                </article>
              ))}
            </section>
          );
        })}
      </div>

      {isFacilitator && (
        <section className="bg-white border border-[#E2E8F0] rounded-lg p-4 space-y-3 max-w-2xl">
          <h2 className="text-sm font-semibold text-[#334155]">+ Add a priority from the room</h2>
          <form
            className="flex flex-col sm:flex-row gap-2"
            onSubmit={async (e) => {
              e.preventDefault();
              if (await act({ kind: 'add', type: addType, text: addText })) setAddText('');
            }}
          >
            <select
              value={addType}
              onChange={(e) => setAddType(e.target.value as RtbType)}
              className="min-h-[40px] px-3 text-sm bg-[#F8FAFC] border border-[#CBD5E1] rounded-md"
            >
              {ADD_OPTIONS.map((o) => (
                <option key={o.type} value={o.type}>
                  {o.label}
                </option>
              ))}
            </select>
            <input
              type="text"
              maxLength={160}
              value={addText}
              onChange={(e) => setAddText(e.target.value)}
              placeholder="Write the priority as the room said it"
              className="flex-1 min-w-0 min-h-[40px] px-3 text-sm bg-[#F8FAFC] border border-[#CBD5E1] rounded-md"
            />
            <button
              type="submit"
              disabled={busy || addText.trim().length < 3}
              className="px-3.5 py-2 min-h-[40px] bg-[#14532D] hover:bg-[#166534] disabled:opacity-50 text-white text-sm font-semibold rounded-md whitespace-nowrap"
            >
              Add priority
            </button>
          </form>
          {error && <p className="text-xs text-[#DC2626]">{error}</p>}
        </section>
      )}

      {isFacilitator && (
        <div className="border-t border-[#E2E8F0] pt-6">
          <RoadmapView
            state={state}
            isFacilitator={isFacilitator}
            synthProgress={synthProgress}
            onRunSynthesis3={onRunSynthesis3}
            onClearSynthError={onClearSynthError}
          />
        </div>
      )}
    </div>
  );
}
