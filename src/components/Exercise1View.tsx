import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { Check } from 'lucide-react';
import { PulseShowcase } from './PulseShowcase.tsx';
import { useStoredDraft } from '../hooks/useDraft.ts';
import { EXERCISE_1_PROMPT, PERSONAL_MOMENT, WHATS_MISSING, wardUpRows } from '../shared/constants.ts';
import type { ClientWorkshopState, Member } from '../shared/types.ts';

interface Exercise1ViewProps {
  state: ClientWorkshopState;
  currentMember: Member | null;
  isFacilitator: boolean;
  projectorMode: boolean;
  onSubmitWords: (
    words: Record<string, [string, string, string]>
  ) => Promise<{ ok: boolean; error?: string }>;
  onGoToExercise2: () => void;
}

function buildEmptyWords(pillars: ClientWorkshopState['config']['pillars']) {
  const map: Record<string, [string, string, string]> = {};
  for (const p of pillars) {
    map[p.name] = ['', '', ''];
  }
  return map;
}

// Each box holds up to 8 words (a word or a short sentence). Typing a 9th word is blocked; a long paste keeps the first 8.
const MAX_WORDS_PER_BOX = 8;
function countWords(value: string): number {
  return value.trim().split(/\s+/).filter(Boolean).length;
}
function limitWords(previous: string, next: string): string {
  if (countWords(next) <= MAX_WORDS_PER_BOX) return next;
  if (countWords(previous) >= MAX_WORDS_PER_BOX) return previous;
  return next.trim().split(/\s+/).slice(0, MAX_WORDS_PER_BOX).join(' ');
}

