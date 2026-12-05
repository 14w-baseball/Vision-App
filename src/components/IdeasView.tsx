import { useEffect, useRef, useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import { Check } from 'lucide-react';
import { RTB_CARDS_PER_TYPE, RTB_MAX_CHARS, RTB_META, displayPart1, emptyPicks } from '../shared/rtb.ts';
import type { RtbColumn, RtbLiveCard, RtbPhase, RtbPicks, RtbResultCard, RtbType, RtbVoteCard } from '../shared/rtb.ts';
import { LayoutGroup, motion } from 'motion/react';
import { useStoredDraft } from '../hooks/useDraft.ts';
import type { ClientWorkshopState, Member } from '../shared/types.ts';

type ActionResult = Promise<{ ok: boolean; error?: string }>;

interface IdeasViewProps {
  state: ClientWorkshopState;
  currentMember: Member | null;
  isFacilitator: boolean;
  projectorMode: boolean;
  onSaveCard: (type: RtbType, position: number, part1: string, part2: string) => ActionResult;
  onRemoveCard: (type: RtbType, position: number) => ActionResult;
  onSetDone: (done: boolean) => ActionResult;
  onSubmitVote: (picks: RtbPicks) => ActionResult;
  onSetPhase: (phase: RtbPhase) => ActionResult;
  onGoToPriorities: () => void;
}

const COLUMNS: Array<{
  id: RtbColumn;
  emoji: string;
  name: string;
  question: string;
  types: RtbType[];
  head: string;
  ink: string;
}> = [
  {
    id: 'rose',
    emoji: '🌹',
    name: 'Rose',
    question: 'What’s working well that we must protect and not lose?',
    types: ['rose'],
    head: 'bg-[#F1F5F9]/70',
    ink: 'text-[#E11D48]',
  },
  {
    id: 'thorn',
    emoji: '🌵',
    name: 'Thorn',
    question: 'What’s draining energy or no longer serving us?',
    types: ['thorn_fix', 'thorn_stop'],
    head: 'bg-[#F1F5F9]/70',
    ink: 'text-[#D97706]',
  },
  {
    id: 'bud',
    emoji: '🌱',
    name: 'Bud',
    question: 'What new idea could bloom into something big for 14th Ward?',
    types: ['bud'],
    head: 'bg-[#F1F5F9]/70',
    ink: 'text-[#059669]',
  },
];

const PHASE_LABEL: Record<RtbPhase, string> = {
  post: 'Step 1 of 3 · Post your ideas',
  vote: 'Step 2 of 3 · Voting is open',
  results: 'Step 3 of 3 · Results',
};

const primaryBtn =
  'px-4 py-2.5 min-h-[44px] bg-[#14532D] hover:bg-[#166534] disabled:opacity-50 text-white text-sm font-medium rounded-md transition-colors whitespace-nowrap';
const ghostBtn =
  'px-4 py-2.5 min-h-[44px] bg-white border border-[#CBD5E1] hover:bg-[#F1F5F9] disabled:opacity-50 text-[#334155] text-sm font-medium rounded-md transition-colors whitespace-nowrap';

/** "I want to fix <b>rainouts</b> by <b>one calendar</b>" */
export function CardSentence({ type, part1, part2 }: { type: RtbType; part1: string; part2: string }) {
  const meta = RTB_META[type];
  return (
    <>
      {meta.starter} <strong className="font-semibold">{displayPart1(type, part1)}</strong>
      {meta.connector && part2 ? (
        <>
          {' '}
          {meta.connector} <strong className="font-semibold">{part2}</strong>
        </>
      ) : null}
    </>
  );
}

export function TypeTag({ type }: { type: RtbType }) {
  const tag = RTB_META[type].tag;
  if (!tag) return null;
  return (
    <span
      className={`mr-1.5 align-[1px] text-[10px] font-bold tracking-wide px-1.5 py-0.5 rounded ${
        tag === 'STOP' ? 'bg-[#FEE2E2] text-[#DC2626]' : 'bg-[#FEF3C7] text-[#D97706]'
      }`}
    >
      {tag}
    </span>
  );
}

function ColumnShell({ col, aside, children }: { col: (typeof COLUMNS)[number]; aside?: ReactNode; children: ReactNode }) {
  return (
    <section className="bg-white border border-[#E2E8F0] rounded-lg overflow-hidden">
      <div className={`${col.head} px-4 py-3.5 border-b border-[#E2E8F0]`}>
        <div className="flex items-baseline justify-between gap-2">
          <h2 className={`text-lg font-semibold ${col.ink}`}>
            {col.emoji} {col.name}
          </h2>
          {aside && <span className="text-xs font-mono tabular-nums text-[#64748B]">{aside}</span>}
        </div>
        <p className="mt-1 text-[13px] sm:text-sm text-[#475569] leading-snug">{col.question}</p>
      </div>
      <div className="p-3.5 space-y-3">{children}</div>
    </section>
  );
}

function CardForm({
  type,
  position,
  saved,
  disabled,
  memberId,
  onSave,
  onRemove,
}: {
  type: RtbType;
  position: number;
  saved: { part1: string; part2: string } | undefined;
  disabled: boolean;
  memberId: string | null;
  onSave: IdeasViewProps['onSaveCard'];
  onRemove: IdeasViewProps['onRemoveCard'];
}) {
  const meta = RTB_META[type];
  // An unposted card (or unsaved edit) is kept on this device, so leaving the tab doesn't wipe it.
  const draft = useStoredDraft<{ part1: string; part2: string }>(
    memberId ? `${memberId}:card:${type}${position ? `:${position}` : ''}` : null
  );
  const [part1, setPart1] = useState(draft.initial?.part1 ?? saved?.part1 ?? '');
  const [part2, setPart2] = useState(draft.initial?.part2 ?? saved?.part2 ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // When the posted card changes (after Post / Update / Delete), show it. Skip the first run so a draft wins on open.
  const firstSync = useRef(true);
  useEffect(() => {
    if (firstSync.current) {
      firstSync.current = false;
      return;
    }
    setPart1(saved?.part1 ?? '');
    setPart2(saved?.part2 ?? '');
  }, [saved?.part1, saved?.part2]);

  const dirty = (saved?.part1 ?? '') !== part1.trim() || (saved?.part2 ?? '') !== part2.trim();

  useEffect(() => {
    if (dirty) draft.save({ part1, part2 });
    else draft.clear();
  }, [part1, part2, dirty, draft]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const res = await onSave(type, position, part1, part2);
    setBusy(false);
    if (!res.ok) setError(res.error ?? 'Could not save your card.');
  };

  const remove = async () => {
    setBusy(true);
    setError(null);
    const res = await onRemove(type, position);
    setBusy(false);
    if (!res.ok) setError(res.error ?? 'Could not delete your card.');
  };

  const field =
    'w-full min-w-0 min-h-[44px] px-3 py-2 text-sm bg-[#F8FAFC] border border-[#CBD5E1] rounded-md text-[#334155] placeholder:text-[#94A3B8] disabled:opacity-50 focus:outline-none focus:ring-2 focus:ring-[#14532D] focus:border-[#14532D]';
  const label = 'block text-[13px] sm:text-sm font-semibold text-[#334155]';
  const id = `card-${type}-${position}`;
  const nth = position ? ` (${position + 1})` : '';
  const postButton = (
    <button
      type="submit"
      disabled={disabled || busy || (saved !== undefined && !dirty)}
      className="shrink-0 px-3.5 min-h-[44px] bg-[#14532D] hover:bg-[#166534] disabled:opacity-50 text-white text-xs font-semibold rounded-md"
    >
      {busy ? 'Saving…' : saved ? 'Update' : 'Post'}
    </button>
  );
  const firstInput = (
    <input
      id={`${id}-1`}
      type="text"
      maxLength={RTB_MAX_CHARS}
      value={part1}
      disabled={disabled || busy}
      onChange={(e) => setPart1(e.target.value)}
      aria-label={`${meta.starter}${nth}`}
      className={field}
    />
  );

  // One flat block per card: label row (with Posted / Delete), the box(es), Post beside the last box.
  return (
    <form
      onSubmit={submit}
      className="space-y-1.5 border-t border-[#E2E8F0] pt-3 first:border-t-0 first:pt-0"
    >
      <div className="flex items-baseline justify-between gap-2">
        <label htmlFor={`${id}-1`} className={label}>
          <span className="mr-1.5 font-mono text-xs font-normal tabular-nums text-[#64748B]">{position + 1}.</span>
          {meta.starter}…
        </label>
        {saved && (
          <span className="flex items-center gap-2 text-xs">
            {!dirty && (
              <span className="inline-flex items-center gap-1 font-medium text-[#14532D]">
                <Check className="w-3.5 h-3.5" /> Posted
              </span>
            )}
            <button
              type="button"
              onClick={remove}
              disabled={disabled || busy}
              className="font-medium text-[#64748B] hover:text-[#DC2626]"
            >
              Delete
            </button>
          </span>
        )}
      </div>
      {meta.connector ? (
        <>
          {firstInput}
          <label htmlFor={`${id}-2`} className={`${label} pt-1`}>
            {meta.connector}…
          </label>
          <div className="flex gap-2">
            <input
              id={`${id}-2`}
              type="text"
              maxLength={RTB_MAX_CHARS}
              value={part2}
              disabled={disabled || busy}
              onChange={(e) => setPart2(e.target.value)}
              aria-label={`${meta.starter} … ${meta.connector}${nth}`}
              className={field}
            />
            {postButton}
          </div>
        </>
      ) : (
        <div className="flex gap-2">
          {firstInput}
          {postButton}
        </div>
      )}
      {error && (
        <p role="alert" className="text-xs font-medium text-[#DC2626]">
          {error}
        </p>
      )}
    </form>
  );
}

function PostBoard({
  state,
  disabled,
  onSaveCard,
  onRemoveCard,
  onSetDone,
}: {
  state: ClientWorkshopState;
  disabled: boolean;
  onSaveCard: IdeasViewProps['onSaveCard'];
  onRemoveCard: IdeasViewProps['onRemoveCard'];
  onSetDone: IdeasViewProps['onSetDone'];
}) {
  const rtb = state.rtb;
  const savedOf = (type: RtbType, position: number) =>
    rtb.myCards.find((c) => c.type === type && c.position === position);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const toggleDone = async () => {
    setBusy(true);
    setError(null);
    const res = await onSetDone(!rtb.myDone);
    setBusy(false);
    if (!res.ok) setError(res.error ?? 'Could not update.');
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-start">
        {COLUMNS.map((col) => (
          <ColumnShell key={col.id} col={col}>
            {col.types.flatMap((type) =>
              Array.from({ length: RTB_CARDS_PER_TYPE }, (_, position) => (
              <CardForm
                key={`${type}-${position}`}
                type={type}
                position={position}
                saved={savedOf(type, position)}
                disabled={disabled}
                memberId={state.viewer?.member?.id ?? null}
                onSave={onSaveCard}
                onRemove={onRemoveCard}
              />
              ))
            )}
          </ColumnShell>
        ))}
      </div>
      <div className="flex flex-wrap items-center justify-end gap-3">
        {error && (
          <p role="alert" className="text-sm font-medium text-[#DC2626]">
            {error}
          </p>
        )}
        <span className="text-xs text-[#64748B]">
          {rtb.myDone ? 'Marked done. You can still edit until voting opens.' : 'Your cards go on the shared board without your name.'}
        </span>
        <button
          type="button"
          onClick={toggleDone}
          disabled={disabled || busy || (rtb.myCards.length === 0 && !rtb.myDone)}
          className={rtb.myDone ? ghostBtn : primaryBtn}
        >
          {rtb.myDone ? 'Keep editing' : 'I’m done posting'}
        </button>
      </div>
    </div>
  );
}

function VoteList({
  type,
  cards,
  picks,
  onToggle,
}: {
  type: RtbType;
  cards: RtbVoteCard[];
  picks: RtbPicks;
  onToggle: (type: RtbType, id: string) => void;
}) {
  const meta = RTB_META[type];
  const picked = picks[type];
  const full = picked.length >= meta.picks;
  return (
    <div className="space-y-2">
      {cards.length === 0 && <p className="text-xs text-[#64748B] px-1">No cards here.</p>}
      {cards.map((card) => {
        const on = picked.includes(card.id);
        const blocked = !on && full && meta.picks > 1;
        return (
          <button
            key={card.id}
            type="button"
            onClick={() => !blocked && onToggle(type, card.id)}
            aria-pressed={on}
            className={`w-full text-left flex gap-3 items-start p-3 rounded-lg border-[1.5px] transition-colors ${
              on
                ? 'border-[#14532D] bg-[#ECFDF5]'
                : blocked
                    ? 'border-[#E2E8F0] bg-white opacity-60'
                    : 'border-[#E2E8F0] bg-white hover:border-[#94A3B8]'
            }`}
          >
            <span
              className={`mt-0.5 w-6 h-6 shrink-0 rounded-md border-2 flex items-center justify-center ${
                on ? 'bg-[#14532D] border-[#14532D] text-white' : 'border-[#CBD5E1]'
              }`}
            >
              {on && <Check className="w-4 h-4" />}
            </span>
            <span className="min-w-0 text-sm leading-snug text-[#334155] [overflow-wrap:anywhere]">
              <TypeTag type={type} />
              <CardSentence type={card.type} part1={card.part1} part2={card.part2} />
              {card.isOwn && <span className="block text-[11px] text-[#64748B] mt-0.5">Your card</span>}
            </span>
          </button>
        );
      })}
    </div>
  );
}

/**
 * Facilitator's live board, no names. While posting: every card as it arrives, laid out the way voting will show it.
 * While voting: each card carries its running count and slides up or down as votes come in.
 */
function LiveBoard({ cards, votedCount, total }: { cards: RtbLiveCard[]; votedCount?: number; total?: number }) {
  const voting = cards.some((c) => c.votes !== undefined);
  const ofType = (type: RtbType) => cards.filter((c) => c.type === type);
  const card = (c: RtbLiveCard) => (
    <motion.div
      key={c.id}
      layout
      transition={{ type: 'spring', stiffness: 260, damping: 30 }}
      className={`p-3 rounded-lg border-[1.5px] bg-white text-sm leading-snug text-[#334155] flex items-start gap-3 ${
        voting && (c.votes ?? 0) > 0 ? 'border-[#14532D]/30' : 'border-[#E2E8F0]'
      }`}
    >
      <span className="flex-1 min-w-0 [overflow-wrap:anywhere]">
        <TypeTag type={c.type} />
        <CardSentence type={c.type} part1={c.part1} part2={c.part2} />
      </span>
      {voting && (
        <motion.span
          key={c.votes}
          initial={{ scale: 1.4 }}
          animate={{ scale: 1 }}
          className={`shrink-0 min-w-[2rem] text-center px-2 py-0.5 rounded-full text-xs font-mono tabular-nums ${
            (c.votes ?? 0) > 0 ? 'bg-[#14532D] text-white' : 'bg-[#F1F5F9] text-[#94A3B8]'
          }`}
        >
          {c.votes}
        </motion.span>
      )}
    </motion.div>
  );
  return (
    <section aria-label="Live board" className="space-y-2">
      <p className="text-sm font-mono tabular-nums text-[#64748B]">
        {voting
          ? `Live votes · ${votedCount ?? 0} of ${total ?? 0} voted · names hidden`
          : `Live board · ${cards.length} ${cards.length === 1 ? 'card' : 'cards'} · names hidden`}
      </p>
      <LayoutGroup>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-start">
          {COLUMNS.map((col) => {
            const colCards = col.types.flatMap((t) => ofType(t));
            const n = colCards.length;
            const votes = colCards.reduce((sum, c) => sum + (c.votes ?? 0), 0);
            return (
              <ColumnShell
                key={col.id}
                col={col}
                aside={voting ? `${votes} ${votes === 1 ? 'vote' : 'votes'}` : `${n} ${n === 1 ? 'card' : 'cards'}`}
              >
                {n === 0 && <p className="text-xs text-[#64748B] px-1">Cards appear here as people post.</p>}
                {col.types.map((type) => (
                  <div key={type} className="space-y-2">
                    {ofType(type).map(card)}
                  </div>
                ))}
              </ColumnShell>
            );
          })}
        </div>
      </LayoutGroup>
    </section>
  );
}

function VoteBoard({ state, onSubmitVote }: { state: ClientWorkshopState; onSubmitVote: IdeasViewProps['onSubmitVote'] }) {
  const cards = state.rtb.voteCards;
  const [picks, setPicks] = useState<RtbPicks>(emptyPicks);
  const [tab, setTab] = useState<RtbColumn>('rose');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const ofType = (type: RtbType) => cards.filter((c) => c.type === type);
  const limitOf = (type: RtbType) => Math.min(RTB_META[type].picks, ofType(type).length);
  const colPicked = (col: (typeof COLUMNS)[number]) => col.types.reduce((n, t) => n + picks[t].length, 0);
  const colLimit = (col: (typeof COLUMNS)[number]) => col.types.reduce((n, t) => n + limitOf(t), 0);

  const toggle = (type: RtbType, id: string) => {
    setPicks((prev) => {
      const list = prev[type];
      if (list.includes(id)) return { ...prev, [type]: list.filter((x) => x !== id) };
      if (list.length < RTB_META[type].picks) return { ...prev, [type]: [...list, id] };
      if (RTB_META[type].picks === 1) return { ...prev, [type]: [id] };
      return prev;
    });
  };

  const submit = async () => {
    setBusy(true);
    setError(null);
    const res = await onSubmitVote(picks);
    setBusy(false);
    if (!res.ok) setError(res.error ?? 'Could not submit your votes.');
  };

  return (
    <div className="space-y-4">
      <p className="text-sm text-[#475569] max-w-3xl">
        You can vote for up to <strong className="text-[#334155]">2 Roses</strong>, <strong className="text-[#334155]">2 Buds</strong>,{' '}
        <strong className="text-[#334155]">2 Fix</strong> and <strong className="text-[#334155]">2 Stop</strong>, including your own
        cards. Tap again to unpick.
      </p>

      {/* Phone: one column at a time */}
      <div className="md:hidden grid grid-cols-3 border border-[#E2E8F0] rounded-lg overflow-hidden bg-white" role="tablist">
        {COLUMNS.map((col) => {
          const done = colLimit(col) > 0 && colPicked(col) >= colLimit(col);
          return (
            <button
              key={col.id}
              type="button"
              role="tab"
              aria-selected={tab === col.id}
              onClick={() => setTab(col.id)}
              className={`py-2.5 text-sm font-medium ${tab === col.id ? `${col.head} ${col.ink}` : 'text-[#64748B]'}`}
            >
              {col.emoji} {col.name}
              <span className="block text-[11px] font-mono tabular-nums">
                {colPicked(col)} of {colLimit(col)} {done ? '✓' : ''}
              </span>
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-start">
        {COLUMNS.map((col) => (
          <div key={col.id} className={`${tab === col.id ? 'block' : 'hidden'} md:block`}>
            <ColumnShell col={col} aside={`${colPicked(col)} of ${colLimit(col)} picked`}>
              {col.types.map((type) =>
                col.types.length > 1 ? (
                  <div key={type} className="space-y-2">
                    <div className="flex items-baseline justify-between px-1">
                      <span className="text-xs font-semibold text-[#475569]">
                        <TypeTag type={type} />
                        pick {limitOf(type)}
                      </span>
                      <span className="text-[11px] font-mono tabular-nums text-[#64748B]">
                        {picks[type].length} of {limitOf(type)}
                      </span>
                    </div>
                    <VoteList type={type} cards={ofType(type)} picks={picks} onToggle={toggle} />
                  </div>
                ) : (
                  <VoteList key={type} type={type} cards={ofType(type)} picks={picks} onToggle={toggle} />
                )
              )}
            </ColumnShell>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap items-center justify-end gap-3">
        {error && (
          <p role="alert" className="text-sm font-medium text-[#DC2626]">
            {error}
          </p>
        )}
        <span className="text-xs text-[#64748B]">You can change your picks until you submit.</span>
        <button type="button" onClick={submit} disabled={busy} className={primaryBtn}>
          {busy ? 'Submitting…' : 'Submit my votes'}
        </button>
      </div>
    </div>
  );
}

/** Top 3 by votes within one category; a tie at 3rd place counts too, 0 votes never does. */
function topThreeIds(cards: RtbResultCard[]): Set<string> {
  const counts = cards.map((c) => c.votes).filter((v) => v > 0).sort((a, b) => b - a);
  if (counts.length === 0) return new Set();
  const cutoff = counts[Math.min(3, counts.length) - 1];
  return new Set(cards.filter((c) => c.votes > 0 && c.votes >= cutoff).map((c) => c.id));
}

/** Same cards as the live voting board, frozen at the final count; the top 3 get a light grey. */
function ResultRows({ cards }: { cards: RtbResultCard[] }) {
  const top = topThreeIds(cards);
  if (cards.length === 0) return <p className="text-xs text-[#64748B] px-1">No cards.</p>;
  return (
    <div className="space-y-2">
      {cards.map((c) => (
        <div
          key={c.id}
          className={`p-3 rounded-lg border-[1.5px] text-sm leading-snug text-[#334155] flex items-start gap-3 ${
            top.has(c.id) ? 'bg-[#F4F6F8]' : 'bg-white'
          } ${c.votes > 0 ? 'border-[#14532D]/30' : 'border-[#E2E8F0]'}`}
        >
          <span className="flex-1 min-w-0 [overflow-wrap:anywhere]">
            <TypeTag type={c.type} />
            <CardSentence type={c.type} part1={c.part1} part2={c.part2} />
          </span>
          <span
            className={`shrink-0 min-w-[2rem] text-center px-2 py-0.5 rounded-full text-xs font-mono tabular-nums ${
              c.votes > 0 ? 'bg-[#14532D] text-white' : 'bg-[#F1F5F9] text-[#94A3B8]'
            }`}
          >
            {c.votes}
          </span>
        </div>
      ))}
    </div>
  );
}

function ResultsBoard({ state }: { state: ClientWorkshopState }) {
  const results = state.rtb.results ?? [];
  const ranked = (type: RtbType) => results.filter((c) => c.type === type).sort((a, b) => b.votes - a.votes);
  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-start">
      {COLUMNS.map((col) => {
        const n = results.filter((c) => col.types.includes(c.type)).length;
        return (
          <ColumnShell key={col.id} col={col} aside={`${n} cards`}>
            {/* Each category ranked on its own: in Thorn, the Fix ranking first, then the Stop ranking. */}
            {col.types.map((type) => (
              <div key={type} className="space-y-1.5">
                {col.types.length > 1 && (
                  <div>
                    <span className="text-xs font-semibold text-[#475569]">
                      <TypeTag type={type} />
                      top 3
                    </span>
                  </div>
                )}
                <ResultRows cards={ranked(type)} />
              </div>
            ))}
          </ColumnShell>
        );
      })}
    </div>
  );
}

function StatusCard({ title, body }: { title: string; body: string }) {
  return (
    <div className="p-4 sm:p-5 bg-white border border-[#E2E8F0] rounded-lg flex items-start gap-3">
      <Check className="w-6 h-6 mt-0.5 shrink-0 text-[#14532D]" />
      <div>
        <p className="font-display text-xl text-[#334155]">{title}</p>
        <p className="mt-1 text-sm text-[#475569]">{body}</p>
      </div>
    </div>
  );
}

function FacilitatorControls({
  state,
  onSetPhase,
  onGoToPriorities,
}: {
  state: ClientWorkshopState;
  onSetPhase: IdeasViewProps['onSetPhase'];
  onGoToPriorities: () => void;
}) {
  const rtb = state.rtb;
  const total = state.memberCount;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // In-page confirmation (browser pop-ups are blocked inside some previews, e.g. AI Studio).
  const [pending, setPending] = useState<{ phase: RtbPhase; text: string } | null>(null);

  const go = async (phase: RtbPhase, confirmText?: string) => {
    if (confirmText) {
      setPending({ phase, text: confirmText });
      return;
    }
    setPending(null);
    setBusy(true);
    setError(null);
    const res = await onSetPhase(phase);
    setBusy(false);
    if (!res.ok) setError(res.error ?? 'Could not change the step.');
    // Closing voting goes straight to the 2027 Priorities.
    else if (phase === 'results') onGoToPriorities();
  };

  return (
    <div className="p-4 bg-[#1E293B] text-[#E2E8F0] rounded-lg flex flex-wrap items-center justify-between gap-3">
      <div className="text-sm">
        <span className="font-semibold text-white">Facilitator · </span>
        {rtb.phase === 'post' && `${rtb.doneCount} of ${total} done posting`}
        {rtb.phase === 'vote' && `${rtb.votedCount} of ${total} voted`}
        {rtb.phase === 'results' && `Voting closed · ${rtb.votedCount} of ${total} voted`}
        {error && <span className="block text-xs text-[#FCA5A5] mt-1">{error}</span>}
      </div>
      {pending ? (
        <div className="flex flex-wrap items-center gap-2" role="alertdialog" aria-label="Confirm">
          <span className="text-sm text-white">{pending.text}</span>
          <button
            type="button"
            className="px-3.5 py-2 min-h-[40px] rounded-md border border-[#475569] text-sm"
            onClick={() => setPending(null)}
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={busy}
            className="px-4 py-2 min-h-[40px] rounded-md bg-[#22C55E] text-[#0F172A] text-sm font-semibold disabled:opacity-50"
            onClick={() => go(pending.phase)}
          >
            Yes, continue
          </button>
        </div>
      ) : (
      <div className="flex flex-wrap gap-2">
        {rtb.phase === 'post' && (
          <button
            type="button"
            disabled={busy}
            className="px-4 py-2 min-h-[40px] rounded-md bg-[#22C55E] text-[#0F172A] text-sm font-semibold disabled:opacity-50"
            onClick={() =>
              go(
                'vote',
                rtb.doneCount < total ? `${rtb.doneCount} of ${total} are done posting. Open voting anyway?` : undefined
              )
            }
          >
            Open voting →
          </button>
        )}
        {rtb.phase === 'vote' && (
          <>
            {rtb.votedCount === 0 && (
              <button
                type="button"
                disabled={busy}
                className="px-3.5 py-2 min-h-[40px] rounded-md border border-[#475569] text-sm"
                onClick={() => go('post')}
              >
                ← Back to posting
              </button>
            )}
            <button
              type="button"
              disabled={busy}
              className="px-4 py-2 min-h-[40px] rounded-md bg-[#22C55E] text-[#0F172A] text-sm font-semibold disabled:opacity-50"
              onClick={() =>
                go(
                  'results',
                  rtb.votedCount < total ? `${rtb.votedCount} of ${total} have voted. Close voting and show priorities?` : undefined
                )
              }
            >
              Close voting & show priorities →
            </button>
          </>
        )}
        {rtb.phase === 'results' && (
          <button
            type="button"
            disabled={busy}
            className="px-3.5 py-2 min-h-[40px] rounded-md border border-[#475569] text-sm"
            onClick={() => go('vote', 'Reopen voting? Priority edits made so far will be cleared.')}
          >
            ← Reopen voting
          </button>
        )}
      </div>
      )}
    </div>
  );
}

export function IdeasView({
  state,
  currentMember,
  isFacilitator,
  projectorMode,
  onSaveCard,
  onRemoveCard,
  onSetDone,
  onSubmitVote,
  onSetPhase,
  onGoToPriorities,
}: IdeasViewProps) {
  const rtb = state.rtb;
  const canParticipate = Boolean(currentMember) && !projectorMode;

  return (
    <div className="space-y-4 sm:space-y-5">
      <header className="space-y-3">
        <span
          className={`inline-block text-xs font-semibold px-2.5 py-1 rounded-full ${
            rtb.phase === 'vote' ? 'bg-[#D1FAE5] text-[#059669]' : 'bg-[#F1F5F9] text-[#475569]'
          }`}
        >
          {PHASE_LABEL[rtb.phase]}
        </span>
        <h1 className="font-display text-[22px] sm:text-3xl font-medium text-[#334155]">Rose / Thorn / Bud</h1>
        {rtb.phase === 'post' && (
          <div className="border-l-4 border-[#14532D]/45 bg-white/70 rounded-r-lg py-3 pl-4 pr-4 text-sm sm:text-base leading-relaxed text-[#334155] max-w-3xl space-y-1">
            <p>To shape the future of 14th Ward, share your candid take:</p>
            <ul className="space-y-0.5">
              <li>
                🌹 <strong>Rose:</strong> what’s working, so protect it.
              </li>
              <li>
                🌵 <strong>Thorn:</strong> what’s not working, so stop it or fix it.
              </li>
              <li>
                🌱 <strong>Bud:</strong> what could bloom, so build it.
              </li>
            </ul>
            <p className="mt-2 inline-block rounded-md bg-[#14532D]/10 border border-[#14532D]/20 px-3 py-1.5 text-sm sm:text-base font-semibold text-[#14532D]">
              Fill out as much as you want, in whatever order you want.
            </p>
          </div>
        )}
      </header>

      {isFacilitator && <FacilitatorControls state={state} onSetPhase={onSetPhase} onGoToPriorities={onGoToPriorities} />}

      {rtb.phase === 'post' && isFacilitator && rtb.liveCards && <LiveBoard cards={rtb.liveCards} />}

      {/* The facilitator screen runs the room (live board only); the facilitator posts and votes from their phone. */}
      {rtb.phase === 'post' &&
        !isFacilitator &&
        (projectorMode ? (
          <StatusCard
            title={`${rtb.doneCount} of ${state.memberCount} done posting`}
            body="Cards appear when voting opens."
          />
        ) : (
          // Shown to every member; disabled until the viewer has joined (the page shows a join notice).
          <PostBoard
            state={state}
            disabled={!currentMember}
            onSaveCard={onSaveCard}
            onRemoveCard={onRemoveCard}
            onSetDone={onSetDone}
          />
        ))}

      {rtb.phase === 'vote' && isFacilitator && rtb.liveCards && (
        <LiveBoard cards={rtb.liveCards} votedCount={rtb.votedCount} total={state.memberCount} />
      )}

      {rtb.phase === 'vote' &&
        !isFacilitator &&
        (rtb.myVote ? (
          <StatusCard title="Your votes are in. You’re done." body="Look up at the main screen for the results." />
        ) : canParticipate ? (
          <VoteBoard state={state} onSubmitVote={onSubmitVote} />
        ) : (
          <StatusCard title={`${rtb.votedCount} of ${state.memberCount} voted`} body="Results appear when voting closes." />
        ))}

      {rtb.phase === 'results' && (
        <div className="space-y-4">
          <p className="text-sm text-[#475569]">
            {rtb.votedCount} of {state.memberCount} voted · the top 3 in each category (shaded grey) become the 2027
            Priorities.
          </p>
          <ResultsBoard state={state} />
          <div className="flex justify-end">
            <button type="button" onClick={onGoToPriorities} className={primaryBtn}>
              Show the 2027 Priorities →
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
