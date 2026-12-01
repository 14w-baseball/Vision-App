import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { Eye, EyeOff, RefreshCw, AlertCircle, Check } from 'lucide-react';
import {
  EXERCISE_1_PROMPT_EMPHASIS,
  EXERCISE_1_PROMPT_PREFIX,
  EXERCISE_1_PROMPT_SUFFIX,
} from '../shared/constants.ts';
import type {
  ClientWorkshopState,
  Member,
  NamedPillarSynthesis,
  SharedPillarSynthesis,
} from '../shared/types.ts';
import type { SynthesisProgressState } from '../hooks/useWorkshop.ts';

interface Exercise1ViewProps {
  state: ClientWorkshopState;
  currentMember: Member | null;
  isFacilitator: boolean;
  projectorMode: boolean;
  synthProgress: SynthesisProgressState;
  onSubmitWords: (
    words: Record<string, [string, string, string]>
  ) => Promise<{ ok: boolean; error?: string }>;
  onRunSynthesis1: () => Promise<{ ok: boolean; error?: string }>;
  onClearSynthError: () => void;
  onGoToExercise2: () => void;
}

function buildEmptyWords(pillars: ClientWorkshopState['config']['pillars']) {
  const map: Record<string, [string, string, string]> = {};
  for (const p of pillars) {
    map[p.name] = ['', '', ''];
  }
  return map;
}

