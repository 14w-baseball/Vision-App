import { useState } from 'react';
import type { FormEvent } from 'react';
import { ThumbsUp, Trash2, RefreshCw, AlertCircle, Eye, EyeOff } from 'lucide-react';
import type { ClientWorkshopState, IdeaType, Member } from '../shared/types.ts';
import type { SynthesisProgressState } from '../hooks/useWorkshop.ts';

interface Exercise2ViewProps {
  state: ClientWorkshopState;
  currentMember: Member | null;
  isFacilitator: boolean;
  projectorMode: boolean;
  synthProgress: SynthesisProgressState;
  onAddIdea: (type: IdeaType, text: string) => Promise<{ ok: boolean; error?: string }>;
  onToggleVote: (ideaId: string) => Promise<{ ok: boolean; error?: string }>;
  onDeleteIdea: (ideaId: string) => Promise<{ ok: boolean; error?: string }>;
  onRunSynthesis2: () => Promise<{ ok: boolean; error?: string }>;
  onClearSynthError: () => void;
  onGoToExercise3: () => void;
}

const COLUMNS: Array<{
  type: IdeaType;
  title: string;
  subtitle: string;
  placeholder: string;
  accentText: string;
}> = [
  {
    type: 'start',
    title: 'Start',
    subtitle: 'New habits, programs, or standards to launch in 2027',
    placeholder: 'e.g. Preseason division coach clinics…',
    accentText: 'text-[#14532D]',
  },
  {
    type: 'stop',
    title: 'Stop',
    subtitle: 'Friction, outdated habits, or drains to drop completely',
    placeholder: 'e.g. Informal friend-stacking in drafts…',
    accentText: 'text-[#991B1B]',
  },
  {
    type: 'reimagine',
    title: 'Reimagine',
    subtitle: 'Existing traditions or workflows to redesign creatively',
    placeholder: 'e.g. Fall Ball as a development academy…',
    accentText: 'text-[#92400E]',
  },
];

