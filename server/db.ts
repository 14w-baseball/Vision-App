import Database from 'better-sqlite3';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { DEFAULT_CONFIG } from '../src/shared/constants.ts';
import { emptyRtbStore } from '../src/shared/rtb.ts';
import type { RtbStore } from '../src/shared/rtb.ts';
import type {
  Exercise1Submission,
  Member,
  SessionConfig,
  StrategicRoadmap,
  Synthesis1Facilitator,
  Synthesis1Shared,
} from '../src/shared/types.ts';

// DATA_DIR lets hosted deployments point SQLite at a persistent volume
// (e.g. a Cloud Run volume mount); local dev defaults to ./data.
const dataDir = path.resolve(process.env.DATA_DIR || path.join(process.cwd(), 'data'));
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

const dbPath = path.join(dataDir, 'workshop.sqlite');
const db = new Database(dbPath);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

db.exec(`
  CREATE TABLE IF NOT EXISTS kv_store (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS members (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    role TEXT NOT NULL,
    joined_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS ex1_submissions (
    member_id TEXT PRIMARY KEY,
    words_json TEXT NOT NULL,
    submitted INTEGER NOT NULL DEFAULT 0,
    updated_at TEXT NOT NULL,
    FOREIGN KEY (member_id) REFERENCES members(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS ideas (
    id TEXT PRIMARY KEY,
    type TEXT NOT NULL,
    text TEXT NOT NULL,
    author_id TEXT NOT NULL,
    votes_json TEXT NOT NULL DEFAULT '[]',
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS priority_votes (
    member_id TEXT PRIMARY KEY,
    picks_json TEXT NOT NULL DEFAULT '[]',
    rationale TEXT NOT NULL DEFAULT '',
    updated_at TEXT NOT NULL,
    FOREIGN KEY (member_id) REFERENCES members(id) ON DELETE CASCADE
  );
`);

function getJson<T>(key: string): T | null {
  const row = db.prepare('SELECT value FROM kv_store WHERE key = ?').get(key) as
    | { value: string }
    | undefined;
  if (!row) return null;
  try {
    return JSON.parse(row.value) as T;
  } catch {
    return null;
  }
}

function setJson(key: string, value: unknown): void {
  db.prepare(
    'INSERT INTO kv_store (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value'
  ).run(key, JSON.stringify(value));
}

function deleteKey(key: string): void {
  db.prepare('DELETE FROM kv_store WHERE key = ?').run(key);
}

// Config
export function getConfig(): SessionConfig {
  return getJson<SessionConfig>('config') ?? DEFAULT_CONFIG;
}

export function saveConfig(config: SessionConfig): void {
  setJson('config', config);
}

// Facilitator Auth Hash (for first-run claim when env passcode is unset)
export function getFacilitatorAuthHash(): string | null {
  const row = db.prepare('SELECT value FROM kv_store WHERE key = ?').get('facilitator_auth_hash') as
    | { value: string }
    | undefined;
  return row ? row.value : null;
}

export function claimFacilitatorAuthHashAtomic(hash: string): boolean {
  const res = db
    .prepare('INSERT OR IGNORE INTO kv_store (key, value) VALUES (?, ?)')
    .run('facilitator_auth_hash', hash);
  return res.changes === 1;
}

// Session-token signing secret, generated once and kept in the DB (survives restarts
// on the same disk; deliberately NOT cleared by resetSession).
export function getOrCreateStoredSigningSecret(generate: () => string): string {
  db.prepare('INSERT OR IGNORE INTO kv_store (key, value) VALUES (?, ?)').run(
    'session_signing_secret',
    generate()
  );
  const row = db.prepare('SELECT value FROM kv_store WHERE key = ?').get('session_signing_secret') as
    | { value: string }
    | undefined;
  return row!.value;
}

// Members
export function listMembers(): Member[] {
  const rows = db
    .prepare('SELECT id, name, role, joined_at FROM members ORDER BY joined_at ASC, id ASC')
    .all() as Array<{ id: string; name: string; role: string; joined_at: string }>;
  return rows.map((r) => ({
    id: r.id,
    name: r.name,
    role: r.role,
    joinedAt: r.joined_at,
  }));
}

