// Rose / Thorn / Bud: the rules for posting, voting, results and priorities.
// Pure functions over one JSON store, shared by the server (live session) and
// the client (local demo rehearsal) so both behave identically.

export type RtbType = 'rose' | 'thorn_fix' | 'thorn_stop' | 'bud';
export type RtbColumn = 'rose' | 'thorn' | 'bud';
export type RtbPhase = 'post' | 'vote' | 'results';

export const RTB_TYPES: RtbType[] = ['rose', 'thorn_fix', 'thorn_stop', 'bud'];
export const RTB_MAX_CHARS = 120;

interface RtbTypeMeta {
  column: RtbColumn;
  /** Short tag shown on cards and results (Thorn only). */
  tag: string | null;
  starter: string;
  /** Word joining the two parts; null = one-part card. */
  connector: string | null;
  /** Picks each member gets for this type when voting. */
  picks: number;
  /** Cards that become priorities (before ties). */
  slots: number;
  /** Most cards that qualify when ties are included. */
  maxQualify: number;
}

export const RTB_META: Record<RtbType, RtbTypeMeta> = {
  rose: { column: 'rose', tag: null, starter: 'I want to protect', connector: 'because', picks: 2, slots: 2, maxQualify: 3 },
  thorn_fix: { column: 'thorn', tag: 'FIX', starter: 'I want to fix', connector: 'by', picks: 1, slots: 1, maxQualify: 2 },
  thorn_stop: { column: 'thorn', tag: 'STOP', starter: 'I want to stop', connector: 'because', picks: 1, slots: 1, maxQualify: 2 },
  bud: { column: 'bud', tag: null, starter: 'I want to build a new', connector: null, picks: 2, slots: 2, maxQualify: 3 },
};

export type RtbPicks = Record<RtbType, string[]>;

export interface RtbCard {
  id: string;
  memberId: string;
  type: RtbType;
  part1: string;
  part2: string;
  createdAt: string;
}

export interface PrioritySource {
  cardId: string | null;
  text: string;
  votes: number;
}

export interface PriorityItem {
  id: string;
  type: RtbType;
  sources: PrioritySource[];
  /** More cards tied for the last spot than the max allows: facilitator should remove extras. */
  tie?: boolean;
  custom?: boolean;
}

export interface PrioritiesState {
  items: PriorityItem[];
  history: PriorityItem[][];
}

export interface RtbStore {
  phase: RtbPhase;
  seed: string;
  cards: RtbCard[];
  votes: Record<string, RtbPicks>;
  done: string[];
  priorities: PrioritiesState | null;
}

export interface RtbVoteCard {
  id: string;
  type: RtbType;
  part1: string;
  part2: string;
  isOwn: boolean;
}

export interface RtbLiveCard extends RtbVoteCard {
  votes?: number;
}

export interface RtbResultCard extends RtbVoteCard {
  votes: number;
  isPriority: boolean;
}

/** What one viewer receives. Authors are never included; counts only in results. */
export interface RtbView {
  phase: RtbPhase;
  myCards: Array<{ type: RtbType; part1: string; part2: string }>;
  myDone: boolean;
  doneCount: number;
  myVote: RtbPicks | null;
  votedCount: number;
  voteCards: RtbVoteCard[];
  /**
   * Facilitator only: every card, anonymous. While posting, in the order voting will show;
   * while voting, with the running vote count, most votes first.
   */
  liveCards: RtbLiveCard[] | null;
  results: RtbResultCard[] | null;
  priorities: PriorityItem[] | null;
  priorityUndoCount: number;
}

type Result = { ok: true } | { ok: false; error: string };
const fail = (error: string): Result => ({ ok: false, error });
const OK: Result = { ok: true };

export function emptyPicks(): RtbPicks {
  return { rose: [], thorn_fix: [], thorn_stop: [], bud: [] };
}

export function emptyRtbStore(seed: string): RtbStore {
  return { phase: 'post', seed, cards: [], votes: {}, done: [], priorities: null };
}

export function isRtbType(value: unknown): value is RtbType {
  return typeof value === 'string' && (RTB_TYPES as string[]).includes(value);
}

/** The card as one readable sentence, e.g. "I want to fix rainouts by publishing one calendar". */
/** Bud reads "I want to build a new …", so a leading "a", "an", "the" or "a new" would double up. */
export function displayPart1(type: RtbType, part1: string): string {
  return type === 'bud' ? part1.replace(/^(a new|an|a|the)\s+/i, '') : part1;
}

