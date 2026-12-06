import type { ClientWorkshopState } from '../shared/types.ts';
import { wardUpRows } from '../shared/constants.ts';

interface PulseShowcaseProps {
  state: ClientWorkshopState;
  projectorMode: boolean;
  onGoToExercise2: () => void;
  /** Member view: the same wall, read-only, without the facilitator's Continue button. */
  memberView?: boolean;
}

// One word as the board typed it. A repeat shows a small count in the pill's lower-right corner.
function WordPill({ word, count }: { word: string; count: number }) {
  const repeated = count > 1;
  return (
    <span
      className={`relative inline-flex items-center pl-2 py-0.5 rounded-full border text-xs font-normal leading-tight ${
        repeated
          ? 'pr-3.5 bg-[#14532D]/10 border-[#14532D]/30 text-[#14532D]'
          : 'pr-2 bg-[#F8FAFC] border-[#E2E8F0] text-[#334155]'
      }`}
    >
      {word}
      {repeated && (
        <span
          aria-label={`said ${count} times`}
          className="absolute -bottom-1.5 -right-2 min-w-[15px] h-[15px] px-1 rounded-full bg-[#14532D] text-white text-[9px] font-mono leading-[15px] text-center"
        >
          {count}
        </span>
      )}
    </span>
  );
}

export function PulseShowcase({
  state,
  projectorMode,
  onGoToExercise2,
  memberView = false,
}: PulseShowcaseProps) {
  const pillars = wardUpRows(state.config.pillars);
  const moments = state.ex1Moments ?? [];
  const totalWords = (state.ex1Pulse ?? []).reduce((n, m) => n + m.total_words, 0);

  const waitingOn =
    !projectorMode && state.facilitatorData
      ? state.facilitatorData.members.filter(
          (m) => !state.facilitatorData!.submittedMemberIds.includes(m.id)
        )
      : [];

  return (
    <section aria-label="Live Board Pulse" className="space-y-3">
      {/* Heading & controls */}
      <div className="flex flex-wrap items-end justify-between gap-3 border-b border-[#E2E8F0] pb-3">
        <div>
          <h2 className="font-display text-xl sm:text-2xl font-medium text-[#334155]">Live Board Pulse</h2>
          <p className="mt-0.5 text-sm font-mono tabular-nums text-[#64748B]">
            {state.submittedEx1Count} of {Math.max(state.memberCount, state.submittedEx1Count)} submitted ·{' '}
            {totalWords} words · names hidden
          </p>
        </div>
      </div>

      {waitingOn.length > 0 && (
        <p className="text-xs text-[#64748B]">Waiting on: {waitingOn.map((m) => m.name).join(', ')}</p>
      )}

      {/* Every pillar on one screen, every word exactly as typed */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 items-start">
        {pillars.map((p) => {
          const m = state.ex1Pulse?.find((x) => x.pillar === p.name);
          const words = [...(m?.word_frequency ?? [])].sort((a, b) => b.count - a.count);
          return (
            <section key={p.name} className="bg-white border border-[#E2E8F0] rounded-lg p-3">
              <div className="flex items-baseline justify-between gap-2 mb-2 pb-1.5 border-b border-[#E2E8F0]">
                <h3 className="text-sm leading-snug text-[#334155]">{p.name}</h3>
                <span className="shrink-0 text-[11px] font-mono text-[#64748B]">{m?.total_words ?? 0}</span>
              </div>
              {words.length === 0 ? (
                <p className="text-xs text-[#64748B]">Words appear as members submit.</p>
              ) : (
                <div className="flex flex-wrap gap-x-2.5 gap-y-2 pb-1">
                  {words.map((w) => (
                    <WordPill key={w.word} word={w.word} count={w.count} />
                  ))}
                </div>
              )}
            </section>
          );
        })}
      </div>

      {moments.length > 0 && (
        <section aria-label="Personal moments" className="bg-white border border-[#E2E8F0] rounded-lg p-3">
          <div className="flex items-baseline justify-between gap-2 mb-2 pb-1.5 border-b border-[#E2E8F0]">
            <h3 className="text-sm leading-snug text-[#334155]">Personal Moments</h3>
            <span className="shrink-0 text-[11px] font-mono text-[#64748B]">{moments.length}</span>
          </div>
          <ul className="grid grid-cols-1 md:grid-cols-2 gap-2">
            {moments.map((text, i) => (
              <li key={i} className="px-3 py-2 rounded-md bg-[#F8FAFC] border border-[#E2E8F0] text-sm text-[#334155]">
                {text}
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <span className="text-xs text-[#64748B]">
          Green pill with a number = said by more than one person.
        </span>
        {!memberView && (
        <button
          type="button"
          onClick={onGoToExercise2}
          className="px-4 py-2 min-h-[40px] bg-[#14532D] hover:bg-[#166534] text-white text-sm font-medium rounded-md"
        >
          Continue to Ideas →
        </button>
        )}
      </div>
    </section>
  );
}
