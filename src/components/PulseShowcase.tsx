import { useEffect, useMemo, useState } from 'react';
import { LayoutGroup, MotionConfig, motion } from 'motion/react';
import { AlertCircle, ChevronLeft, ChevronRight, RefreshCw, Sparkles } from 'lucide-react';
import { normalizeWord } from '../shared/constants.ts';
import type { ClientWorkshopState } from '../shared/types.ts';
import type { SynthesisProgressState } from '../hooks/useWorkshop.ts';

interface PulseShowcaseProps {
  state: ClientWorkshopState;
  projectorMode: boolean;
  synthProgress: SynthesisProgressState;
  onRunSynthesis1: () => Promise<{ ok: boolean; error?: string }>;
  onClearSynthError: () => void;
  onGoToExercise2: () => void;
}

interface Chip {
  key: string;
  word: string;
  count: number;
}

function chipSize(count: number): string {
  if (count >= 4) return 'text-2xl sm:text-3xl';
  if (count === 3) return 'text-xl sm:text-2xl';
  if (count === 2) return 'text-lg sm:text-xl';
  return 'text-base sm:text-lg';
}

function WordChip({ chip, layoutKey, faded }: { chip: Chip; layoutKey: string; faded?: boolean }) {
  return (
    <motion.span
      layout
      layoutId={layoutKey}
      initial={{ opacity: 0, scale: 0.6 }}
      animate={{ opacity: faded ? 0.55 : 1, scale: 1 }}
      transition={{ type: 'spring', stiffness: 220, damping: 26 }}
      className={`inline-flex items-baseline gap-1 px-3 py-1 rounded-full border font-display ${chipSize(
        chip.count
      )} ${
        chip.count > 1
          ? 'bg-[#14532D]/10 border-[#14532D]/30 text-[#14532D] font-semibold'
          : 'bg-white border-[#E2DDD3] text-[#1C1917]'
      }`}
    >
      {chip.word}
      {chip.count > 1 && (
        <span className="text-xs font-mono tabular-nums text-[#14532D]/80">×{chip.count}</span>
      )}
    </motion.span>
  );
}