export function cardSentence(card: { type: RtbType; part1: string; part2: string }): string {
  const meta = RTB_META[card.type];
  const second = meta.connector && card.part2 ? ` ${meta.connector} ${card.part2}` : '';
  return `${meta.starter} ${displayPart1(card.type, card.part1)}${second}`;
}

function escapeRe(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** Trim, collapse spaces, drop a starter or connector the member typed again, cap the length. */
export function cleanPart(raw: unknown, strip: string[]): string {
  let text = typeof raw === 'string' ? raw.replace(/\s+/g, ' ').trim() : '';
  for (const phrase of strip) {
    const re = new RegExp(`^${escapeRe(phrase)}\\b[\\s.…:,-]*`, 'i');
    text = text.replace(re, '');
  }
  text = text.replace(/^(…|\.\.\.)\s*/, '').trim();
  return text.slice(0, RTB_MAX_CHARS);
}

export function upsertCard(
  store: RtbStore,
  memberId: string,
  input: { type?: unknown; part1?: unknown; part2?: unknown },
  newId: () => string,
  now: string
): Result {
  if (store.phase !== 'post') return fail('Posting is closed.');
  if (!isRtbType(input.type)) return fail('Unknown card type.');
  const meta = RTB_META[input.type];
  const part1 = displayPart1(input.type, cleanPart(input.part1, [meta.starter, 'I want to']));
  const part2 = meta.connector ? cleanPart(input.part2, [meta.connector]) : '';
  if (part1.length < 2) return fail(`Finish the sentence after "${meta.starter}…".`);
  if (meta.connector && part2.length < 2) {
    return fail(`Add the "${meta.connector}…" part. It helps the board understand your card.`);
  }
  const existing = store.cards.find((c) => c.memberId === memberId && c.type === input.type);
  if (existing) {
    existing.part1 = part1;
    existing.part2 = part2;
  } else {
    store.cards.push({ id: newId(), memberId, type: input.type, part1, part2, createdAt: now });
  }
  return OK;
}

export function deleteCard(store: RtbStore, memberId: string, type: unknown): Result {
  if (store.phase !== 'post') return fail('Posting is closed.');
  if (!isRtbType(type)) return fail('Unknown card type.');
  store.cards = store.cards.filter((c) => !(c.memberId === memberId && c.type === type));
  return OK;
}

export function setDone(store: RtbStore, memberId: string, done: boolean): Result {
  if (store.phase !== 'post') return fail('Posting is closed.');
  store.done = store.done.filter((id) => id !== memberId);
  if (done) store.done.push(memberId);
  return OK;
}

export function submitVote(store: RtbStore, memberId: string, rawPicks: unknown): Result {
  if (store.phase !== 'vote') return fail('Voting is not open.');
  if (store.votes[memberId]) return fail('Your votes are already in.');
  const input = (rawPicks && typeof rawPicks === 'object' ? rawPicks : {}) as Record<string, unknown>;
  const picks = emptyPicks();
  for (const type of RTB_TYPES) {
    const list = Array.isArray(input[type]) ? (input[type] as unknown[]) : [];
    const ids = Array.from(new Set(list.filter((v): v is string => typeof v === 'string')));
    if (ids.length > RTB_META[type].picks) {
      return fail(`Too many picks for ${RTB_META[type].tag ?? type}.`);
    }
    for (const id of ids) {
      const card = store.cards.find((c) => c.id === id);
      if (!card || card.type !== type) return fail('One of your picks is no longer on the board.');
      if (card.memberId === memberId) return fail("You can't vote for your own card.");
    }
    picks[type] = ids;
  }
  store.votes[memberId] = picks;
  return OK;
}

export function tallyVotes(store: RtbStore): Map<string, number> {
  const tally = new Map<string, number>();
  for (const picks of Object.values(store.votes)) {
    for (const type of RTB_TYPES) {
      for (const id of picks[type] ?? []) tally.set(id, (tally.get(id) ?? 0) + 1);
    }
  }
  return tally;
}

/** Top cards per type (0-vote cards never qualify), ties included and flagged past the max. */
export function computePriorities(store: RtbStore): PriorityItem[] {
  const tally = tallyVotes(store);
  const items: PriorityItem[] = [];
  for (const type of RTB_TYPES) {
    const meta = RTB_META[type];
    const ranked = store.cards
      .filter((c) => c.type === type && (tally.get(c.id) ?? 0) > 0)
      .sort((a, b) => (tally.get(b.id) ?? 0) - (tally.get(a.id) ?? 0) || a.createdAt.localeCompare(b.createdAt));
    if (ranked.length === 0) continue;
    const cutoff = tally.get(ranked[Math.min(meta.slots, ranked.length) - 1].id) ?? 0;
    const qualifying = ranked.filter((c) => (tally.get(c.id) ?? 0) >= cutoff);
    const overflow = qualifying.length > meta.maxQualify;
    for (const card of qualifying) {
      const votes = tally.get(card.id) ?? 0;
      items.push({
        id: `p-${card.id}`,
        type,
        sources: [{ cardId: card.id, text: cardSentence(card), votes }],
        ...(overflow && votes === cutoff ? { tie: true } : {}),
      });
    }
  }
  return items;
}

export function setPhase(store: RtbStore, next: unknown): Result {
  if (next !== 'post' && next !== 'vote' && next !== 'results') return fail('Unknown phase.');
  const from = store.phase;
  if (from === next) return OK;
  if (from === 'post' && next === 'vote') {
    store.phase = 'vote';
    return OK;
  }
  if (from === 'vote' && next === 'post') {
    if (Object.keys(store.votes).length > 0) return fail('Votes are already in, so posting cannot reopen.');
    store.phase = 'post';
    return OK;
  }
  if (from === 'vote' && next === 'results') {
    store.phase = 'results';
    store.priorities = { items: computePriorities(store), history: [] };
    return OK;
  }
  if (from === 'results' && next === 'vote') {
    store.phase = 'vote';
    store.priorities = null;
    return OK;
  }
  return fail('That step is not available from here.');
}

export type PriorityAction =
  | { kind: 'remove'; id: string }
  | { kind: 'merge'; targetId: string; sourceId: string }
  | { kind: 'promote'; cardId: string }
  | { kind: 'add'; type: RtbType; text: string }
  | { kind: 'undo' };

function clearSettledTies(items: PriorityItem[]): void {
  for (const type of RTB_TYPES) {
    const ofType = items.filter((i) => i.type === type);
    if (ofType.length <= RTB_META[type].maxQualify) {
      for (const item of ofType) delete item.tie;
    }
  }
}

export function applyPriorityAction(store: RtbStore, raw: unknown, newId: () => string): Result {
  if (store.phase !== 'results' || !store.priorities) return fail('Priorities are set once voting closes.');
  const p = store.priorities;
  const action = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;

  if (action.kind === 'undo') {
    const prev = p.history.pop();
    if (!prev) return fail('Nothing to undo.');
    p.items = prev;
    return OK;
  }

  const before = structuredClone(p.items);
  let items = structuredClone(p.items);

  if (action.kind === 'remove') {
    if (!items.some((i) => i.id === action.id)) return fail('That priority is already gone.');
    items = items.filter((i) => i.id !== action.id);
  } else if (action.kind === 'merge') {
    const target = items.find((i) => i.id === action.targetId);
    const source = items.find((i) => i.id === action.sourceId);
    if (!target || !source || target === source) return fail('Pick two different priorities to merge.');
    target.sources.push(...source.sources);
    delete target.tie;
    items = items.filter((i) => i !== source);
  } else if (action.kind === 'promote') {
    const card = store.cards.find((c) => c.id === action.cardId);
    if (!card) return fail('That card is no longer on the board.');
    if (items.some((i) => i.sources.some((s) => s.cardId === card.id))) return fail('That card is already a priority.');
    const votes = tallyVotes(store).get(card.id) ?? 0;
    items.push({ id: `p-${card.id}`, type: card.type, sources: [{ cardId: card.id, text: cardSentence(card), votes }] });
  } else if (action.kind === 'add') {
    if (!isRtbType(action.type)) return fail('Pick Keep, Fix, Stop or Build.');
    const text = typeof action.text === 'string' ? action.text.replace(/\s+/g, ' ').trim().slice(0, 160) : '';
    if (text.length < 3) return fail('Write the priority first.');
    items.push({ id: `p-${newId()}`, type: action.type, custom: true, sources: [{ cardId: null, text, votes: 0 }] });
  } else {
    return fail('Unknown action.');
  }

  clearSettledTies(items);
  p.history.push(before);
  if (p.history.length > 30) p.history.shift();
  p.items = items;
  return OK;
}

/** Stable per-member order (FNV-1a hash), so cards never jump during live updates. */
function orderKey(seed: string, viewerId: string, cardId: string): number {
  let h = 0x811c9dc5;
  const s = `${seed}|${viewerId}|${cardId}`;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h;
}

export function buildRtbView(
  store: RtbStore,
  viewerId: string | null,
  validMemberIds: Set<string>,
  isFacilitator = false
): RtbView {
  const me = viewerId ?? '';
  const cards = store.cards.filter((c) => validMemberIds.has(c.memberId));
  const strip = (c: RtbCard): RtbVoteCard => ({ id: c.id, type: c.type, part1: c.part1, part2: c.part2, isOwn: c.memberId === me });

  const ordered = () =>
    cards.map(strip).sort((a, b) => orderKey(store.seed, me, a.id) - orderKey(store.seed, me, b.id));
  const voteCards = store.phase === 'post' ? [] : ordered();
  let liveCards: RtbLiveCard[] | null = null;
  if (isFacilitator && store.phase === 'post') liveCards = ordered();
  if (isFacilitator && store.phase === 'vote') {
    const tally = tallyVotes(store);
    // Stable: ties keep the voting order, so cards only move when a count changes.
    liveCards = ordered()
      .map((c, i) => ({ c: { ...c, votes: tally.get(c.id) ?? 0 }, i }))
      .sort((a, b) => b.c.votes - a.c.votes || a.i - b.i)
      .map((x) => x.c);
  }

  let results: RtbResultCard[] | null = null;
  if (store.phase === 'results') {
    const tally = tallyVotes(store);
    const priorityCardIds = new Set(
      (store.priorities?.items ?? []).flatMap((i) => i.sources.map((s) => s.cardId)).filter(Boolean)
    );
    results = cards
      .map((c) => ({ ...strip(c), votes: tally.get(c.id) ?? 0, isPriority: priorityCardIds.has(c.id) }))
      .sort((a, b) => b.votes - a.votes);
  }

  return {
    phase: store.phase,
    myCards: cards.filter((c) => c.memberId === me).map((c) => ({ type: c.type, part1: c.part1, part2: c.part2 })),
    myDone: store.done.includes(me),
    doneCount: store.done.filter((id) => validMemberIds.has(id)).length,
    myVote: store.votes[me] ?? null,
    votedCount: Object.keys(store.votes).filter((id) => validMemberIds.has(id)).length,
    voteCards,
    liveCards,
    results,
    priorities: store.phase === 'results' ? store.priorities?.items ?? [] : null,
    priorityUndoCount: store.phase === 'results' ? store.priorities?.history.length ?? 0 : 0,
  };
}

const LOOKALIKE_STOPWORDS = new Set([
  'want', 'protect', 'fix', 'stop', 'build', 'new', 'because', 'by', 'league', 'baseball', 'players',
  'player', 'kids', 'team', 'teams', 'season', '14th', 'ward', 'the', 'and', 'for', 'our', 'with',
  'that', 'this', 'from', 'more', 'every', 'all', 'they', 'their', 'have', 'into', 'about',
]);

function keywords(text: string): Set<string> {
  return new Set(
    text
      .toLowerCase()
      .replace(/[^a-z0-9' ]+/g, ' ')
      .split(' ')
      .map((w) => w.replace(/'s$/, '').replace(/s$/, ''))
      .filter((w) => w.length >= 4 && !LOOKALIKE_STOPWORDS.has(w))
  );
}

/** Pairs of priorities sharing a meaningful word, as a hint to merge. */
export function lookalikePairs(items: PriorityItem[]): Array<{ a: PriorityItem; b: PriorityItem; word: string }> {
  const pairs: Array<{ a: PriorityItem; b: PriorityItem; word: string }> = [];
  const words = items.map((i) => keywords(i.sources.map((s) => s.text).join(' ')));
  for (let x = 0; x < items.length; x++) {
    for (let y = x + 1; y < items.length; y++) {
      const shared = [...words[x]].find((w) => words[y].has(w));
      if (shared) pairs.push({ a: items[x], b: items[y], word: shared });
    }
  }
  return pairs;
}
