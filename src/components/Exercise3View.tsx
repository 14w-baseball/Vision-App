import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { Check, Plus, RefreshCw, AlertCircle, Eye, EyeOff } from 'lucide-react';
import { STARTER_PRIORITY_CANDIDATES } from '../shared/constants.ts';
import type { ClientWorkshopState, Member, PriorityCandidate } from '../shared/types.ts';
import type { SynthesisProgressState } from '../hooks/useWorkshop.ts';

interface Exercise3ViewProps {
  state: ClientWorkshopState;
  currentMember: Member | null;
  isFacilitator: boolean;
  projectorMode: boolean;
  synthProgress: SynthesisProgressState;
  onSubmitVote: (picks: string[], rationale: string) => Promise<{ ok: boolean; error?: string }>;
  onAddCustomPriority: (
    title: string,
    description: string
  ) => Promise<{ ok: boolean; error?: string }>;
  onRunSynthesis3: () => Promise<{ ok: boolean; error?: string }>;
  onClearSynthError: () => void;
  onGoToPlan: () => void;
}

export function Exercise3View({
  state,
  currentMember,
  isFacilitator,
  projectorMode,
  synthProgress,
  onSubmitVote,
  onAddCustomPriority,
  onRunSynthesis3,
  onClearSynthError,
  onGoToPlan,
}: Exercise3ViewProps) {
  const usingStarterList = !state.priorityCandidatesResult;
  const baseCandidates: PriorityCandidate[] = usingStarterList
    ? STARTER_PRIORITY_CANDIDATES
    : state.priorityCandidatesResult!.candidates;
  const allCandidates: PriorityCandidate[] = [...baseCandidates, ...state.customCandidates];
  const validCandidateIds = new Set(allCandidates.map((c) => c.id));

  const [picks, setPicks] = useState<string[]>([]);
  const [rationale, setRationale] = useState('');
  const [savingVote, setSavingVote] = useState(false);
  const [voteFeedback, setVoteFeedback] = useState<string | null>(null);
  const [voteError, setVoteError] = useState<string | null>(null);

  // Facilitator custom priority composer
  const [showCustomForm, setShowCustomForm] = useState(false);
  const [customTitle, setCustomTitle] = useState('');
  const [customDesc, setCustomDesc] = useState('');
  const [addingCustom, setAddingCustom] = useState(false);
  const [customError, setCustomError] = useState<string | null>(null);

  // Facilitator show names on rationales (default OFF)
  const [showNames, setShowNames] = useState(false);

  useEffect(() => {
    if (projectorMode) setShowNames(false);
  }, [projectorMode]);

  useEffect(() => {
    if (state.myPriorityVote) {
      setPicks(state.myPriorityVote.picks.filter((id) => validCandidateIds.has(id)));
      setRationale(state.myPriorityVote.rationale);
    } else {
      setPicks((prev) => prev.filter((id) => validCandidateIds.has(id)));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.myPriorityVote, state.priorityCandidatesResult?.generatedAt]);

  const togglePick = (candidateId: string) => {
    setVoteFeedback(null);
    setVoteError(null);
    setPicks((prev) => {
      if (prev.includes(candidateId)) {
        return prev.filter((id) => id !== candidateId);
      }
      if (prev.length >= 2) {
        return [prev[1], candidateId];
      }
      return [...prev, candidateId];
    });
  };

  const handleVoteSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setVoteError(null);
    setVoteFeedback(null);
    if (picks.length === 0) {
      setVoteError('Select 1 or 2 strategic priorities before submitting.');
      return;
    }
    if (rationale.trim().length < 3) {
      setVoteError('Add a one-sentence reason explaining your picks.');
      return;
    }
    setSavingVote(true);
    const res = await onSubmitVote(picks, rationale.trim());
    setSavingVote(false);
    if (!res.ok) {
      setVoteError(res.error ?? 'Could not save your vote.');
      return;
    }
    setVoteFeedback('Your Top 2 vote and rationale are recorded.');
  };

  const handleAddCustom = async (e: FormEvent) => {
    e.preventDefault();
    setCustomError(null);
    setAddingCustom(true);
    const res = await onAddCustomPriority(customTitle, customDesc);
    setAddingCustom(false);
    if (!res.ok) {
      setCustomError(res.error ?? 'Could not add custom option.');
      return;
    }
    setCustomTitle('');
    setCustomDesc('');
    setShowCustomForm(false);
  };

  // Acceptance Check 7: Strictly count only votes referencing currently existing candidates
  const voterCount = state.priorityVoterCount;
  const leaderboard = allCandidates
    .map((cand) => {
      const count = state.priorityVotesShared.filter((v) => v.picks.includes(cand.id)).length;
      return { candidate: cand, count };
    })
    .sort((a, b) => b.count - a.count);

  const isRunningSynth3 = synthProgress.stage === 3;
  const canRevealNames = isFacilitator && !projectorMode && showNames && state.facilitatorData;

  return (
    <div className="space-y-10">
      {/* Header */}
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-[#E2DDD3] pb-6">
        <div className="space-y-2 max-w-2xl">
          <h1 className="font-display text-2xl sm:text-3xl font-medium text-[#1C1917]">
            Exercise 3. Top 2 Strategic Priorities
          </h1>
          <p className="text-sm sm:text-base text-[#475569] leading-relaxed">
            Pick up to 2 priorities that matter most for 2027 and add a one-sentence reason for your
            choice.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {isFacilitator && !projectorMode && (
            <button
              type="button"
              onClick={() => setShowCustomForm((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] bg-white border border-[#D6D0C4] hover:bg-[#F3EFE8] text-[#1C1917] text-xs font-medium rounded-md whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Custom Option
            </button>
          )}
          {isFacilitator && (
            <button
              type="button"
              disabled={isRunningSynth3}
              onClick={onRunSynthesis3}
              className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] bg-[#14532D] hover:bg-[#166534] disabled:opacity-50 text-white text-sm font-medium rounded-md transition-colors whitespace-nowrap"
            >
              <RefreshCw className={`w-4 h-4 ${isRunningSynth3 ? 'animate-spin' : ''}`} />
              {isRunningSynth3
                ? 'Generating 2027 Plan…'
                : state.roadmap
                  ? 'Regenerate 2027 Plan'
                  : 'Generate 2027 Strategic Plan'}
            </button>
          )}
        </div>
      </header>

      {/* Bridge Summary or Starter List Note */}
      {state.priorityCandidatesResult ? (
        <section className="p-5 sm:p-6 bg-[#F3EFE8]/70 border border-[#E2DDD3] rounded-lg space-y-1.5">
          <div className="text-xs font-semibold text-[#14532D]">
            How We Got Here · Bridge from Exercises 1 &amp; 2
          </div>
          <p className="text-sm sm:text-base leading-relaxed text-[#1C1917] max-w-3xl">
            {state.priorityCandidatesResult.bridgeSummary}
          </p>
        </section>
      ) : (
        <section className="p-4 sm:p-5 bg-[#F3EFE8]/70 border border-[#E2DDD3] rounded-lg text-sm text-[#475569]">
          Showing starter priority options because Synthesis 2 has not been run yet. When the
          Facilitator runs Synthesis 2 from Exercise 2’s ideas, these options will be replaced by
          your board’s generated candidates.
        </section>
      )}

      {/* Facilitator Custom Priority Inline Form */}
      {isFacilitator && showCustomForm && !projectorMode && (
        <form
          onSubmit={handleAddCustom}
          className="p-5 bg-white border border-[#D6D0C4] rounded-lg space-y-3"
        >
          <div className="text-sm font-semibold text-[#1C1917]">
            Add a Custom Priority Option (Facilitator)
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <input
              type="text"
              required
              maxLength={120}
              placeholder="Priority title (4–7 words)"
              value={customTitle}
              onChange={(e) => setCustomTitle(e.target.value)}
              className="w-full min-h-[44px] px-3 py-2 text-sm bg-[#FBF9F5] border border-[#D6D0C4] rounded-md text-[#1C1917]"
            />
            <input
              type="text"
              required
              maxLength={400}
              placeholder="Concrete 1–2 sentence description"
              value={customDesc}
              onChange={(e) => setCustomDesc(e.target.value)}
              className="w-full min-h-[44px] px-3 py-2 text-sm bg-[#FBF9F5] border border-[#D6D0C4] rounded-md text-[#1C1917]"
            />
          </div>
          {customError && <p className="text-xs font-medium text-[#991B1B]">{customError}</p>}
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowCustomForm(false)}
              className="px-3 py-2 text-xs font-medium text-[#6B655D]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={addingCustom}
              className="px-4 py-2 min-h-[40px] bg-[#1E293B] text-white text-xs font-medium rounded-md"
            >
              {addingCustom ? 'Adding…' : 'Add Option'}
            </button>
          </div>
        </form>
      )}

      {/* Synthesis 3 Progress & Error */}
      {isRunningSynth3 && (
        <div className="p-5 bg-[#F3EFE8] border border-[#D6D0C4] rounded-lg space-y-1.5">
          <div className="text-sm font-semibold text-[#1C1917]">
            Building the 2027 Strategic Action Plan…
          </div>
          <p className="text-sm text-[#475569]">{synthProgress.message}</p>
        </div>
      )}

      {synthProgress.error && (
        <div
          role="alert"
          className="p-5 bg-[#FEF2F2] border border-[#FECACA] rounded-lg flex flex-wrap items-center justify-between gap-4"
        >
          <div className="flex items-start gap-2.5 text-sm text-[#991B1B]">
            <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
            <div>
              <p className="font-semibold">2027 Plan synthesis failed</p>
              <p className="mt-0.5 text-[#7F1D1D]">{synthProgress.error}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClearSynthError}
              className="px-3 py-1.5 text-xs font-medium text-[#7F1D1D] hover:underline"
            >
              Dismiss
            </button>
            {isFacilitator && (
              <button
                type="button"
                onClick={onRunSynthesis3}
                className="px-3.5 py-2 text-xs font-medium bg-[#991B1B] text-white rounded-md"
              >
                Retry Synthesis 3
              </button>
            )}
          </div>
        </div>
      )}

      {/* Voting Form (hidden in Projector-Safe Mode so leaderboard takes center stage) */}
      {!projectorMode && (
        <form onSubmit={handleVoteSubmit} className="space-y-6">
          <div className="flex items-baseline justify-between gap-2">
            <h2 className="font-display text-xl font-medium text-[#1C1917]">
              Select Your Top 2 ({picks.length} of 2 chosen)
            </h2>
            {!currentMember && (
              <span className="text-xs text-[#6B655D]">Join on the Visioning page to vote</span>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {allCandidates.map((cand) => {
              const selectedIdx = picks.indexOf(cand.id);
              const isSelected = selectedIdx !== -1;
              const voteCount = state.priorityVotesShared.filter((v) =>
                v.picks.includes(cand.id)
              ).length;

              return (
                <button
                  key={cand.id}
                  type="button"
                  disabled={!currentMember}
                  onClick={() => togglePick(cand.id)}
                  className={`text-left p-5 rounded-lg border transition-colors duration-150 space-y-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14532D] disabled:opacity-60 ${
                    isSelected
                      ? 'bg-[#14532D]/[0.05] border-[#14532D] ring-1 ring-[#14532D]'
                      : 'bg-white border-[#E2DDD3] hover:border-[#9C958B]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <h3 className="font-display text-base sm:text-lg font-medium text-[#1C1917]">
                      {cand.title}
                    </h3>
                    <span
                      className={`text-xs font-mono tabular-nums shrink-0 ${
                        isSelected ? 'text-[#14532D] font-semibold' : 'text-[#6B655D]'
                      }`}
                    >
                      {isSelected ? `Pick #${selectedIdx + 1}` : `${voteCount} votes`}
                    </span>
                  </div>
                  <p className="text-sm text-[#475569] leading-relaxed">{cand.description}</p>
                  <div className="text-xs text-[#6B655D] pt-1">
                    {cand.origin} ·{' '}
                    <span className="font-mono tabular-nums">
                      {voteCount} of {voterCount} members
                    </span>
                  </div>
                </button>
              );
            })}
          </div>

          <div className="bg-white border border-[#E2DDD3] rounded-lg p-5 space-y-3">
            <label
              htmlFor="priority-rationale"
              className="block text-sm font-medium text-[#1C1917]"
            >
              One-sentence rationale
            </label>
            <input
              id="priority-rationale"
              type="text"
              maxLength={350}
              disabled={!currentMember}
              placeholder="Why are these two priorities the highest-leverage focus for 14th Ward in 2027?"
              value={rationale}
              onChange={(e) => {
                setVoteFeedback(null);
                setRationale(e.target.value);
              }}
              className="w-full min-h-[44px] px-3 py-2 text-sm bg-[#FBF9F5] border border-[#D6D0C4] rounded-md text-[#1C1917] placeholder:text-[#9C958B] disabled:opacity-50 focus:outline-none focus:ring-2 focus:ring-[#14532D]"
            />

            {voteError && (
              <p role="alert" className="text-xs font-medium text-[#991B1B]">
                {voteError}
              </p>
            )}
            {voteFeedback && (
              <p className="inline-flex items-center gap-1.5 text-xs font-medium text-[#14532D]">
                <Check className="w-4 h-4" />
                {voteFeedback}
              </p>
            )}

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={!currentMember || savingVote || picks.length === 0}
                className="px-5 py-2.5 min-h-[44px] bg-[#14532D] hover:bg-[#166534] disabled:opacity-50 text-white text-sm font-medium rounded-md transition-colors whitespace-nowrap"
              >
                {savingVote
                  ? 'Saving…'
                  : state.myPriorityVote
                    ? 'Update My Top 2'
                    : 'Submit Top 2 Vote'}
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Live Priority Leaderboard */}
      <section aria-label="Live priority leaderboard" className="space-y-5 pt-2">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E2DDD3] pb-3">
          <div>
            <h2 className="font-display text-xl sm:text-2xl font-medium text-[#1C1917]">
              Live Priority Leaderboard
            </h2>
            <p className="text-xs text-[#6B655D] mt-0.5 font-mono tabular-nums">
              {voterCount} {voterCount === 1 ? 'member has' : 'members have'} voted
            </p>
          </div>

          {isFacilitator && !projectorMode && (
            <button
              type="button"
              onClick={() => setShowNames((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[36px] text-xs font-medium bg-white border border-[#D6D0C4] rounded-md text-[#1C1917] hover:bg-[#F3EFE8]"
            >
              {showNames ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
              {showNames ? 'Hide voter names' : 'Show voter names'}
            </button>
          )}
        </div>

        <div className="bg-white border border-[#E2DDD3] rounded-lg divide-y divide-[#E2DDD3]">
          {leaderboard.map(({ candidate, count }, idx) => {
            const pct = voterCount > 0 ? Math.round((count / voterCount) * 100) : 0;
            const matchingRationales = canRevealNames
              ? state.facilitatorData!.priorityVotesNamed
                  .filter((v) => v.picks.includes(candidate.id) && v.rationale.trim())
                  .map((v) => ({
                    text: v.rationale,
                    label: `${v.name}${v.role ? ` · ${v.role}` : ''}`,
                  }))
              : state.priorityVotesShared
                  .filter((v) => v.picks.includes(candidate.id) && v.rationale.trim())
                  .map((v) => ({ text: v.rationale, label: null }));

            return (
              <div key={candidate.id} className="p-5 space-y-2.5">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <div className="flex items-baseline gap-2.5">
                    <span className="font-mono text-xs tabular-nums text-[#6B655D]">
                      0{idx + 1}.
                    </span>
                    <h3 className="font-display text-base sm:text-lg font-medium text-[#1C1917]">
                      {candidate.title}
                    </h3>
                  </div>
                  <div className="text-sm font-mono tabular-nums font-semibold text-[#14532D]">
                    {count} of {voterCount} members
                  </div>
                </div>

                {/* Clean hairline progress bar */}
                <div className="h-1.5 w-full bg-[#F3EFE8] rounded-full overflow-hidden">
                  <div
                    className="h-full bg-[#14532D] transition-all duration-300"
                    style={{ width: `${pct}%` }}
                  />
                </div>

                {matchingRationales.length > 0 && (
                  <ul className="pt-1 space-y-1.5 text-xs sm:text-sm text-[#475569]">
                    {matchingRationales.map((r, rIdx) => (
                      <li key={rIdx}>
                        “{r.text}”
                        {r.label && <span className="text-[#6B655D]"> — {r.label}</span>}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            );
          })}
        </div>

        {state.roadmap && (
          <div className="flex justify-end">
            <button
              type="button"
              onClick={onGoToPlan}
              className="px-5 py-2.5 min-h-[44px] bg-[#14532D] hover:bg-[#166534] text-white text-sm font-medium rounded-md transition-colors"
            >
              View 2027 Strategic Action Plan →
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