export function getMember(id: string): Member | null {
  const r = db
    .prepare('SELECT id, name, role, joined_at FROM members WHERE id = ?')
    .get(id) as { id: string; name: string; role: string; joined_at: string } | undefined;
  if (!r) return null;
  return { id: r.id, name: r.name, role: r.role, joinedAt: r.joined_at };
}

export function upsertMember(member: Member): void {
  db.prepare(
    `INSERT INTO members (id, name, role, joined_at)
     VALUES (?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET name = excluded.name, role = excluded.role`
  ).run(member.id, member.name, member.role, member.joinedAt);
}

// Exercise 1 Submissions
export function listEx1Submissions(): Exercise1Submission[] {
  const rows = db
    .prepare(
      `SELECT s.member_id, m.name, m.role, s.words_json, s.submitted, s.updated_at
       FROM ex1_submissions s
       JOIN members m ON m.id = s.member_id
       ORDER BY m.joined_at ASC, m.id ASC`
    )
    .all() as Array<{
    member_id: string;
    name: string;
    role: string;
    words_json: string;
    submitted: number;
    updated_at: string;
  }>;

  return rows.map((r) => ({
    memberId: r.member_id,
    name: r.name,
    role: r.role,
    words: JSON.parse(r.words_json) as Record<string, [string, string, string]>,
    submitted: r.submitted === 1,
    updatedAt: r.updated_at,
  }));
}

export function getEx1Submission(memberId: string): Exercise1Submission | null {
  const r = db
    .prepare(
      `SELECT s.member_id, m.name, m.role, s.words_json, s.submitted, s.updated_at
       FROM ex1_submissions s
       JOIN members m ON m.id = s.member_id
       WHERE s.member_id = ?`
    )
    .get(memberId) as
    | {
        member_id: string;
        name: string;
        role: string;
        words_json: string;
        submitted: number;
        updated_at: string;
      }
    | undefined;
  if (!r) return null;
  return {
    memberId: r.member_id,
    name: r.name,
    role: r.role,
    words: JSON.parse(r.words_json) as Record<string, [string, string, string]>,
    submitted: r.submitted === 1,
    updatedAt: r.updated_at,
  };
}

export function saveEx1Submission(
  memberId: string,
  words: Record<string, [string, string, string]>,
  submitted: boolean
): void {
  const now = new Date().toISOString();
  db.prepare(
    `INSERT INTO ex1_submissions (member_id, words_json, submitted, updated_at)
     VALUES (?, ?, ?, ?)
     ON CONFLICT(member_id) DO UPDATE SET
       words_json = excluded.words_json,
       submitted = excluded.submitted,
       updated_at = excluded.updated_at`
  ).run(memberId, JSON.stringify(words), submitted ? 1 : 0, now);
}

// Synthesis 1 (Shared & Facilitator stored strictly separately)
export function getSynthesis1Shared(): Synthesis1Shared | null {
  return getJson<Synthesis1Shared>('synthesis1_shared');
}

export function getSynthesis1Facilitator(): Synthesis1Facilitator | null {
  return getJson<Synthesis1Facilitator>('synthesis1_facilitator');
}

export function saveSynthesis1(
  shared: Synthesis1Shared,
  facilitator: Synthesis1Facilitator
): void {
  const tx = db.transaction(() => {
    setJson('synthesis1_shared', shared);
    setJson('synthesis1_facilitator', facilitator);
  });
  tx();
}

// Rose / Thorn / Bud: the whole exercise lives in one JSON store, read and written
// synchronously, so each request's read-modify-write is atomic in this single process.
export function getRtbStore(): RtbStore {
  const stored = getJson<RtbStore>('rtb');
  if (stored) return stored;
  const fresh = emptyRtbStore(crypto.randomBytes(8).toString('hex'));
  setJson('rtb', fresh);
  return fresh;
}

export function saveRtbStore(store: RtbStore): void {
  setJson('rtb', store);
}

// Synthesis 3 Roadmap
export function getRoadmap(): StrategicRoadmap | null {
  return getJson<StrategicRoadmap>('roadmap');
}

export function saveRoadmap(roadmap: StrategicRoadmap): void {
  setJson('roadmap', roadmap);
}

