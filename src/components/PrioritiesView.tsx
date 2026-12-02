import { useState } from 'react';
import { Undo2 } from 'lucide-react';
import { RTB_META, lookalikePairs } from '../shared/rtb.ts';
import type { PriorityAction, PriorityItem, RtbType } from '../shared/rtb.ts';
import type { ClientWorkshopState } from '../shared/types.ts';
import type { SynthesisProgressState } from '../hooks/useWorkshop.ts';
import { CardSentence, TypeTag } from './IdeasView.tsx';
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

const smallBtn =
  'px-2.5 py-1.5 text-xs font-medium border border-[#CBD5E1] rounded-md bg-[#F8FAFC] hover:bg-[#F1F5F9] text-[#475569] disabled:opacity-50';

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
  const [mergeFrom, setMergeFrom] = useState<string | null>(null);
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
      <div className="space-y-8">
        <header className="border-b border-[#E2E8F0] pb-6">
          <h1 className="font-display text-[22px] sm:text-3xl font-medium text-[#334155]">Our 2027 Priorities</h1>
        </header>
        <div className="p-8 bg-white border border-[#E2E8F0] rounded-lg text-center space-y-3">
          <p className="font-display text-lg text-[#334155]">Priorities appear when Ideas voting closes</p>
          <p className="text-sm text-[#64748B] max-w-lg mx-auto">
            The top-voted Rose, Thorn and Bud cards become the board’s 2027 priorities.
          </p>
          <button
            type="button"
            onClick={onGoToIdeas}
            className="px-4 py-2.5 min-h-[44px] bg-[#4F46E5] hover:bg-[#4338CA] text-white text-sm font-medium rounded-md"
          >
            Go to Ideas
          </button>
        </div>
      </div>
    );
  }

  const inPriorities = new Set(items.flatMap((i) => i.sources.map((s) => s.cardId)));
  const runnersUp = (rtb.results ?? []).filter((c) => c.votes > 0 && !inPriorities.has(c.id));
  const hints = isFacilitator ? lookalikePairs(items) : [];
  const position = new Map(items.map((item, i) => [item.id, i + 1]));

  return (
    <div className="space-y-10">
      <header className="space-y-2 border-b border-[#E2E8F0] pb-6">
        <h1 className="font-display text-[22px] sm:text-3xl font-medium text-[#334155]">Our 2027 Priorities</h1>
        <p className="text-sm sm:text-base text-[#475569] max-w-3xl">
          Chosen by the board’s Rose, Thorn &amp; Bud votes. These are the priorities we take into 2027.
        </p>
      </header>

      {isFacilitator && (
        <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 bg-[#1E293B] text-[#E2E8F0] rounded-lg text-sm">
          <span>
            <span className="font-semibold text-white">Facilitator · </span>
            {mergeFrom ? 'Now choose the priority to merge it into.' : 'Merge look-alikes, remove, promote a runner-up, or add one.'}
            {error && <span className="block text-xs text-[#FCA5A5] mt-1">{error}</span>}
          </span>
          <div className="flex gap-2">
            {mergeFrom && (
              <button type="button" className="px-3 py-2 rounded-md border border-[#475569]" onClick={() => setMergeFrom(null)}>
                Cancel merge
              </button>
            )}
            <button
              type="button"
              disabled={busy || rtb.priorityUndoCount === 0}
              onClick={() => act({ kind: 'undo' })}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md border border-[#475569] disabled:opacity-40"
            >
              <Undo2 className="w-4 h-4" /> Undo
            </button>
          </div>
        </div>
      )}

      {isFacilitator && hints.length > 0 && (
        <div className="p-3.5 border border-dashed border-[#CBD5E1] bg-[#FFFBEB] rounded-lg text-sm text-[#D97706] space-y-1">
          {hints.map((h) => (
            <p key={`${h.a.id}-${h.b.id}`}>
              Look-alikes? #{position.get(h.a.id)} and #{position.get(h.b.id)} both mention “{h.word}”. Merge them so the
              vote doesn’t split, or keep both.
            </p>
          ))}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-5 items-start">
        {GROUPS.map((group) => {
          const groupItems = items.filter((i) => group.types.includes(i.type));
          return (
            <section key={group.name} className="space-y-3">
              <h2 className={`text-lg font-semibold ${group.ink}`}>
                {group.emoji} {group.name}
              </h2>
              {groupItems.length === 0 && <p className="text-sm text-[#64748B]">No priority here.</p>}
              {groupItems.map((item) => {
                const [first, ...rest] = item.sources;
                const isSource = mergeFrom === item.id;
                return (
                  <article
                    key={item.id}
                    className={`bg-white border border-[#E2E8F0] border-t-4 ${group.border} rounded-lg p-4 space-y-2 ${
                      isSource ? 'ring-2 ring-[#4F46E5]' : ''
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="font-display text-lg leading-snug text-[#334155]">
                        <TypeTag type={item.type} />
                        {first.text}
                      </p>
                      <span className="text-xs font-mono text-[#64748B] shrink-0">#{position.get(item.id)}</span>
                    </div>
                    {rest.map((s, i) => (
                      <p key={i} className="text-sm text-[#475569] border-l-2 border-[#E2E8F0] pl-2">
                        + {s.text}
                      </p>
                    ))}
                    <p className="text-xs text-[#64748B]">{votesLabel(item)}</p>
                    {item.tie && isFacilitator && (
                      <p className="text-xs font-medium text-[#D97706]">
                        Tie beyond {RTB_META[item.type].maxQualify}: remove extras if the room agrees.
                      </p>
                    )}
                    {isFacilitator && (
                      <div className="flex flex-wrap gap-2 pt-1">
                        {mergeFrom && !isSource ? (
                          <button
                            type="button"
                            disabled={busy}
                            className={smallBtn}
                            onClick={async () => {
                              if (await act({ kind: 'merge', targetId: item.id, sourceId: mergeFrom })) setMergeFrom(null);
                            }}
                          >
                            Merge into this
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={busy || items.length < 2}
                            className={smallBtn}
                            onClick={() => setMergeFrom(isSource ? null : item.id)}
                          >
                            {isSource ? 'Merging…' : 'Merge with…'}
                          </button>
                        )}
                        <button type="button" disabled={busy} className={smallBtn} onClick={() => act({ kind: 'remove', id: item.id })}>
                          Remove
                        </button>
                      </div>
                    )}
                  </article>
                );
              })}
            </section>
          );
        })}
      </div>

      {isFacilitator && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <section className="bg-white border border-[#E2E8F0] rounded-lg p-4 space-y-3">
            <h2 className="text-sm font-semibold text-[#334155]">Runner-up cards</h2>
            {runnersUp.length === 0 && <p className="text-sm text-[#64748B]">No other cards received votes.</p>}
            <ul className="space-y-2">
              {runnersUp.map((c) => (
                <li key={c.id} className="flex items-start justify-between gap-3 text-sm">
                  <span className="text-[#475569] leading-snug">
                    <TypeTag type={c.type} />
                    <CardSentence type={c.type} part1={c.part1} part2={c.part2} />{' '}
                    <span className="font-mono text-xs text-[#64748B]">({c.votes})</span>
                  </span>
                  <button type="button" disabled={busy} className={smallBtn} onClick={() => act({ kind: 'promote', cardId: c.id })}>
                    Promote
                  </button>
                </li>
              ))}
            </ul>
          </section>
          <section className="bg-white border border-[#E2E8F0] rounded-lg p-4 space-y-3">
            <h2 className="text-sm font-semibold text-[#334155]">+ Add a priority from the room</h2>
            <form
              className="space-y-2"
              onSubmit={async (e) => {
                e.preventDefault();
                if (await act({ kind: 'add', type: addType, text: addText })) setAddText('');
              }}
            >
              <select
                value={addType}
                onChange={(e) => setAddType(e.target.value as RtbType)}
                className="w-full min-h-[40px] px-3 text-sm bg-[#F8FAFC] border border-[#CBD5E1] rounded-md"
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
                className="w-full min-h-[40px] px-3 text-sm bg-[#F8FAFC] border border-[#CBD5E1] rounded-md"
              />
              <button
                type="submit"
                disabled={busy || addText.trim().length < 3}
                className="px-3.5 py-2 min-h-[40px] bg-[#4F46E5] hover:bg-[#4338CA] disabled:opacity-50 text-white text-xs font-semibold rounded-md"
              >
                Add priority
              </button>
            </form>
          </section>
        </div>
      )}

      {isFacilitator && (
        <div className="border-t border-[#E2E8F0] pt-10">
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