export function Exercise1View({
  state,
  currentMember,
  isFacilitator,
  projectorMode,
  synthProgress,
  onSubmitWords,
  onRunSynthesis1,
  onClearSynthError,
  onGoToExercise2,
}: Exercise1ViewProps) {
  const [words, setWords] = useState<Record<string, [string, string, string]>>(() =>
    buildEmptyWords(state.config.pillars)
  );
  const [submitting, setSubmitting] = useState(false);
  const [submitMessage, setSubmitMessage] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);

  // Rule R4: "Show names" toggle strictly defaults to OFF
  const [showNames, setShowNames] = useState(false);

  // Automatically force names off whenever Projector-Safe Mode is turned on
  useEffect(() => {
    if (projectorMode) {
      setShowNames(false);
    }
  }, [projectorMode]);

  // Sync local draft when config pillars or saved submission changes
  useEffect(() => {
    setWords((prev) => {
      const next: Record<string, [string, string, string]> = {};
      for (const p of state.config.pillars) {
        const fromServer = state.mySubmission?.words?.[p.name];
        const fromPrev = prev[p.name];
        if (fromServer) {
          next[p.name] = [fromServer[0] ?? '', fromServer[1] ?? '', fromServer[2] ?? ''];
        } else if (fromPrev) {
          next[p.name] = [fromPrev[0] ?? '', fromPrev[1] ?? '', fromPrev[2] ?? ''];
        } else {
          next[p.name] = ['', '', ''];
        }
      }
      return next;
    });
  }, [state.config.pillars, state.mySubmission]);

  const handleWordChange = (pillarName: string, idx: 0 | 1 | 2, val: string) => {
    setSubmitMessage(null);
    setWords((prev) => {
      const current = prev[pillarName] ?? ['', '', ''];
      const updated: [string, string, string] = [current[0], current[1], current[2]];
      updated[idx] = val;
      return { ...prev, [pillarName]: updated };
    });
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitError(null);
    setSubmitMessage(null);
    setSubmitting(true);
    const res = await onSubmitWords(words);
    setSubmitting(false);
    if (!res.ok) {
      setSubmitError(res.error ?? 'Could not save your words.');
      return;
    }
    setSubmitMessage('Your words are saved. You can edit and re-submit anytime.');
  };

  const canShowFacilitatorPrivate =
    isFacilitator && !projectorMode && Boolean(state.facilitatorData?.synthesis1Facilitator);
  const namedSynth =
    canShowFacilitatorPrivate && showNames
      ? state.facilitatorData!.synthesis1Facilitator!
      : null;
  const sharedSynth = state.synthesis1Shared;

  const isRunningSynth1 = synthProgress.stage === 1;

  return (
    <div className="space-y-12">
      {/* Stage Header & Verbatim Prompt */}
      <header className="space-y-3 border-b border-[#E2DDD3] pb-6">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h1 className="font-display text-2xl sm:text-3xl font-medium text-[#1C1917]">
            Exercise 1. Your Personal Stake in Our Future
          </h1>
          <div className="text-xs sm:text-sm font-mono tabular-nums text-[#6B655D]">
            {state.submittedEx1Count} of {Math.max(state.memberCount, state.submittedEx1Count)}{' '}
            submitted
          </div>
        </div>
        <p className="text-base sm:text-lg leading-relaxed text-[#1C1917] max-w-3xl">
          {EXERCISE_1_PROMPT_PREFIX}
          <strong className="font-semibold text-[#14532D]">{EXERCISE_1_PROMPT_EMPHASIS}</strong>
          {EXERCISE_1_PROMPT_SUFFIX}
        </p>
      </header>

      {/* Two-Column Exercise 1 Entry Table (hidden during Projector-Safe Mode if synthesis exists or kept crisp) */}
      {!projectorMode && (
        <section aria-label="Enter 3 words per pillar" className="space-y-4">
          {!currentMember && (
            <div className="p-4 bg-[#F3EFE8] border border-[#E2DDD3] rounded-lg text-sm text-[#475569]">
              Enter your name in the join box above to submit your 3 words per pillar.
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5">
            <div className="bg-white border border-[#E2DDD3] rounded-lg overflow-hidden">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#E2DDD3] bg-[#F3EFE8]/70 text-xs font-semibold text-[#475569]">
                    <th scope="col" className="py-3.5 px-4 sm:px-6 w-full md:w-[44%]">
                      Column A · Vision &amp; Mission Pillar
                    </th>
                    <th scope="col" className="hidden md:table-cell py-3.5 px-6 w-[56%]">
                      Column B · Your 3 Forward-Looking Words
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2DDD3]">
                  {state.config.pillars.map((pillar, rowIdx) => {
                    const triplet = words[pillar.name] ?? ['', '', ''];
                    return (
                      <tr key={pillar.name} className="align-top">
                        {/* Column A: Pillar, Source, Hint */}
                        <td className="block md:table-cell pt-4 pb-2 md:py-5 px-4 sm:px-6">
                          <div className="flex items-baseline gap-2">
                            <span className="font-mono text-xs tabular-nums text-[#6B655D]">
                              0{rowIdx + 1}.
                            </span>
                            <span className="font-display text-base sm:text-lg font-medium text-[#1C1917]">
                              {pillar.name}
                            </span>
                          </div>
                          <div className="mt-1 text-xs text-[#6B655D] pl-6">
                            {pillar.source}
                          </div>
                          {pillar.hint && (
                            <p className="mt-1.5 text-sm text-[#475569] leading-snug pl-6">
                              {pillar.hint}
                            </p>
                          )}
                        </td>

                        {/* Column B: Three Word Inputs */}
                        <td className="block md:table-cell pt-2 pb-5 md:py-5 px-4 sm:px-6">
                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                            {([0, 1, 2] as const).map((slot) => (
                              <input
                                key={slot}
                                type="text"
                                maxLength={60}
                                disabled={!currentMember}
                                aria-label={`${pillar.name} word ${slot + 1}`}
                                placeholder={`Word ${slot + 1}`}
                                value={triplet[slot]}
                                onChange={(e) =>
                                  handleWordChange(pillar.name, slot, e.target.value)
                                }
                                className="w-full min-h-[44px] px-3 py-2 text-sm bg-[#FBF9F5] border border-[#D6D0C4] rounded-md text-[#1C1917] placeholder:text-[#9C958B] disabled:opacity-50 focus:outline-none focus:ring-2 focus:ring-[#14532D] focus:border-[#14532D]"
                              />
                            ))}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {submitError && (
              <p role="alert" className="text-sm font-medium text-[#991B1B]">
                {submitError}
              </p>
            )}
            {submitMessage && (
              <p className="inline-flex items-center gap-1.5 text-sm font-medium text-[#14532D]">
                <Check className="w-4 h-4" />
                {submitMessage}
              </p>
            )}

            <div className="flex flex-wrap items-center justify-between gap-4">
              <p className="text-xs text-[#6B655D]">
                {state.mySubmission?.submitted
                  ? 'Submitted · Live Board Pulse is unlocked below. Edits update immediately.'
                  : 'Your entries stay private until you submit so every voice starts independent.'}
              </p>
              <button
                type="submit"
                disabled={!currentMember || submitting}
                className="px-5 py-2.5 min-h-[44px] bg-[#14532D] hover:bg-[#166534] disabled:opacity-50 text-white text-sm font-medium rounded-md transition-colors whitespace-nowrap"
              >
                {submitting
                  ? 'Saving…'
                  : state.mySubmission?.submitted
                    ? 'Update My Words'
                    : 'Submit My Words'}
              </button>
            </div>
          </form>
        </section>
      )}

      {/* Live Board Pulse (Rule R5: strictly locked until member submits) */}
      <section aria-label="Live Board Pulse" className="space-y-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[#E2DDD3] pb-3">
          <h2 className="font-display text-xl sm:text-2xl font-medium text-[#1C1917]">
            Live Board Pulse
          </h2>
          <span className="text-xs font-mono tabular-nums text-[#6B655D]">
            {state.submittedEx1Count} submitted{' '}
            {state.submittedEx1Count === 1 ? 'member' : 'members'} counted
          </span>
        </div>

        {state.ex1Pulse === null ? (
          <div className="p-6 bg-[#F3EFE8]/70 border border-[#E2DDD3] rounded-lg text-sm text-[#475569]">
            Submit your own 3 words per pillar above to unlock the live board pulse. Keeping
            Exercise 1 independent ensures everyone shares their genuine personal stake first.
          </div>
        ) : state.submittedEx1Count === 0 ? (
          <div className="p-6 bg-white border border-[#E2DDD3] rounded-lg text-sm text-[#6B655D]">
            Waiting for the first board member to submit their Exercise 1 words.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {state.ex1Pulse.map((metric) => (
              <div
                key={metric.pillar}
                className="bg-white border border-[#E2DDD3] rounded-lg p-5 space-y-3"
              >
                <div>
                  <h3 className="font-display text-base font-medium text-[#1C1917]">
                    {metric.pillar}
                  </h3>
                  <div className="mt-0.5 text-xs font-mono tabular-nums text-[#6B655D]">
                    {metric.total_words} words · {metric.member_count}{' '}
                    {metric.member_count === 1 ? 'member' : 'members'}
                  </div>
                </div>

                {metric.word_frequency.length === 0 ? (
                  <p className="text-xs text-[#6B655D]">No words submitted yet.</p>
                ) : (
                  <div className="flex flex-wrap gap-x-3 gap-y-1.5 text-sm leading-relaxed text-[#1C1917]">
                    {metric.word_frequency.map((wf) => (
                      <span key={wf.word} className="inline-flex items-baseline gap-1">
                        <span className={wf.count > 1 ? 'font-semibold text-[#14532D]' : ''}>
                          {wf.word}
                        </span>
                        <span className="text-xs font-mono tabular-nums text-[#6B655D]">
                          ({wf.count})
                        </span>
                      </span>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      {/* AI Synthesis 1: Shared Board View */}
      <section aria-label="Exercise 1 Synthesis" className="space-y-6 pt-2">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E2DDD3] pb-4">
          <div>
            <h2 className="font-display text-xl sm:text-2xl font-medium text-[#1C1917]">
              Exercise 1 Synthesis · Shared Board View
            </h2>
            <p className="mt-1 text-sm text-[#475569]">
              Exact counts computed from submitted words · Member names are hidden from the board.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {canShowFacilitatorPrivate && (
              <button
                type="button"
                onClick={() => setShowNames((v) => !v)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] rounded-md text-xs font-medium border transition-colors whitespace-nowrap ${
                  showNames
                    ? 'bg-[#1E293B] text-white border-[#1E293B]'
                    : 'bg-white text-[#1C1917] border-[#D6D0C4] hover:bg-[#F3EFE8]'
                }`}
              >
                {showNames ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                {showNames ? 'Hide names' : 'Show names (Facilitator)'}
              </button>
            )}

            {isFacilitator && (
              <button
                type="button"
                disabled={isRunningSynth1 || state.submittedEx1Count === 0}
                onClick={onRunSynthesis1}
                className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] bg-[#14532D] hover:bg-[#166534] disabled:opacity-50 text-white text-sm font-medium rounded-md transition-colors whitespace-nowrap"
              >
                <RefreshCw className={`w-4 h-4 ${isRunningSynth1 ? 'animate-spin' : ''}`} />
                {isRunningSynth1
                  ? 'Synthesizing…'
                  : sharedSynth
                    ? 'Re-run Synthesis 1'
                    : 'Run Synthesis 1'}
              </button>
            )}
          </div>
        </div>

        {/* Synthesis Progress Banner (Rule R7) */}
        {isRunningSynth1 && (
          <div className="p-5 bg-[#F3EFE8] border border-[#D6D0C4] rounded-lg space-y-2">
            <div className="text-sm font-semibold text-[#1C1917]">
              Running Synthesis 1 (may take up to a minute)
            </div>
            <p className="text-sm text-[#475569]">{synthProgress.message}</p>
          </div>
        )}

        {/* Friendly Retry Error Banner (Rule R7: never wipes existing synthesis) */}
        {synthProgress.error && (
          <div
            role="alert"
            className="p-5 bg-[#FEF2F2] border border-[#FECACA] rounded-lg flex flex-wrap items-center justify-between gap-4"
          >
            <div className="flex items-start gap-2.5 text-sm text-[#991B1B]">
              <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
              <div>
                <p className="font-semibold">Synthesis could not be completed</p>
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
                  onClick={onRunSynthesis1}
                  className="px-3.5 py-2 text-xs font-medium bg-[#991B1B] text-white rounded-md hover:bg-[#7F1D1D]"
                >
                  Retry Synthesis 1
                </button>
              )}
            </div>
          </div>
        )}

        {!sharedSynth ? (
          <div className="p-8 bg-white border border-[#E2DDD3] rounded-lg text-center space-y-2">
            <p className="font-display text-lg text-[#1C1917]">
              Exercise 1 synthesis has not been run yet
            </p>
            <p className="text-sm text-[#6B655D] max-w-lg mx-auto">
              Once board members submit their words, the Facilitator will run Synthesis 1 to surface
              consensus themes, verified receipts, and bridge questions for Exercise 2.
            </p>
          </div>
        ) : (
          <div className="space-y-8">
            {(namedSynth ? namedSynth.pillars : sharedSynth.pillars).map((pillar, pIdx) => {
              const isNamed = Boolean(namedSynth);
              return (
                <PillarSynthesisCard
                  key={pillar.pillar_name}
                  index={pIdx}
                  pillar={pillar}
                  showMemberNames={isNamed}
                />
              );
            })}

            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={onGoToExercise2}
                className="px-5 py-2.5 min-h-[44px] bg-[#14532D] hover:bg-[#166534] text-white text-sm font-medium rounded-md transition-colors"
              >
                Continue to Exercise 2: Start / Stop / Reimagine →
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Rule R4: Visually Distinct Private Facilitator Lens (Hidden in Projector-Safe Mode & Never Sent to Board) */}
      {canShowFacilitatorPrivate && state.facilitatorData?.synthesis1Facilitator && (
        <section
          aria-label="Facilitator Only Private Lens"
          className="bg-[#1E293B] text-[#F8FAFC] rounded-lg border border-[#334155] p-6 sm:p-8 space-y-6"
        >
          <div className="flex flex-wrap items-baseline justify-between gap-3 border-b border-[#334155] pb-4">
            <div>
              <div className="text-xs font-mono tracking-wide text-amber-300">
                FACILITATOR ONLY · PRIVATE TO PRESIDENT · NEVER SENT TO BOARD
              </div>
              <h2 className="mt-1 font-display text-xl sm:text-2xl font-medium text-white">
                Facilitator Lens: Cross-Pillar Patterns &amp; Blind Spots
              </h2>
            </div>
            <div className="text-xs text-[#CBD5E1]">
              Toggle <strong className="text-white">Projector-Safe Mode</strong> in the top bar
              before screen-sharing.
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <LensBlock
              title="Fault Lines"
              subtitle="Cross-pillar or cross-role tensions to navigate"
              items={state.facilitatorData.synthesis1Facilitator.facilitator_lens.fault_lines}
            />
            <LensBlock
              title="Role Silos"
              subtitle="Themes repeatedly carried by a single role"
              items={state.facilitatorData.synthesis1Facilitator.facilitator_lens.role_silos}
            />
            <LensBlock
              title="Latent Themes"
              subtitle="Smaller signals that gain weight across pillars"
              items={state.facilitatorData.synthesis1Facilitator.facilitator_lens.latent_themes}
            />
            <LensBlock
              title="What’s Missing"
              subtitle="Critical 600+ player league topics barely mentioned"
              items={state.facilitatorData.synthesis1Facilitator.facilitator_lens.whats_missing}
            />
          </div>

          {/* Facilitator-only Submission Roster */}
          {showNames && state.facilitatorData.members.length > 0 && (
            <div className="border-t border-[#334155] pt-5 space-y-2.5">
              <div className="text-xs font-semibold text-[#CBD5E1]">
                Board Roster &amp; Exercise 1 Status (Visible because Show Names is On)
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 text-xs">
                {state.facilitatorData.members.map((m) => {
                  const done = state.facilitatorData!.submittedMemberIds.includes(m.id);
                  return (
                    <div
                      key={m.id}
                      className="px-3 py-2 rounded bg-[#273549] flex items-center justify-between gap-2"
                    >
                      <span className="truncate text-white">
                        {m.name}{' '}
                        <span className="text-[#94A3B8]">· {m.role}</span>
                      </span>
                      <span className={done ? 'text-emerald-300 font-medium' : 'text-[#94A3B8]'}>
                        {done ? 'Submitted' : 'Pending'}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </section>
      )}
    </div>
  );
}

function PillarSynthesisCard({
  index,
  pillar,
  showMemberNames,
}: {
  index: number;
  pillar: SharedPillarSynthesis | NamedPillarSynthesis;
  showMemberNames: boolean;
}) {
  const renderReceipts = (
    receipts: Array<{ word: string; member?: string; role?: string }>
  ) => (
    <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs text-[#475569]">
      {receipts.map((r, i) => (
        <span key={`${r.word}-${i}`}>
          “{r.word}”
          {showMemberNames && r.member && (
            <span className="text-[#6B655D]">
              {' '}
              — {r.member}
              {r.role ? ` (${r.role})` : ''}
            </span>
          )}
        </span>
      ))}
    </div>
  );

  return (
    <article className="bg-white border border-[#E2DDD3] rounded-lg p-5 sm:p-7 space-y-6">
      {/* Header & Consensus Words */}
      <div className="flex flex-wrap items-baseline justify-between gap-3 border-b border-[#E2DDD3] pb-4">
        <div>
          <div className="text-xs font-mono tabular-nums text-[#6B655D]">
            Pillar 0{index + 1} · {pillar.total_words} total words · {pillar.member_count} members
          </div>
          <h3 className="mt-1 font-display text-xl sm:text-2xl font-medium text-[#1C1917]">
            {pillar.pillar_name}
          </h3>
        </div>
        <div className="text-sm sm:text-base font-medium text-[#14532D]">
          {pillar.consensus_words.join(' · ')}
        </div>
      </div>

      {/* Top 3 Clusters */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {pillar.clusters.map((cluster, cIdx) => (
          <div
            key={`${cluster.cluster_label}-${cIdx}`}
            className="p-4 bg-[#FBF9F5] border border-[#E2DDD3] rounded-md"
          >
            <div className="text-sm font-semibold text-[#1C1917]">{cluster.cluster_label}</div>
            <div className="mt-1 text-xs font-mono tabular-nums text-[#14532D]">
              {cluster.word_count} of {pillar.total_words} words · {cluster.unique_member_count} of{' '}
              {pillar.member_count} members
            </div>
            {renderReceipts(cluster.receipts)}
          </div>
        ))}
      </div>

      {/* 4th Cluster & Outliers */}
      {(pillar.fourth_cluster || pillar.outliers.length > 0) && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5 pt-1">
          {pillar.fourth_cluster && (
            <div className="p-4 bg-[#F3EFE8]/60 border border-[#E2DDD3] rounded-md">
              <div className="text-xs font-medium text-[#6B655D]">
                4th Cluster (Emerging Theme)
              </div>
              <div className="mt-1 text-sm font-semibold text-[#1C1917]">
                {pillar.fourth_cluster.cluster_label}
              </div>
              <div className="mt-1 text-xs font-mono tabular-nums text-[#475569]">
                {pillar.fourth_cluster.word_count} of {pillar.total_words} words ·{' '}
                {pillar.fourth_cluster.unique_member_count} of {pillar.member_count} members
              </div>
              {renderReceipts(pillar.fourth_cluster.receipts)}
            </div>
          )}

          {pillar.outliers.length > 0 && (
            <div className="p-4 bg-[#F3EFE8]/60 border border-[#E2DDD3] rounded-md">
              <div className="text-xs font-medium text-[#6B655D]">
                Outliers ·{' '}
                <span className="font-mono tabular-nums">
                  {pillar.outliers.length} of {pillar.total_words} words
                </span>
              </div>
              <ul className="mt-2 space-y-1.5 text-xs text-[#475569]">
                {pillar.outliers.map((o, oIdx) => {
                  const namedO = o as { word: string; note: string; member?: string; role?: string };
                  return (
                    <li key={`${namedO.word}-${oIdx}`}>
                      <span className="font-semibold text-[#1C1917]">“{namedO.word}”</span>
                      {showMemberNames && namedO.member && (
                        <span className="text-[#6B655D]">
                          {' '}
                          ({namedO.member}
                          {namedO.role ? `, ${namedO.role}` : ''})
                        </span>
                      )}
                      {namedO.note ? ` — ${namedO.note}` : ''}
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </div>
      )}

      {/* Takeaway & Bridge Question */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 border-t border-[#E2DDD3] pt-5">
        <div>
          <div className="text-xs font-semibold text-[#6B655D]">What This Tells Us</div>
          <p className="mt-1.5 text-sm leading-relaxed text-[#1C1917]">
            {pillar.what_this_tells_us}
          </p>
        </div>
        <div>
          <div className="text-xs font-semibold text-[#14532D]">
            Bridge Question into Exercise 2
          </div>
          <p className="mt-1.5 font-display text-base italic leading-relaxed text-[#1C1917]">
            “{pillar.bridge_question}”
          </p>
        </div>
      </div>
    </article>
  );
}

function LensBlock({
  title,
  subtitle,
  items,
}: {
  title: string;
  subtitle: string;
  items: string[];
}) {
  return (
    <div className="bg-[#273549] border border-[#334155] rounded-md p-5 space-y-2.5">
      <div>
        <h3 className="text-sm font-semibold text-white">{title}</h3>
        <p className="text-xs text-[#94A3B8]">{subtitle}</p>
      </div>
      {items.length === 0 ? (
        <p className="text-xs text-[#94A3B8]">None flagged in this synthesis.</p>
      ) : (
        <ul className="space-y-2 text-sm text-[#E2E8F0] leading-relaxed list-disc pl-4">
          {items.map((item, idx) => (
            <li key={idx}>{item}</li>
          ))}
        </ul>
      )}
    </div>
  );
}
