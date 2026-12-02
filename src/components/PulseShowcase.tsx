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
  if (count >= 4) return 'text-lg sm:text-xl';
  if (count === 3) return 'text-base sm:text-lg';
  if (count === 2) return 'text-sm sm:text-base';
  return 'text-sm';
}

function WordChip({ chip, layoutKey, faded }: { chip: Chip; layoutKey: string; faded?: boolean }) {
  return (
    <motion.span
      layout
      layoutId={layoutKey}
      initial={{ opacity: 0, scale: 0.6 }}
      animate={{ opacity: faded ? 0.55 : 1, scale: 1 }}
      transition={{ type: 'spring', stiffness: 220, damping: 26 }}
      className={`inline-flex items-baseline gap-1 px-2.5 py-0.5 rounded-full border font-normal leading-tight ${chipSize(
        chip.count
      )} ${
        chip.count > 1
          ? 'bg-[#14532D]/10 border-[#14532D]/30 text-[#14532D]'
          : 'bg-[#F8FAFC] border-[#E2E8F0] text-[#334155]'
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
      <section aria-label="Live Board Pulse" className="space-y-4">
        {/* Heading & controls */}
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#E2E8F0] pb-4">
          <div>
            <h2 className="font-display text-xl sm:text-2xl font-medium text-[#334155]">
              Live Board Pulse
            </h2>
            <p className="mt-1 text-sm font-mono tabular-nums text-[#64748B]">
              {state.submittedEx1Count} of {Math.max(state.memberCount, state.submittedEx1Count)}{' '}
              submitted
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex border border-[#E2E8F0] rounded-md overflow-hidden text-sm font-medium" role="tablist" aria-label="View">
              {(['all', 'one'] as const).map((v) => (
                <button
                  key={v}
                  type="button"
                  role="tab"
                  aria-selected={view === v}
                  onClick={() => setView(v)}
                  className={`px-3.5 py-2 min-h-[44px] whitespace-nowrap ${
                    view === v ? 'bg-[#334155] text-white' : 'bg-white text-[#475569] hover:text-[#334155]'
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
                  ? 'bg-white border border-[#CBD5E1] text-[#334155] hover:bg-[#F1F5F9]'
                  : 'bg-[#14532D] hover:bg-[#166534] text-white'
              }`}
            >
              <RefreshCw className={`w-4 h-4 ${isRunning ? 'animate-spin' : ''}`} />
              {isRunning ? 'Synthesizing…' : synthesis ? 'Re-synthesize' : 'Synthesize'}
            </button>
          </div>
        </div>

        {waitingOn.length > 0 && (
          <p className="text-xs text-[#64748B]">
            Waiting on: {waitingOn.map((m) => m.name).join(', ')}
          </p>
        )}

        {synthProgress.error && (
          <div
            role="alert"
            className="p-4 bg-[#FEF2F2] border border-[#FECACA] rounded-lg flex flex-wrap items-center justify-between gap-3 text-sm text-[#DC2626]"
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
                className="px-3 py-1.5 text-xs font-medium bg-[#DC2626] text-white rounded-md"
              >
                Retry
              </button>
            </span>
          </div>
        )}

        {view === 'all' ? (
          <div className="space-y-4">
            <p className="text-sm font-mono tabular-nums text-[#64748B]">
              {(state.ex1Pulse ?? []).reduce((n, m) => n + m.total_words, 0)} words · names hidden
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5 items-start">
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
                      <div className="flex flex-wrap gap-1">
                        {words.map((w) => (
                          <span
                            key={w.word}
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-xs font-normal leading-tight ${
                              w.count > 1
                                ? 'bg-[#14532D]/10 border-[#14532D]/30 text-[#14532D]'
                                : 'bg-[#F8FAFC] border-[#E2E8F0] text-[#334155]'
                            }`}
                          >
                            {w.word}
                            {w.count > 1 && <span className="font-mono text-[10px]">×{w.count}</span>}
                          </span>
                        ))}
                      </div>
                    )}
                  </section>
                );
              })}
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs text-[#64748B]">Green pills = said by more than one person (×count).</span>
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
                  ? 'bg-[#334155] text-white border-[#334155]'
                  : 'bg-white text-[#475569] border-[#E2E8F0] hover:text-[#334155]'
              }`}
            >
              {i + 1}. {p.name}
            </button>
          ))}
        </div>

        {/* Stage */}
        <div className="bg-white border border-[#E2E8F0] rounded-lg p-4 sm:p-5 space-y-4 ">
          <div className="flex flex-wrap items-baseline justify-between gap-3">
            <h3 className="font-display text-2xl sm:text-3xl font-medium text-[#334155]">
              {pillar.name}
            </h3>
            <span className="text-xs font-mono tabular-nums text-[#64748B]">
              {metric?.total_words ?? 0} words · {metric?.member_count ?? 0} members
            </span>
          </div>

          <LayoutGroup id={pillar.name}>
            {!isLanded || !groups ? (
              chips.length === 0 ? (
                <p className="py-6 text-center text-sm text-[#64748B]">
                  Words appear here as board members submit.
                </p>
              ) : (
                <div
                  className={`flex flex-wrap justify-center gap-2.5 sm:gap-3 py-3 ${
                    isRunning ? 'animate-pulse' : ''
                  }`}
                >
                  {chips.map((c) => (
                    <WordChip key={c.key} chip={c} layoutKey={layoutKey(c)} />
                  ))}
                </div>
              )
            ) : (
              <div className="space-y-4">
                {pillarSynth && pillarSynth.consensus_words.length > 0 && (
                  <motion.div
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.5 }}
                    className="text-center space-y-1"
                  >
                    <div className="text-xs font-semibold tracking-wide uppercase text-[#64748B]">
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
                      className="p-4 bg-[#F8FAFC] border-2 border-[#14532D]/25 rounded-lg space-y-3"
                    >
                      <div>
                        <div className="text-base sm:text-lg font-semibold text-[#334155]">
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
                    <div className="text-xs font-medium text-[#64748B]">Also mentioned</div>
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
                    className="grid grid-cols-1 md:grid-cols-2 gap-4 border-t border-[#E2E8F0] pt-3"
                  >
                    <div>
                      <div className="text-xs font-semibold text-[#64748B]">What this tells us</div>
                      <p className="mt-1.5 text-base leading-relaxed text-[#334155]">
                        {pillarSynth.what_this_tells_us}
                      </p>
                    </div>
                    <div>
                      <div className="text-xs font-semibold text-[#14532D]">Let's discuss</div>
                      <p className="mt-1.5 font-display text-lg italic leading-relaxed text-[#334155]">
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
            className="inline-flex items-center gap-1 px-4 py-2.5 min-h-[44px] text-sm font-medium text-[#475569] border border-[#E2E8F0] rounded-md bg-white hover:text-[#334155] disabled:opacity-40"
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
              className="inline-flex items-center gap-1 px-4 py-2.5 min-h-[44px] text-sm font-medium text-[#475569] border border-[#E2E8F0] rounded-md bg-white hover:text-[#334155]"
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