export function Exercise2View({
  state,
  currentMember,
  isFacilitator,
  projectorMode,
  synthProgress,
  onAddIdea,
  onToggleVote,
  onDeleteIdea,
  onRunSynthesis2,
  onClearSynthError,
  onGoToExercise3,
}: Exercise2ViewProps) {
  const [drafts, setDrafts] = useState<Record<IdeaType, string>>({
    start: '',
    stop: '',
    reimagine: '',
  });
  const [postingCol, setPostingCol] = useState<IdeaType | null>(null);
  const [colError, setColError] = useState<string | null>(null);
  const [showAuthors, setShowAuthors] = useState(false);

  const isRunningSynth2 = synthProgress.stage === 2;

  const handlePost = async (e: FormEvent, type: IdeaType) => {
    e.preventDefault();
    setColError(null);
    const text = drafts[type].trim();
    if (text.length < 2) return;
    setPostingCol(type);
    const res = await onAddIdea(type, text);
    setPostingCol(null);
    if (!res.ok) {
      setColError(res.error ?? 'Could not post idea.');
      return;
    }
    setDrafts((prev) => ({ ...prev, [type]: '' }));
  };

  const canRevealAuthors = isFacilitator && !projectorMode && showAuthors && state.facilitatorData;

  return (
    <div className="space-y-10">
      {/* Header */}
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-[#E2DDD3] pb-6">
        <div className="space-y-2 max-w-2xl">
          <h1 className="font-display text-2xl sm:text-3xl font-medium text-[#1C1917]">
            Exercise 2. Start / Stop / Reimagine
          </h1>
          <p className="text-sm sm:text-base text-[#475569] leading-relaxed">
            Use the Exercise 1 themes below as your strategic lens. Post concrete actions and upvote
            the ideas that will move 14th Ward forward next year.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {isFacilitator && !projectorMode && (
            <button
              type="button"
              onClick={() => setShowAuthors((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[40px] rounded-md text-xs font-medium bg-white border border-[#D6D0C4] text-[#1C1917] hover:bg-[#F3EFE8] whitespace-nowrap"
            >
              {showAuthors ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
              {showAuthors ? 'Hide authors' : 'Show authors'}
            </button>
          )}
          {isFacilitator && (
            <button
              type="button"
              disabled={isRunningSynth2 || state.ideas.length === 0}
              onClick={onRunSynthesis2}
              className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] bg-[#14532D] hover:bg-[#166534] disabled:opacity-50 text-white text-sm font-medium rounded-md transition-colors whitespace-nowrap"
            >
              <RefreshCw className={`w-4 h-4 ${isRunningSynth2 ? 'animate-spin' : ''}`} />
              {isRunningSynth2
                ? 'Synthesizing…'
                : state.priorityCandidatesResult
                  ? 'Re-run Synthesis 2'
                  : 'Synthesize Priority Candidates'}
            </button>
          )}
        </div>
      </header>

      {/* Strategic Lens from Exercise 1 */}
      <section aria-label="Exercise 1 Strategic Lens" className="space-y-3">
        <div className="flex items-baseline justify-between gap-2">
          <h2 className="text-xs font-semibold tracking-wide text-[#6B655D]">
            STRATEGIC LENS FROM EXERCISE 1
          </h2>
          {state.synthesis1Shared && (
            <span className="text-xs font-mono tabular-nums text-[#6B655D]">
              {state.synthesis1Shared.pillars.length} pillars
            </span>
          )}
        </div>

        {!state.synthesis1Shared ? (
          <div className="p-4 bg-[#F3EFE8]/70 border border-[#E2DDD3] rounded-lg text-sm text-[#475569]">
            Exercise 1 consensus words and bridge questions will appear here automatically once
            Synthesis 1 is run. You can begin posting ideas anytime.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {state.synthesis1Shared.pillars.map((p) => (
              <div
                key={p.pillar_name}
                className="p-4 bg-[#F3EFE8]/60 border border-[#E2DDD3] rounded-lg space-y-1.5"
              >
                <div className="text-xs font-medium text-[#6B655D]">{p.pillar_name}</div>
                <div className="text-sm font-semibold text-[#14532D]">
                  {p.consensus_words.join(' · ')}
                </div>
                <p className="text-xs sm:text-sm italic text-[#1C1917] leading-snug pt-0.5">
                  “{p.bridge_question}”
                </p>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Synthesis 2 Progress & Error */}
      {isRunningSynth2 && (
        <div className="p-5 bg-[#F3EFE8] border border-[#D6D0C4] rounded-lg space-y-1.5">
          <div className="text-sm font-semibold text-[#1C1917]">
            Generating Strategic Priority Candidates…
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
              <p className="font-semibold">Priority candidate synthesis failed</p>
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
                onClick={onRunSynthesis2}
                className="px-3.5 py-2 text-xs font-medium bg-[#991B1B] text-white rounded-md"
              >
                Retry Synthesis 2
              </button>
            )}
          </div>
        </div>
      )}

      {colError && (
        <p role="alert" className="text-sm font-medium text-[#991B1B]">
          {colError}
        </p>
      )}

      {/* Three Columns: Start / Stop / Reimagine */}
      <section aria-label="Idea columns" className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        {COLUMNS.map((col) => {
          const colIdeas = state.ideas
            .filter((i) => i.type === col.type)
            .sort((a, b) => b.votes.length - a.votes.length);

          return (
            <div
              key={col.type}
              className="bg-white border border-[#E2DDD3] rounded-lg p-5 space-y-4"
            >
              <div className="border-b border-[#E2DDD3] pb-3">
                <div className="flex items-baseline justify-between gap-2">
                  <h2 className={`font-display text-xl font-medium ${col.accentText}`}>
                    {col.title}
                  </h2>
                  <span className="text-xs font-mono tabular-nums text-[#6B655D]">
                    {colIdeas.length} {colIdeas.length === 1 ? 'idea' : 'ideas'}
                  </span>
                </div>
                <p className="mt-1 text-xs text-[#6B655D]">{col.subtitle}</p>
              </div>

              {/* Quick Composer */}
              {!projectorMode && (
                <form onSubmit={(e) => handlePost(e, col.type)} className="space-y-2">
                  <textarea
                    rows={2}
                    maxLength={400}
                    disabled={!currentMember}
                    placeholder={
                      currentMember ? col.placeholder : 'Join on the Visioning page to post ideas'
                    }
                    value={drafts[col.type]}
                    onChange={(e) =>
                      setDrafts((prev) => ({ ...prev, [col.type]: e.target.value }))
                    }
                    className="w-full px-3 py-2 text-sm bg-[#FBF9F5] border border-[#D6D0C4] rounded-md text-[#1C1917] placeholder:text-[#9C958B] disabled:opacity-50 focus:outline-none focus:ring-2 focus:ring-[#14532D]"
                  />
                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={
                        !currentMember ||
                        drafts[col.type].trim().length < 2 ||
                        postingCol === col.type
                      }
                      className="px-3.5 py-2 min-h-[40px] bg-[#1C1917] hover:bg-[#334155] disabled:opacity-40 text-white text-xs font-medium rounded-md transition-colors whitespace-nowrap"
                    >
                      {postingCol === col.type ? 'Posting…' : `Add to ${col.title}`}
                    </button>
                  </div>
                </form>
              )}

              {/* Idea Cards */}
              {colIdeas.length === 0 ? (
                <p className="py-6 text-center text-xs text-[#6B655D]">
                  No {col.title.toLowerCase()} ideas posted yet.
                </p>
              ) : (
                <div className="divide-y divide-[#E2DDD3]">
                  {colIdeas.map((idea) => {
                    const hasVoted = Boolean(
                      currentMember && idea.votes.includes(currentMember.id)
                    );
                    const canDelete = Boolean(idea.isOwn || isFacilitator);
                    const authorMeta = canRevealAuthors
                      ? state.facilitatorData?.ideaAuthors[idea.id]
                      : null;

                    return (
                      <div key={idea.id} className="py-3.5 first:pt-1 last:pb-1 space-y-2.5">
                        <p className="text-sm leading-relaxed text-[#1C1917]">{idea.text}</p>
                        <div className="flex items-center justify-between gap-2">
                          <div className="text-xs text-[#6B655D] truncate">
                            {authorMeta
                              ? `${authorMeta.name} · ${authorMeta.role}`
                              : idea.isOwn
                                ? 'Your card'
                                : 'Board idea'}
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            {canDelete && !projectorMode && (
                              <button
                                type="button"
                                onClick={() => onDeleteIdea(idea.id)}
                                aria-label="Delete idea"
                                className="p-2 text-[#6B655D] hover:text-[#991B1B] rounded transition-colors"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}

                            <button
                              type="button"
                              disabled={!currentMember}
                              onClick={() => onToggleVote(idea.id)}
                              className={`inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] rounded-md text-xs font-mono tabular-nums font-medium border transition-colors ${
                                hasVoted
                                  ? 'bg-[#14532D] text-white border-[#14532D]'
                                  : 'bg-[#FBF9F5] text-[#1C1917] border-[#D6D0C4] hover:border-[#14532D]'
                              } disabled:opacity-50`}
                            >
                              <ThumbsUp className="w-3.5 h-3.5" />
                              {idea.votes.length}
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </section>

      {state.priorityCandidatesResult && (
        <div className="flex flex-wrap items-center justify-between gap-4 p-5 bg-[#F3EFE8] border border-[#E2DDD3] rounded-lg">
          <div className="text-sm text-[#1C1917]">
            <span className="font-semibold text-[#14532D]">
              {state.priorityCandidatesResult.candidates.length} Priority Candidates ready
            </span>{' '}
            for Exercise 3 voting.
          </div>
          <button
            type="button"
            onClick={onGoToExercise3}
            className="px-4 py-2.5 min-h-[44px] bg-[#14532D] hover:bg-[#166534] text-white text-sm font-medium rounded-md transition-colors whitespace-nowrap"
          >
            Go to Exercise 3: Top 2 Priorities →
          </button>
        </div>
      )}
    </div>
  );
}