export function PulseShowcase({
  state,
  projectorMode,
  synthProgress,
  onRunSynthesis1,
  onClearSynthError,
  onGoToExercise2,
}: PulseShowcaseProps) {
  const pillars = state.config.pillars;
  const [pillarIdx, setPillarIdx] = useState(0);
  // Opening view: every pillar's words on one screen; then one pillar at a time
  const [view, setView] = useState<'all' | 'one'>('all');
  // Which pillars have had their words "landed" into the top 3 themes
  const [landed, setLanded] = useState<Record<string, boolean>>({});

  const synthesis = state.synthesis1Shared;
  const isRunning = synthProgress.stage === 1;

  // A fresh synthesis starts every pillar back at the live word cloud.
  useEffect(() => {
    setLanded({});
  }, [synthesis?.generatedAt]);

  useEffect(() => {
    if (pillarIdx >= pillars.length) setPillarIdx(0);
  }, [pillarIdx, pillars.length]);

  const pillar = pillars[Math.min(pillarIdx, pillars.length - 1)];
  const metric = state.ex1Pulse?.find((m) => m.pillar === pillar?.name);
  const pillarSynth = synthesis?.pillars.find((p) => p.pillar_name === pillar?.name) ?? null;
  const isLanded = Boolean(pillar && landed[pillar.name] && pillarSynth);

  const chips: Chip[] = useMemo(
    () =>
      (metric?.word_frequency ?? []).map((wf) => ({
        key: normalizeWord(wf.word),
        word: wf.word,
        count: wf.count,
      })),
    [metric]
  );

  // Sort every word into one of the top 3 themes, or "also mentioned".
  const groups = useMemo(() => {
    if (!pillarSynth) return null;
    const byKey = new Map(chips.map((c) => [c.key, c]));
    const placed = new Set<string>();
    const clusters = pillarSynth.clusters.slice(0, 3).map((cluster) => {
      const clusterChips: Chip[] = [];
      for (const r of cluster.receipts) {
        const key = normalizeWord(r.word);
        if (!key || placed.has(key)) continue;
        placed.add(key);
        clusterChips.push(byKey.get(key) ?? { key, word: r.word, count: 1 });
      }
      return { cluster, chips: clusterChips };
    });
    const rest = chips.filter((c) => !placed.has(c.key));
    return { clusters, rest };
  }, [chips, pillarSynth]);

  const waitingOn =
    !projectorMode && state.facilitatorData
      ? state.facilitatorData.members.filter(
          (m) => !state.facilitatorData!.submittedMemberIds.includes(m.id)
        )
      : [];

  if (!pillar) return null;
  const layoutKey = (c: Chip) => `${pillar.name}::${c.key}`;
  const isLast = pillarIdx === pillars.length - 1;

  return (
    <MotionConfig reducedMotion="user">
      <section aria-label="Live Board Pulse" className="space-y-6">
        {/* Heading & controls */}
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#E2DDD3] pb-4">
          <div>
            <h2 className="font-display text-2xl sm:text-3xl font-medium text-[#1C1917]">
              Live Board Pulse
            </h2>
            <p className="mt-1 text-sm font-mono tabular-nums text-[#6B655D]">
              {state.submittedEx1Count} of {Math.max(state.memberCount, state.submittedEx1Count)}{' '}
              submitted
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex border border-[#E2DDD3] rounded-md overflow-hidden text-sm font-medium" role="tablist" aria-label="View">
              {(['all', 'one'] as const).map((v) => (
                <button
                  key={v}
                  type="button"
                  role="tab"
                  aria-selected={view === v}
                  onClick={() => setView(v)}
                  className={`px-3.5 py-2 min-h-[44px] whitespace-nowrap ${
                    view === v ? 'bg-[#1C1917] text-white' : 'bg-white text-[#475569] hover:text-[#1C1917]'
                  }`}
                >
                  {v === 'all' ? 'All pillars' : 'One pillar at a time'}
                </button>
              ))}
            </div>
            {view === 'one' && pillarSynth && !isRunning && (
              <button
                type="button"
                onClick={() => setLanded((prev) => ({ ...prev, [pillar.name]: !isLanded }))}
                className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] bg-[#14532D] hover:bg-[#166534] text-white text-sm font-medium rounded-md transition-colors whitespace-nowrap"
              >
                <Sparkles className="w-4 h-4" />
                {isLanded ? 'Show all words' : 'Land the top 3'}
              </button>
            )}
            <button
              type="button"
              disabled={isRunning || state.submittedEx1Count === 0}
              onClick={onRunSynthesis1}
              className={`inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] text-sm font-medium rounded-md transition-colors whitespace-nowrap disabled:opacity-50 ${
                synthesis
                  ? 'bg-white border border-[#D6D0C4] text-[#1C1917] hover:bg-[#F3EFE8]'
                  : 'bg-[#14532D] hover:bg-[#166534] text-white'
              }`}
            >
              <RefreshCw className={`w-4 h-4 ${isRunning ? 'animate-spin' : ''}`} />
              {isRunning ? 'Synthesizing…' : synthesis ? 'Re-synthesize' : 'Synthesize'}
            </button>
          </div>
        </div>

        {waitingOn.length > 0 && (
          <p className="text-xs text-[#6B655D]">
            Waiting on: {waitingOn.map((m) => m.name).join(', ')}
          </p>
        )}

        {synthProgress.error && (
          <div
            role="alert"
            className="p-4 bg-[#FEF2F2] border border-[#FECACA] rounded-lg flex flex-wrap items-center justify-between gap-3 text-sm text-[#991B1B]"
          >
            <span className="inline-flex items-start gap-2">
              <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
              {synthProgress.error}
            </span>
            <span className="flex items-center gap-2">
              <button type="button" onClick={onClearSynthError} className="text-xs hover:underline">
                Dismiss
              </button>
              <button
                type="button"
                onClick={onRunSynthesis1}
                className="px-3 py-1.5 text-xs font-medium bg-[#991B1B] text-white rounded-md"
              >
                Retry
              </button>
            </span>
          </div>
        )}

        {view === 'all' ? (
          <div className="space-y-4">
            <p className="text-sm font-mono tabular-nums text-[#6B655D]">
              {(state.ex1Pulse ?? []).reduce((n, m) => n + m.total_words, 0)} words · names hidden
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5 items-stretch">
              {pillars.map((p) => {
                const m = state.ex1Pulse?.find((x) => x.pillar === p.name);
                const words = [...(m?.word_frequency ?? [])].sort((a, b) => b.count - a.count);
                return (
                  <section key={p.name} className="bg-white border border-[#E2DDD3] rounded-lg p-4">
                    <h3 className="font-display text-base font-semibold leading-snug text-[#1C1917] min-h-[2.6em]">{p.name}</h3>
                    <div className="mt-1 mb-3 pb-2.5 border-b border-[#E2DDD3] text-xs font-mono text-[#6B655D]">
                      {m?.total_words ?? 0} words
                    </div>
                    {words.length === 0 ? (
                      <p className="text-xs text-[#6B655D]">Words appear as members submit.</p>
                    ) : (
                      <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1.5">
                        {words.map((w) => (
                          <span
                            key={w.word}
                            className={`font-display leading-tight ${
                              w.count > 1 ? 'text-[#14532D] font-semibold' : 'text-[#1C1917]'
                            } ${w.count >= 4 ? 'text-2xl' : w.count === 3 ? 'text-xl' : w.count === 2 ? 'text-lg' : 'text-[15px]'}`}
                          >
                            {w.word}
                            {w.count > 1 && <span className="ml-0.5 font-mono text-[11px] font-normal">×{w.count}</span>}
                          </span>
                        ))}
                      </div>
                    )}
                  </section>
                );
              })}
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs text-[#6B655D]">Bigger, green words = said by more than one person (×count).</span>
              <button
                type="button"
                onClick={() => {
                  setPillarIdx(0);
                  setView('one');
                }}
                className="px-4 py-2.5 min-h-[44px] bg-[#14532D] hover:bg-[#166534] text-white text-sm font-medium rounded-md"
              >
                Start with {pillars[0]?.name} →
              </button>
            </div>
          </div>
        ) : (
        <>
        {/* Pillar stepper */}
        <div className="flex flex-wrap gap-2" role="tablist" aria-label="Pillars">
          {pillars.map((p, i) => (
            <button
              key={p.name}
              type="button"
              role="tab"
              aria-selected={i === pillarIdx}
              onClick={() => setPillarIdx(i)}
              className={`px-3 py-1.5 rounded-full text-xs sm:text-sm font-medium border transition-colors ${
                i === pillarIdx
                  ? 'bg-[#1C1917] text-white border-[#1C1917]'
                  : 'bg-white text-[#475569] border-[#E2DDD3] hover:text-[#1C1917]'
              }`}
            >
              {i + 1}. {p.name}
            </button>
          ))}
        </div>

        {/* Stage */}
        <div className="bg-white border border-[#E2DDD3] rounded-lg p-5 sm:p-8 space-y-6 min-h-[320px]">
          <div className="flex flex-wrap items-baseline justify-between gap-3">
            <h3 className="font-display text-2xl sm:text-3xl font-medium text-[#1C1917]">
              {pillar.name}
            </h3>
            <span className="text-xs font-mono tabular-nums text-[#6B655D]">
              {metric?.total_words ?? 0} words · {metric?.member_count ?? 0} members
            </span>
          </div>

          <LayoutGroup id={pillar.name}>
            {!isLanded || !groups ? (
              chips.length === 0 ? (
                <p className="py-12 text-center text-sm text-[#6B655D]">
                  Words appear here as board members submit.
                </p>
              ) : (
                <div
                  className={`flex flex-wrap justify-center gap-2.5 sm:gap-3 py-6 ${
                    isRunning ? 'animate-pulse' : ''
                  }`}
                >
                  {chips.map((c) => (
                    <WordChip key={c.key} chip={c} layoutKey={layoutKey(c)} />
                  ))}
                </div>
              )
            ) : (
              <div className="space-y-6">
                {pillarSynth && pillarSynth.consensus_words.length > 0 && (
                  <motion.div
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.5 }}
                    className="text-center space-y-1"
                  >
                    <div className="text-xs font-semibold tracking-wide uppercase text-[#6B655D]">
                      Everything we said
                    </div>
                    <p className="font-display text-2xl sm:text-4xl font-semibold text-[#14532D]">
                      {pillarSynth.consensus_words.join(' · ')}
                    </p>
                  </motion.div>
                )}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {groups.clusters.map(({ cluster, chips: cChips }, i) => (
                    <div
                      key={`${cluster.cluster_label}-${i}`}
                      className="p-4 bg-[#FBF9F5] border-2 border-[#14532D]/25 rounded-lg space-y-3"
                    >
                      <div>
                        <div className="text-base sm:text-lg font-semibold text-[#1C1917]">
                          {cluster.cluster_label}
                        </div>
                        <div className="text-xs font-mono tabular-nums text-[#14532D]">
                          {cluster.unique_member_count} of {pillarSynth!.member_count} members
                        </div>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {cChips.map((c) => (
                          <WordChip key={c.key} chip={c} layoutKey={layoutKey(c)} />
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
                {groups.rest.length > 0 && (
                  <div className="space-y-2">
                    <div className="text-xs font-medium text-[#6B655D]">Also mentioned</div>
                    <div className="flex flex-wrap gap-2">
                      {groups.rest.map((c) => (
                        <WordChip key={c.key} chip={c} layoutKey={layoutKey(c)} faded />
                      ))}
                    </div>
                  </div>
                )}
                {pillarSynth && (
                  <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ delay: 0.9 }}
                    className="grid grid-cols-1 md:grid-cols-2 gap-6 border-t border-[#E2DDD3] pt-5"
                  >
                    <div>
                      <div className="text-xs font-semibold text-[#6B655D]">What this tells us</div>
                      <p className="mt-1.5 text-base leading-relaxed text-[#1C1917]">
                        {pillarSynth.what_this_tells_us}
                      </p>
                    </div>
                    <div>
                      <div className="text-xs font-semibold text-[#14532D]">Let's discuss</div>
                      <p className="mt-1.5 font-display text-lg italic leading-relaxed text-[#1C1917]">
                        “{pillarSynth.bridge_question}”
                      </p>
                    </div>
                  </motion.div>
                )}
              </div>
            )}
          </LayoutGroup>
        </div>

        {/* Pillar navigation */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            disabled={pillarIdx === 0}
            onClick={() => setPillarIdx((i) => Math.max(0, i - 1))}
            className="inline-flex items-center gap-1 px-4 py-2.5 min-h-[44px] text-sm font-medium text-[#475569] border border-[#E2DDD3] rounded-md bg-white hover:text-[#1C1917] disabled:opacity-40"
          >
            <ChevronLeft className="w-4 h-4" /> Previous pillar
          </button>
          {isLast ? (
            <button
              type="button"
              onClick={onGoToExercise2}
              className="px-5 py-2.5 min-h-[44px] bg-[#14532D] hover:bg-[#166534] text-white text-sm font-medium rounded-md"
            >
              Continue to Ideas →
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setPillarIdx((i) => Math.min(pillars.length - 1, i + 1))}
              className="inline-flex items-center gap-1 px-4 py-2.5 min-h-[44px] text-sm font-medium text-[#475569] border border-[#E2DDD3] rounded-md bg-white hover:text-[#1C1917]"
            >
              Next pillar <ChevronRight className="w-4 h-4" />
            </button>
          )}
        </div>
        </>
        )}
      </section>
    </MotionConfig>
  );
}
