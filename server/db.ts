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