export function Exercise1View({
  state,
  currentMember,
  isFacilitator,
  projectorMode,
  onSubmitWords,
  onGoToExercise2,
}: Exercise1ViewProps) {
  // Typed-but-not-submitted words are kept on this device, so leaving the tab doesn't wipe them.
  const draft = useStoredDraft<Record<string, [string, string, string]>>(
    currentMember ? `${currentMember.id}:wardup` : null
  );
  const [words, setWords] = useState<Record<string, [string, string, string]>>(() => ({
    ...buildEmptyWords(wardUpRows(state.config.pillars)),
    ...(draft.initial ?? {}),
  }));
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  // Sync local draft when config pillars or saved submission changes
  useEffect(() => {
    setWords((prev) => {
      const next: Record<string, [string, string, string]> = {};
      for (const p of wardUpRows(state.config.pillars)) {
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
      const key = PERSONAL_MOMENT.key;
      const moment = state.mySubmission?.words?.[key]?.[0] ?? prev[key]?.[0] ?? '';
      if (moment) next[key] = [moment, '', ''];
      return next;
    });
  }, [state.config.pillars, state.mySubmission]);

  const submittedNow = Boolean(state.mySubmission?.submitted);
  useEffect(() => {
    if (submittedNow) draft.clear();
    else draft.save(words);
  }, [words, submittedNow, draft]);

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
    } else {
      draft.clear();
    }
  };

  const submitted = Boolean(state.mySubmission?.submitted);

  return (
    <div className="space-y-5 sm:space-y-6">
      {/* Title, instructions, Vision and Mission read as one block */}
      <header className="space-y-3">
        <h1 className="font-display text-[22px] sm:text-3xl font-medium text-[#334155]">Ward Up!</h1>
        {(!submitted || isFacilitator) && !projectorMode && (
          <div className="border-l-4 border-[#14532D]/45 bg-white/70 rounded-r-lg py-3 pl-4 pr-4 space-y-4 max-w-3xl">
            <p className="text-sm sm:text-base font-normal leading-relaxed text-[#334155]">
              {EXERCISE_1_PROMPT.map((part, i) =>
                part.bold ? (
                  <strong key={i} className="font-semibold">
                    {part.text}
                  </strong>
                ) : (
                  <span key={i}>{part.text}</span>
                )
              )}
            </p>
            <section aria-label="Vision and Mission" className="space-y-4">
              {[
                { label: '14th Ward Vision', text: state.config.vision },
                { label: 'WARD UP!', text: 'Words and Actions Raise Dreams!' },
              ].map((item) => (
                <div key={item.label} className="space-y-1.5">
                  <h2 className="text-xs sm:text-sm font-medium text-[#DC2626]">
                    {item.label}
                  </h2>
                  <p className="text-sm sm:text-base font-normal leading-relaxed text-[#334155]">
                    {item.text}
                  </p>
                </div>
              ))}
            </section>
          </div>
        )}
      </header>

      {/* Once a member submits, they're done with this page. */}
      {submitted && !projectorMode && !isFacilitator && (
        <div className="p-4 sm:p-5 bg-white border border-[#E2E8F0] rounded-lg flex items-start gap-3">
          <Check className="w-6 h-6 mt-0.5 shrink-0 text-[#14532D]" />
          <div>
            <p className="font-display text-xl text-[#334155]">Your words are in. Thank you!</p>
            <p className="mt-1 text-sm text-[#475569]">
              Here’s what the board is saying so far. It updates as others submit, with no names.
            </p>
          </div>
        </div>
      )}

      {/* The facilitator screen runs the room; the facilitator takes part from their phone. */}
      {!submitted && !projectorMode && !isFacilitator && (
        <>

          <section aria-label="Enter your words per pillar" className="space-y-4">
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="bg-white border border-[#E2E8F0] rounded-lg overflow-hidden">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[#E2E8F0] bg-[#F1F5F9]/70 text-xs font-semibold text-[#475569]">
                      <th scope="col" className="py-2.5 px-4 sm:px-6 w-full md:w-[44%]">
                        Vision Pillar
                      </th>
                      <th scope="col" className="hidden md:table-cell py-2.5 px-6 w-[56%]">
                        Why It Matters—or Why Not
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E8F0]">
                    {wardUpRows(state.config.pillars).map((pillar, rowIdx) => {
                      const triplet = words[pillar.name] ?? ['', '', ''];
                      return (
                        <tr key={pillar.name} className="align-top md:align-middle">
                          <td className="block md:table-cell pt-3 pb-1.5 md:py-3 px-4 sm:px-6">
                            <div className="flex items-baseline gap-2">
                              <span className="font-mono text-xs tabular-nums text-[#64748B]">
                                0{rowIdx + 1}.
                              </span>
                              <span className="font-display text-base font-medium text-[#334155]">
                                {pillar.name}
                              </span>
                            </div>
                            {pillar.name === WHATS_MISSING.name && (
                              <p className="mt-0.5 pl-7 text-xs text-[#64748B]">{WHATS_MISSING.hint}</p>
                            )}
                          </td>
                          <td className="block md:table-cell pt-1.5 pb-3 md:py-3 px-4 sm:px-6">
                            <div className="grid grid-cols-3 gap-2 sm:gap-2.5">
                              {([0, 1, 2] as const).map((slot) => (
                                <input
                                  key={slot}
                                  type="text"
                                  maxLength={100}
                                  disabled={!currentMember}
                                  aria-label={`${pillar.name} word ${slot + 1}`}
                                  value={triplet[slot]}
                                  onChange={(e) =>
                                    handleWordChange(pillar.name, slot, limitWords(triplet[slot], e.target.value))
                                  }
                                  className="w-full min-w-0 min-h-[44px] px-2.5 sm:px-3 py-2 text-sm bg-[#F8FAFC] border border-[#CBD5E1] rounded-md text-[#334155] placeholder:text-[#94A3B8] disabled:opacity-50 focus:outline-none focus:ring-2 focus:ring-[#14532D] focus:border-[#14532D]"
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

              {/* Optional: personal moments, a short paragraph in its own wider box right above Submit */}
              <div className="bg-white border border-[#E2E8F0] rounded-lg px-4 sm:px-6 py-3.5 space-y-2">
                <label htmlFor="personal-moment" className="block">
                  <span className="font-display text-base font-medium text-[#334155]">{PERSONAL_MOMENT.title}</span>{' '}
                  <span className="text-sm text-[#64748B]">(optional)</span>
                  <span className="block mt-0.5 text-sm text-[#475569]">{PERSONAL_MOMENT.prompt}</span>
                </label>
                <textarea
                  id="personal-moment"
                  rows={4}
                  maxLength={PERSONAL_MOMENT.maxChars}
                  disabled={!currentMember}
                  value={words[PERSONAL_MOMENT.key]?.[0] ?? ''}
                  onChange={(e) =>
                    setWords((prev) => ({ ...prev, [PERSONAL_MOMENT.key]: [e.target.value, '', ''] }))
                  }
                  className="w-full min-w-0 px-3 py-2 text-sm bg-[#F8FAFC] border border-[#CBD5E1] rounded-md text-[#334155] resize-y disabled:opacity-50 focus:outline-none focus:ring-2 focus:ring-[#14532D] focus:border-[#14532D]"
                />
              </div>

              {submitError && (
                <p role="alert" className="text-sm font-medium text-[#DC2626]">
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

      {/* Members who have submitted see the same anonymous word wall, read-only */}
      {submitted && !projectorMode && !isFacilitator && state.ex1Pulse && (
        <PulseShowcase state={state} projectorMode={projectorMode} onGoToExercise2={onGoToExercise2} memberView />
      )}

      {/* Facilitator showcase: every word, as typed, for the whole board */}
      {isFacilitator && (
        <PulseShowcase
          state={state}
          projectorMode={projectorMode}
          onGoToExercise2={onGoToExercise2}
        />
      )}
    </div>
  );
}