// Rule R8: Full session reset (clears all workshop data, preserves facilitator credential)
export function resetSession(): void {
  const tx = db.transaction(() => {
    db.prepare('DELETE FROM priority_votes').run();
    db.prepare('DELETE FROM ex1_submissions').run();
    db.prepare('DELETE FROM ideas').run();
    db.prepare('DELETE FROM members').run();
    deleteKey('synthesis1_shared');
    deleteKey('synthesis1_facilitator');
    deleteKey('candidates_result');
    deleteKey('custom_candidates');
    deleteKey('roadmap');
    // Fresh Rose / Thorn / Bud store: phase back to post, no cards, votes, done flags or priority edits
    deleteKey('rtb');
  });
  tx();
}

// ---------------------------------------------------------------------------
// Backup & restore. The facilitator's browser keeps a copy of this snapshot so a
// server whose disk was wiped (e.g. a Cloud Run restart) can be put back in one click.

export interface WorkshopSnapshot {
  app: 'ward14-workshop';
  version: 1;
  exportedAt: string;
  kv: Array<{ key: string; value: string }>;
  members: Array<{ id: string; name: string; role: string; joined_at: string }>;
  ex1: Array<{ member_id: string; words_json: string; submitted: number; updated_at: string }>;
}

export function exportSnapshot(): WorkshopSnapshot {
  return {
    app: 'ward14-workshop',
    version: 1,
    exportedAt: new Date().toISOString(),
    kv: db.prepare('SELECT key, value FROM kv_store ORDER BY key').all() as WorkshopSnapshot['kv'],
    members: db.prepare('SELECT id, name, role, joined_at FROM members').all() as WorkshopSnapshot['members'],
    ex1: db
      .prepare('SELECT member_id, words_json, submitted, updated_at FROM ex1_submissions')
      .all() as WorkshopSnapshot['ex1'],
  };
}

const isStr = (v: unknown): v is string => typeof v === 'string';

export function isValidSnapshot(raw: unknown): raw is WorkshopSnapshot {
  const s = raw as WorkshopSnapshot;
  return (
    !!s &&
    s.app === 'ward14-workshop' &&
    s.version === 1 &&
    Array.isArray(s.kv) &&
    s.kv.every((r) => r && isStr(r.key) && isStr(r.value)) &&
    Array.isArray(s.members) &&
    s.members.every((m) => m && isStr(m.id) && isStr(m.name) && isStr(m.role) && isStr(m.joined_at)) &&
    Array.isArray(s.ex1) &&
    s.ex1.every((e) => e && isStr(e.member_id) && isStr(e.words_json) && typeof e.submitted === 'number' && isStr(e.updated_at))
  );
}

/** Replace everything with the snapshot (members, words, cards, votes, settings, passcode, sign-in secret). */
export function importSnapshot(snap: WorkshopSnapshot): void {
  const memberIds = new Set(snap.members.map((m) => m.id));
  const tx = db.transaction(() => {
    db.prepare('DELETE FROM ex1_submissions').run();
    db.prepare('DELETE FROM priority_votes').run();
    db.prepare('DELETE FROM ideas').run();
    db.prepare('DELETE FROM members').run();
    db.prepare('DELETE FROM kv_store').run();
    const kv = db.prepare('INSERT INTO kv_store (key, value) VALUES (?, ?)');
    for (const r of snap.kv) kv.run(r.key, r.value);
    const mem = db.prepare('INSERT INTO members (id, name, role, joined_at) VALUES (?, ?, ?, ?)');
    for (const m of snap.members) mem.run(m.id, m.name, m.role, m.joined_at);
    const ex = db.prepare(
      'INSERT INTO ex1_submissions (member_id, words_json, submitted, updated_at) VALUES (?, ?, ?, ?)'
    );
    for (const e of snap.ex1) if (memberIds.has(e.member_id)) ex.run(e.member_id, e.words_json, e.submitted, e.updated_at);
  });
  tx();
}

/** True when nobody has joined and no Rose / Thorn / Bud card exists: a fresh or wiped server. */
export function isWorkshopEmpty(): boolean {
  const members = (db.prepare('SELECT COUNT(*) AS n FROM members').get() as { n: number }).n;
  return members === 0 && getRtbStore().cards.length === 0;
}
