import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { Check } from 'lucide-react';
import { PulseShowcase } from './PulseShowcase.tsx';
import {
  EXERCISE_1_PROMPT_EMPHASIS,
  EXERCISE_1_PROMPT_PREFIX,
  EXERCISE_1_PROMPT_SUFFIX,
} from '../shared/constants.ts';
import type { ClientWorkshopState, Member } from '../shared/types.ts';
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
  const [submitError, setSubmitError] = useState<string | null>(null);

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
    setSubmitting(true);
    const res = await onSubmitWords(words);
    setSubmitting(false);
    if (!res.ok) {
      setSubmitError(res.error ?? 'Could not save your words.');
    }
  };

  const submitted = Boolean(state.mySubmission?.submitted);
  const lens = state.facilitatorData?.synthesis1Facilitator?.facilitator_lens ?? null;

  return (
    <div className="space-y-12">
      <header className="space-y-3 border-b border-[#E2DDD3] pb-6">
        <h1 className="font-display text-2xl sm:text-3xl font-medium text-[#1C1917]">Ward Up!</h1>
        {!submitted && !projectorMode && (
          <p className="text-base sm:text-lg leading-relaxed text-[#1C1917] max-w-3xl">
            {EXERCISE_1_PROMPT_PREFIX}
            <strong className="font-semibold text-[#14532D]">{EXERCISE_1_PROMPT_EMPHASIS}</strong>
            {EXERCISE_1_PROMPT_SUFFIX}
          </p>
        )}
      </header>

      {/* Once a member submits, they're done with this page. */}
      {submitted && !projectorMode && (
        <div className="p-6 sm:p-8 bg-white border border-[#E2DDD3] rounded-lg flex items-start gap-3">
          <Check className="w-6 h-6 mt-0.5 shrink-0 text-[#14532D]" />
          <div>
            <p className="font-display text-xl text-[#1C1917]">Your words are in. Thank you!</p>
            <p className="mt-1 text-sm text-[#475569]">
              You're done with this page. Look up at the main screen as we review the board's
              words together.
            </p>
          </div>
        </div>
      )}

      {!submitted && !projectorMode && (
        <>
          <section aria-label="Vision and Mission" className="space-y-6 max-w-3xl">
            {[
              { label: 'Vision', text: state.config.vision },
              { label: 'Mission', text: state.config.mission },
            ].map((item) => (
              <div key={item.label} className="space-y-1.5">
                <h2 className="text-xs font-semibold tracking-wide uppercase text-[#14532D]">
                  {item.label}
                </h2>
                <p className="font-display text-xl sm:text-2xl leading-snug text-[#1C1917]">
                  “{item.text}”
                </p>
              </div>
            ))}
          </section>

          <section aria-label="Enter 3 words per pillar" className="space-y-4">
            {!currentMember && (
              <div className="p-4 bg-[#F3EFE8] border border-[#E2DDD3] rounded-lg text-sm text-[#475569]">
                Join on the Visioning page to submit your 3 words per pillar.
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

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={!currentMember || submitting}
                  className="px-5 py-2.5 min-h-[44px] bg-[#14532D] hover:bg-[#166534] disabled:opacity-50 text-white text-sm font-medium rounded-md transition-colors whitespace-nowrap"
                >
                  {submitting ? 'Saving…' : 'Submit My Words'}
                </button>
              </div>
            </form>
          </section>
        </>
      )}

      {/* Facilitator showcase: live words, synthesis, and the top 3 per pillar */}
      {isFacilitator && (
        <PulseShowcase
          state={state}
          projectorMode={projectorMode}
          synthProgress={synthProgress}
          onRunSynthesis1={onRunSynthesis1}
          onClearSynthError={onClearSynthError}
          onGoToExercise2={onGoToExercise2}
        />
      )}

      {/* Private facilitator lens: never shown in Projector-Safe mode or sent to the board */}
      {isFacilitator && !projectorMode && lens && (
        <section
          aria-label="Facilitator Only Private Lens"
          className="bg-[#1E293B] text-[#F8FAFC] rounded-lg border border-[#334155] p-6 sm:p-8 space-y-6"
        >
          <div className="flex flex-wrap items-baseline justify-between gap-3 border-b border-[#334155] pb-4">
            <div>
              <div className="text-xs font-mono tracking-wide text-amber-300">
                FACILITATOR ONLY · NOT SHOWN TO THE BOARD
              </div>
              <h2 className="mt-1 font-display text-xl sm:text-2xl font-medium text-white">
                Facilitator Lens: Cross-Pillar Patterns &amp; Blind Spots
              </h2>
            </div>
            <div className="text-xs text-[#CBD5E1]">
              Turn on <strong className="text-white">Projector-Safe Mode</strong> before
              screen-sharing.
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <LensBlock
              title="Fault Lines"
              subtitle="Cross-pillar or cross-role tensions to navigate"
              items={lens.fault_lines}
            />
            <LensBlock
              title="Role Silos"
              subtitle="Themes repeatedly carried by a single role"
              items={lens.role_silos}
            />
            <LensBlock
              title="Latent Themes"
              subtitle="Smaller signals that gain weight across pillars"
              items={lens.latent_themes}
            />
            <LensBlock
              title="What’s Missing"
              subtitle="Important league topics barely mentioned"
              items={lens.whats_missing}
            />
          </div>
        </section>
      )}
    </div>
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
