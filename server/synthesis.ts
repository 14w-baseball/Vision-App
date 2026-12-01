import { GoogleGenAI, Type } from '@google/genai';
import type {
  Exercise1Submission,
  FacilitatorLens,
  IdeaCard,
  Member,
  NamedCluster,
  NamedOutlier,
  NamedPillarSynthesis,
  NamedReceipt,
  PillarCodeMetrics,
  PriorityCandidate,
  PriorityCandidatesResult,
  PriorityVote,
  SessionConfig,
  SharedCluster,
  SharedOutlier,
  SharedPillarSynthesis,
  StrategicRoadmap,
  Synthesis1Facilitator,
  Synthesis1Shared,
} from '../src/shared/types.ts';

const GEMINI_MODEL = 'gemini-4-hydrogen';

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || !apiKey.trim()) {
    throw new Error(
      'GEMINI_API_KEY is not configured on the server. Add your key in Settings > Secrets and try again.'
    );
  }
  return new GoogleGenAI({
    apiKey: apiKey.trim(),
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

// Rule R1: Normalize word for matching by lowercasing and replacing non-alphanumeric chars with spaces
export function normalizeWord(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

export interface StableSubmittedMember {
  memberId: string;
  displayName: string;
  rawName: string;
  role: string;
  words: Record<string, [string, string, string]>;
}

export function buildStableSubmittedMembers(
  members: Member[],
  submissions: Exercise1Submission[]
): StableSubmittedMember[] {
  const subByMemberId = new Map<string, Exercise1Submission>();
  for (const s of submissions) {
    if (s.submitted) {
      subByMemberId.set(s.memberId, s);
    }
  }

  const ordered: StableSubmittedMember[] = [];
  let unnamedIdx = 0;

  for (const m of members) {
    const sub = subByMemberId.get(m.id);
    if (!sub) continue;
    const trimmed = m.name.trim();
    const displayName = trimmed || `Member ${++unnamedIdx}`;
    ordered.push({
      memberId: m.id,
      displayName,
      rawName: trimmed,
      role: m.role.trim() || 'Board Member',
      words: sub.words,
    });
  }

  return ordered;
}

// Rule R1: Deterministic code metrics per pillar
export function computeCodeMetrics(
  config: SessionConfig,
  members: Member[],
  submissions: Exercise1Submission[]
): {
  metrics: PillarCodeMetrics[];
  responses: Array<{ member: string; role: string; pillar: string; words: string[] }>;
  submittedMembers: StableSubmittedMember[];
} {
  const submittedMembers = buildStableSubmittedMembers(members, submissions);
  const responses: Array<{ member: string; role: string; pillar: string; words: string[] }> = [];
  const metrics: PillarCodeMetrics[] = [];

  for (const pillar of config.pillars) {
    const freqMap = new Map<
      string,
      { displayWord: string; count: number; memberIds: Set<string> }
    >();
    const pillarMemberIds = new Set<string>();
    let totalWords = 0;

    for (const sm of submittedMembers) {
      const rawTriplet = sm.words[pillar.name] ?? ['', '', ''];
      const cleanedWords: string[] = [];

      for (const raw of rawTriplet) {
        const trimmed = (raw ?? '').trim();
        const norm = normalizeWord(trimmed);
        if (!norm) continue;
        cleanedWords.push(trimmed);
        totalWords += 1;
        pillarMemberIds.add(sm.memberId);

        const existing = freqMap.get(norm);
        if (existing) {
          existing.count += 1;
          existing.memberIds.add(sm.memberId);
        } else {
          freqMap.set(norm, {
            displayWord: trimmed,
            count: 1,
            memberIds: new Set([sm.memberId]),
          });
        }
      }

      if (cleanedWords.length > 0) {
        responses.push({
          member: sm.displayName,
          role: sm.role,
          pillar: pillar.name,
          words: cleanedWords,
        });
      }
    }

    const word_frequency = Array.from(freqMap.values())
      .map((entry) => ({
        word: entry.displayWord,
        count: entry.count,
        unique_members: entry.memberIds.size,
      }))
      .sort((a, b) => {
        if (b.count !== a.count) return b.count - a.count;
        if (b.unique_members !== a.unique_members) return b.unique_members - a.unique_members;
        return a.word.localeCompare(b.word);
      });

    metrics.push({
      pillar: pillar.name,
      total_words: totalWords,
      member_count: pillarMemberIds.size,
      word_frequency,
    });
  }

  return { metrics, responses, submittedMembers };
}

// Rule R7: Exponential backoff retry for transient failures or malformed JSON
async function callGeminiJsonWithRetry<T>(
  prompt: string,
  responseSchema: Record<string, unknown>,
  maxAttempts = 3
): Promise<T> {
  const ai = getGeminiClient();
  let lastError: unknown = null;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const response = await ai.models.generateContent({
        model: GEMINI_MODEL,
        contents: prompt,
        config: {
          responseMimeType: 'application/json',
          responseSchema,
        },
      });

      const rawText = (response.text ?? '').trim();
      if (!rawText) {
        throw new Error('Model returned an empty response.');
      }

      const parsed = JSON.parse(rawText) as T;
      return parsed;
    } catch (err) {
      lastError = err;
      const msg = err instanceof Error ? err.message : String(err);
      // Do not retry hard auth errors
      if (msg.includes('API_KEY_INVALID') || msg.includes('PERMISSION_DENIED') || msg.includes('403')) {
        throw new Error(
          'Gemini API key error (403/invalid key). Check your API key in Settings > Secrets.'
        );
      }
      if (attempt < maxAttempts) {
        const delayMs = 1200 * Math.pow(2, attempt - 1);
        await new Promise((resolve) => setTimeout(resolve, delayMs));
      }
    }
  }

  const finalMsg = lastError instanceof Error ? lastError.message : 'Unexpected model failure.';
  throw new Error(`AI synthesis failed after ${maxAttempts} attempts: ${finalMsg}`);
}

interface RawPillarOutput {
  pillars: Array<{
    pillar_name: string;
    consensus_words: string[];
    clusters: Array<{
      cluster_label: string;
      word_count: number;
      unique_member_count: number;
      receipts: Array<{ member: string; role: string; word: string }>;
    }>;
    fourth_cluster?: {
      cluster_label: string;
      word_count: number;
      unique_member_count: number;
      receipts: Array<{ member: string; role: string; word: string }>;
    } | null;
    outliers: Array<{ member: string; role: string; word: string; note: string }>;
    what_this_tells_us: string;
    bridge_question: string;
  }>;
}

interface RawLensOutput {
  facilitator_lens: FacilitatorLens;
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// Name parts that are also everyday English words. A lone match on one of these is
// almost always the ordinary word ("the board will", "grant funding", "Young Players"),
// so it is redacted only in the possessive ("Grant's"). Full names are always redacted.
const AMBIGUOUS_NAME_WORDS = new Set([
  'april', 'art', 'august', 'baker', 'bell', 'bill', 'black', 'brown', 'bush', 'carter',
  'chance', 'chase', 'cook', 'dawn', 'dean', 'drew', 'early', 'faith', 'field', 'fields',
  'fisher', 'ford', 'frank', 'gay', 'glen', 'grace', 'grant', 'gray', 'green', 'hall',
  'hill', 'holly', 'hope', 'hunter', 'ivy', 'jack', 'joy', 'june', 'king', 'lane', 'long',
  'love', 'mark', 'mason', 'may', 'miles', 'miller', 'moore', 'nash', 'page', 'park',
  'pat', 'price', 'ray', 'reed', 'rich', 'rose', 'sky', 'stone', 'summer', 'taylor',
  'wade', 'ward', 'west', 'white', 'will', 'wood', 'young',
]);

function capitalize(word: string): string {
  return word.charAt(0).toUpperCase() + word.slice(1);
}

function isSentenceStart(text: string, offset: number): boolean {
  const before = text.slice(0, offset).trimEnd();
  return before.length === 0 || /[.!?"(\n]$/.test(before);
}

// Rule R3: Strip member names from free-text fields shown to the whole board.
export function buildNameRedactor(
  submittedMembers: Array<Pick<StableSubmittedMember, 'displayName'>>
): (text: string) => string {
  const fullNames = new Set<string>();
  const parts = new Set<string>();
  for (const m of submittedMembers) {
    const full = m.displayName.trim().replace(/\s+/g, ' ');
    if (/^Member \d+$/.test(full)) continue; // generated placeholder, not a real name
    const words = full.split(' ').filter((p) => p.replace(/[^A-Za-z]/g, '').length >= 2);
    if (words.length >= 2) fullNames.add(full);
    for (const w of words) parts.add(w);
  }
  if (fullNames.size === 0 && parts.size === 0) return (text: string) => text;

  const byLengthDesc = (a: string, b: string) => b.length - a.length;
  const boundary = (alts: string[]) => `(?<![A-Za-z0-9])(?:${alts.join('|')})(?![A-Za-z0-9])`;

  // Full names: any capitalization, unless every part is an everyday word ("Mark Young"
  // vs. "mark young players"), in which case only the capitalized form counts.
  const toFullAlt = (n: string) => n.split(' ').map(escapeRegExp).join('\\s+');
  const anyCaseFull: string[] = [];
  const capsOnlyFull: string[] = [];
  for (const n of Array.from(fullNames).sort(byLengthDesc)) {
    const allAmbiguous = n.split(' ').every((w) => AMBIGUOUS_NAME_WORDS.has(w.toLowerCase()));
    if (allAmbiguous) {
      capsOnlyFull.push(toFullAlt(n.split(' ').map(capitalize).join(' ')));
    } else {
      anyCaseFull.push(toFullAlt(n));
    }
  }
  const fullPatterns = [
    anyCaseFull.length > 0 ? new RegExp(boundary(anyCaseFull), 'gi') : null,
    capsOnlyFull.length > 0 ? new RegExp(boundary(capsOnlyFull), 'g') : null,
  ].filter((re): re is RegExp => re !== null);

  // Single first/last names: only when capitalized like a proper noun.
  const partForms = new Set<string>();
  for (const p of parts) {
    partForms.add(capitalize(p));
    if (/^[A-Z]/.test(p)) partForms.add(p);
  }
  const partPattern = new RegExp(
    boundary(Array.from(partForms).sort(byLengthDesc).map(escapeRegExp)),
    'g'
  );

  const replacement = (text: string, offset: number) =>
    isSentenceStart(text, offset) ? 'A member' : 'a member';

  return (text: string): string => {
    if (!text) return text;
    let out = text;
    for (const re of fullPatterns) {
      out = out.replace(re, (_m, offset: number, str: string) => replacement(str, offset));
    }
    out = out.replace(partPattern, (match, offset: number, str: string) => {
      const possessive = /^['’]s\b/.test(str.slice(offset + match.length));
      if (AMBIGUOUS_NAME_WORDS.has(match.toLowerCase()) && !possessive) return match;
      return replacement(str, offset);
    });
    out = out.replace(/\b(a|an|the)\s+a member\b/gi, (_m, article: string) =>
      /^[A-Z]/.test(article) ? 'A member' : 'a member'
    );
    return out;
  };
}

// Rule R2: Validate receipts against exact entries, drop fabrications/duplicates,
// recompute counts, and reconcile any missed real entries into outliers so total === total_words.
function validateAndReconcileSynthesis1(
  raw: RawPillarOutput,
  config: SessionConfig,
  metrics: PillarCodeMetrics[],
  submittedMembers: StableSubmittedMember[]
): { shared: Synthesis1Shared; facilitator: Synthesis1Facilitator } {
  const redact = buildNameRedactor(submittedMembers);
  const namedPillars: NamedPillarSynthesis[] = [];
  const sharedPillars: SharedPillarSynthesis[] = [];
  const rawList = Array.isArray(raw?.pillars) ? raw.pillars : [];

  config.pillars.forEach((pillarCfg, idx) => {
    const codeMetric = metrics[idx] ?? {
      pillar: pillarCfg.name,
      total_words: 0,
      member_count: 0,
      word_frequency: [],
    };

    // Match model output by pillar_name (case-insensitive) or fallback to index
    const rawPillar =
      rawList.find(
        (p) => (p.pillar_name ?? '').trim().toLowerCase() === pillarCfg.name.trim().toLowerCase()
      ) ?? rawList[idx];

    // Exact multiset pool of every real entry under this pillar
    interface RealEntry {
      member: string;
      memberKey: string;
      role: string;
      rawWord: string;
      normWord: string;
      claimed: boolean;
    }

    const pool: RealEntry[] = [];
    for (const sm of submittedMembers) {
      const triplet = sm.words[pillarCfg.name] ?? ['', '', ''];
      for (const w of triplet) {
        const trimmed = (w ?? '').trim();
        const norm = normalizeWord(trimmed);
        if (!norm) continue;
        pool.push({
          member: sm.displayName,
          memberKey: sm.displayName.toLowerCase(),
          role: sm.role,
          rawWord: trimmed,
          normWord: norm,
          claimed: false,
        });
      }
    }

    const claimEntry = (memberStr: string, wordStr: string): NamedReceipt | null => {
      const mKey = (memberStr ?? '').trim().toLowerCase();
      const wNorm = normalizeWord(wordStr ?? '');
      if (!mKey || !wNorm) return null;

      const match = pool.find((e) => !e.claimed && e.memberKey === mKey && e.normWord === wNorm);
      if (!match) return null;
      match.claimed = true;
      return {
        member: match.member,
        role: match.role,
        word: match.rawWord,
      };
    };

    const validateCluster = (
      rawCluster:
        | {
            cluster_label?: string;
            receipts?: Array<{ member: string; role: string; word: string }>;
          }
        | null
        | undefined
    ): NamedCluster | null => {
      if (!rawCluster) return null;
      const validReceipts: NamedReceipt[] = [];
      const seenPerCluster = new Set<string>();

      for (const r of rawCluster.receipts ?? []) {
        const claimed = claimEntry(r.member, r.word);
        if (!claimed) continue;
        // Also guard against duplicate receipt strings inside claim order
        const receiptKey = `${claimed.member.toLowerCase()}::${normalizeWord(claimed.word)}::${validReceipts.length}`;
        if (seenPerCluster.has(receiptKey)) continue;
        seenPerCluster.add(receiptKey);
        validReceipts.push(claimed);
      }

      if (validReceipts.length === 0) return null;
      const uniqueMembers = new Set(validReceipts.map((r) => r.member.toLowerCase())).size;

      return {
        cluster_label: (rawCluster.cluster_label ?? 'Theme').trim() || 'Theme',
        word_count: validReceipts.length,
        unique_member_count: uniqueMembers,
        receipts: validReceipts,
      };
    };

    // Validate top 3 clusters
    const validClusters: NamedCluster[] = [];
    for (const rc of (rawPillar?.clusters ?? []).slice(0, 3)) {
      const vc = validateCluster(rc);
      if (vc) validClusters.push(vc);
    }

    // Validate 4th cluster
    const validFourth = validateCluster(rawPillar?.fourth_cluster);

    // Validate outliers
    const validOutliers: NamedOutlier[] = [];
    for (const ro of rawPillar?.outliers ?? []) {
      const claimed = claimEntry(ro.member, ro.word);
      if (!claimed) continue;
      validOutliers.push({
        member: claimed.member,
        role: claimed.role,
        word: claimed.word,
        note: (ro.note ?? '').trim() || 'Distinct perspective outside the main clusters.',
      });
    }

    // Acceptance Check 1 guarantee: any real submitted word under this pillar that
    // the model omitted is placed into outliers so cluster counts + outliers === total_words.
    for (const leftover of pool) {
      if (!leftover.claimed) {
        leftover.claimed = true;
        validOutliers.push({
          member: leftover.member,
          role: leftover.role,
          word: leftover.rawWord,
          note: 'Distinct board submission.',
        });
      }
    }

    const consensusWords = (rawPillar?.consensus_words ?? [])
      .map((w) => (w ?? '').trim())
      .filter(Boolean)
      .slice(0, 3);

    const whatThisTellsUs =
      (rawPillar?.what_this_tells_us ?? '').trim() ||
      'Board submissions highlight shared priorities for this pillar.';
    const bridgeQuestion =
      (rawPillar?.bridge_question ?? '').trim() ||
      `What should 14th Ward start, stop, or reimagine to deliver on ${pillarCfg.name}?`;

    // Facilitator version (named)
    namedPillars.push({
      pillar_name: pillarCfg.name,
      total_words: codeMetric.total_words,
      member_count: codeMetric.member_count,
      consensus_words: consensusWords,
      clusters: validClusters,
      fourth_cluster: validFourth,
      outliers: validOutliers,
      what_this_tells_us: whatThisTellsUs,
      bridge_question: bridgeQuestion,
    });

    // Shared board version (Rule R3: strip member & role, redact names from free text)
    const toSharedCluster = (c: NamedCluster): SharedCluster => ({
      cluster_label: redact(c.cluster_label),
      word_count: c.word_count,
      unique_member_count: c.unique_member_count,
      receipts: c.receipts.map((r) => ({ word: r.word })),
    });

    const sharedOutliers: SharedOutlier[] = validOutliers.map((o) => ({
      word: o.word,
      note: redact(o.note),
    }));

    sharedPillars.push({
      pillar_name: pillarCfg.name,
      total_words: codeMetric.total_words,
      member_count: codeMetric.member_count,
      consensus_words: consensusWords.map(redact),
      clusters: validClusters.map(toSharedCluster),
      fourth_cluster: validFourth ? toSharedCluster(validFourth) : null,
      outliers: sharedOutliers,
      what_this_tells_us: redact(whatThisTellsUs),
      bridge_question: redact(bridgeQuestion),
    });
  });

  const now = new Date().toISOString();
  return {
    shared: {
      generatedAt: now,
      submittedMemberCount: submittedMembers.length,
      pillars: sharedPillars,
    },
    facilitator: {
      generatedAt: now,
      submittedMemberCount: submittedMembers.length,
      pillars: namedPillars,
      facilitator_lens: {
        fault_lines: [],
        role_silos: [],
        latent_themes: [],
        whats_missing: [],
      },
    },
  };
}

export async function runSynthesis1(
  config: SessionConfig,
  members: Member[],
  submissions: Exercise1Submission[]
): Promise<{ shared: Synthesis1Shared; facilitator: Synthesis1Facilitator }> {
  const { metrics, responses, submittedMembers } = computeCodeMetrics(config, members, submissions);

  if (submittedMembers.length === 0 || responses.length === 0) {
    throw new Error(
      'At least one board member must submit Exercise 1 words before running Synthesis 1.'
    );
  }

  const numberedPillars = config.pillars.map((p, i) => `${i + 1}. ${p.name}`).join('\n');
  const payloadJson = JSON.stringify({ responses, code_metrics: metrics }, null, 2);

  const contextHeader = `You are facilitating a board visioning workshop for the 14th Ward Youth Baseball Association (a 600+ participant youth baseball league spanning T-Ball through Super Colt, run by volunteers across multiple age divisions and operations roles).

Context:
In Exercise 1, each board member submitted 3 forward-looking words per Vision & Mission pillar representing what they are personally invested in building, protecting, or pushing forward over the next 3–5 years.

Here are the ${config.pillars.length} Vision & Mission pillars:
${numberedPillars}

You will receive:
- responses: each board member's name, role, pillar, and the 3 words they entered.
- code_metrics: deterministic counts computed in code (total word count per pillar, exact frequency of each normalized/raw word, and unique member count per word).`;

  const prompt7a = `${contextHeader}

Your task:
Synthesize the board's inputs for each pillar, without altering or inventing any counts.

Rules:
1. Respect deterministic counts: Use the provided code_metrics for exact word counts and unique member counts. Do not recalculate or guess percentages. If you reference a count or share, state it clearly as either "X of Y words" or "Z of N members" based on the provided data. Never alter or invent counts.
2. Cluster by meaning, not just exact spelling: Group words that express the same underlying concept within a pillar, while preserving exact member names and exact words entered in receipts. Every receipt must be a real (member, word) pair from responses for that pillar. Account for every submitted word across clusters, fourth_cluster, and outliers without duplicating any receipt.
3. Select 2–3 synthesized consensus words per pillar: Choose clear, grounded, non-cliché terms (avoid empty corporate buzzwords) that capture the top clusters.
4. Include a 4th cluster (fourth_cluster): Surface the next cluster below the top three so lower-frequency themes don't disappear silently. clusters holds the top three.
5. Identify outliers (outliers): List distinct or low-frequency words/ideas that sit outside the main clusters, noting who entered them.
6. Write a concise what_this_tells_us takeaway per pillar: Capture what the board is leaning toward and any tension inside that pillar in plain, direct language.
7. Write one bridge_question per pillar: Frame a sharp question that connects that pillar's synthesis into Exercise 2 (Start / Stop / Reimagine) around a real tension or trade-off.
8. Keep shared text anonymous: cluster_label, consensus_words, outlier notes, what_this_tells_us and bridge_question are shown to the whole board, so never mention a member's name or board role in them. Names belong only in the member field of receipts and outliers.

Return the pillars in the order listed, with pillar_name exactly as listed. Return ONLY valid JSON matching the schema.

Input Data:
${payloadJson}`;

  const prompt7b = `${contextHeader}

Your task:
Identify cross-pillar patterns and blind spots, without altering or inventing any counts.

Rules:
1. Respect deterministic counts: Use the provided code_metrics for exact word counts and unique member counts. Do not recalculate or guess percentages. If you reference a count or share, state it clearly as either "X of Y words" or "Z of N members" based on the provided data. Never alter or invent counts.
2. Write facilitator_lens (for the board president only):
   - fault_lines: Cross-pillar or cross-role tensions (e.g., early-age vs. upper-division priorities, or practice structure vs. fun/balance).
   - role_silos: Cases where a single person or role repeatedly brings up the same theme across pillars.
   - latent_themes: Concepts that look small by raw count in one spot but gain weight when connected across roles or related terms (such as girls' pathways/equity/representation).
   - whats_missing: Important topics for a 600+ kid, volunteer-run youth league that barely appeared or were absent (e.g., volunteers, parents, competition/championships).

Return ONLY valid JSON matching the schema.

Input Data:
${payloadJson}`;

  const receiptSchema = {
    type: Type.OBJECT,
    properties: {
      member: { type: Type.STRING },
      role: { type: Type.STRING },
      word: { type: Type.STRING },
    },
    required: ['member', 'role', 'word'],
  };

  const clusterSchema = {
    type: Type.OBJECT,
    properties: {
      cluster_label: { type: Type.STRING },
      word_count: { type: Type.INTEGER },
      unique_member_count: { type: Type.INTEGER },
      receipts: { type: Type.ARRAY, items: receiptSchema },
    },
    required: ['cluster_label', 'word_count', 'unique_member_count', 'receipts'],
  };

  const schema7a = {
    type: Type.OBJECT,
    properties: {
      pillars: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            pillar_name: { type: Type.STRING },
            consensus_words: { type: Type.ARRAY, items: { type: Type.STRING } },
            clusters: { type: Type.ARRAY, items: clusterSchema },
            fourth_cluster: clusterSchema,
            outliers: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  member: { type: Type.STRING },
                  role: { type: Type.STRING },
                  word: { type: Type.STRING },
                  note: { type: Type.STRING },
                },
                required: ['member', 'role', 'word', 'note'],
              },
            },
            what_this_tells_us: { type: Type.STRING },
            bridge_question: { type: Type.STRING },
          },
          required: [
            'pillar_name',
            'consensus_words',
            'clusters',
            'outliers',
            'what_this_tells_us',
            'bridge_question',
          ],
        },
      },
    },
    required: ['pillars'],
  };

  const schema7b = {
    type: Type.OBJECT,
    properties: {
      facilitator_lens: {
        type: Type.OBJECT,
        properties: {
          fault_lines: { type: Type.ARRAY, items: { type: Type.STRING } },
          role_silos: { type: Type.ARRAY, items: { type: Type.STRING } },
          latent_themes: { type: Type.ARRAY, items: { type: Type.STRING } },
          whats_missing: { type: Type.ARRAY, items: { type: Type.STRING } },
        },
        required: ['fault_lines', 'role_silos', 'latent_themes', 'whats_missing'],
      },
    },
    required: ['facilitator_lens'],
  };

  // Run 7a and 7b in parallel (Rule R7)
  const [rawPillars, rawLens] = await Promise.all([
    callGeminiJsonWithRetry<RawPillarOutput>(prompt7a, schema7a, 3),
    callGeminiJsonWithRetry<RawLensOutput>(prompt7b, schema7b, 3),
  ]);

  const { shared, facilitator } = validateAndReconcileSynthesis1(
    rawPillars,
    config,
    metrics,
    submittedMembers
  );

  const lens = rawLens?.facilitator_lens ?? {
    fault_lines: [],
    role_silos: [],
    latent_themes: [],
    whats_missing: [],
  };

  facilitator.facilitator_lens = {
    fault_lines: (lens.fault_lines ?? []).map((s) => s.trim()).filter(Boolean),
    role_silos: (lens.role_silos ?? []).map((s) => s.trim()).filter(Boolean),
    latent_themes: (lens.latent_themes ?? []).map((s) => s.trim()).filter(Boolean),
    whats_missing: (lens.whats_missing ?? []).map((s) => s.trim()).filter(Boolean),
  };

  return { shared, facilitator };
}

export async function runSynthesis2(
  config: SessionConfig,
  synthesis1Shared: Synthesis1Shared | null,
  ideas: IdeaCard[]
): Promise<PriorityCandidatesResult> {
  if (ideas.length === 0) {
    throw new Error(
      'Post at least one Start, Stop, or Reimagine idea before synthesizing Priority Candidates.'
    );
  }

  const ex1Summary = synthesis1Shared
    ? synthesis1Shared.pillars.map((p) => ({
        pillar: p.pillar_name,
        consensus_words: p.consensus_words,
        what_this_tells_us: p.what_this_tells_us,
      }))
    : [];

  // Strip author names strictly per Section 8a
  const ideasPayload = [...ideas]
    .sort((a, b) => b.votes.length - a.votes.length)
    .map((idea) => ({
      type: idea.type,
      text: idea.text,
      votes: idea.votes.length,
    }));

  const prompt = `You are a strategic facilitator for 14th Ward Youth Baseball Association (600+ kids, T-Ball through Super Colt). Interconnect the Exercise 1 pillar synthesis with Exercise 2's highest-voted Start, Stop and Reimagine cards. Cluster them into 5 or 6 distinct, concrete, actionable Strategic Priority candidates for next year so the board can vote on their Top 2.

Return ONLY valid JSON matching the schema:
- bridgeSummary: 2 sentences explaining how the ideas connect back to the Exercise 1 themes.
- candidates: 5 or 6 items, each with title (action-oriented 4-7 word priority title), description (concrete 1-2 sentences combining the Start/Stop/Reimagine actions), and origin (e.g. "Start & Reimagine").

Input Data:
${JSON.stringify(
  {
    vision: config.vision,
    mission: config.mission,
    exercise1_synthesis: ex1Summary,
    exercise2_ideas: ideasPayload,
  },
  null,
  2
)}`;

  const schema = {
    type: Type.OBJECT,
    properties: {
      bridgeSummary: { type: Type.STRING },
      candidates: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            title: { type: Type.STRING },
            description: { type: Type.STRING },
            origin: { type: Type.STRING },
          },
          required: ['title', 'description', 'origin'],
        },
      },
    },
    required: ['bridgeSummary', 'candidates'],
  };

  const raw = await callGeminiJsonWithRetry<{
    bridgeSummary: string;
    candidates: Array<{ title: string; description: string; origin: string }>;
  }>(prompt, schema, 3);

  const stamp = Date.now();
  const candidates: PriorityCandidate[] = (raw.candidates ?? [])
    .slice(0, 6)
    .map((c, idx) => ({
      id: `cand-${stamp}-${idx + 1}`,
      title: (c.title ?? '').trim() || `Strategic Priority ${idx + 1}`,
      description: (c.description ?? '').trim(),
      origin: (c.origin ?? '').trim() || 'Start, Stop & Reimagine',
    }));

  if (candidates.length === 0) {
    throw new Error('Synthesis returned no priority candidates. Please retry.');
  }

  return {
    generatedAt: new Date().toISOString(),
    bridgeSummary: (raw.bridgeSummary ?? '').trim(),
    candidates,
  };
}

export async function runSynthesis3(
  config: SessionConfig,
  synthesis1Shared: Synthesis1Shared | null,
  ideas: IdeaCard[],
  activeCandidates: PriorityCandidate[],
  votes: PriorityVote[]
): Promise<StrategicRoadmap> {
  const topByColumn = (type: 'start' | 'stop' | 'reimagine') =>
    ideas
      .filter((i) => i.type === type)
      .sort((a, b) => b.votes.length - a.votes.length)
      .slice(0, 5)
      .map((i) => ({ text: i.text, votes: i.votes.length }));

  const validCandidateIds = new Set(activeCandidates.map((c) => c.id));
  const votersCount = votes.length;

  // Acceptance Check 7: only count currently existing candidates
  const rankedPriorities = activeCandidates
    .map((cand) => {
      const matchingVotes = votes.filter((v) =>
        v.picks.some((p) => p === cand.id && validCandidateIds.has(p))
      );
      return {
        title: cand.title,
        description: cand.description,
        origin: cand.origin,
        voteCount: matchingVotes.length,
        voteShare: `${matchingVotes.length} of ${votersCount} members`,
        rationales: matchingVotes.map((v) => v.rationale.trim()).filter(Boolean),
      };
    })
    .sort((a, b) => b.voteCount - a.voteCount);

  const allRationales = votes.map((v) => v.rationale.trim()).filter(Boolean);

  const prompt = `You are a chief strategy advisor to the President of 14th Ward Youth Baseball Association (600+ players, T-Ball to Super Colt). Create an executive-ready, concrete 2027 Strategic Plan that weaves together Vision/Mission alignment, the top-voted strategic priorities, specific quarterly initiatives (Q1 Winter Prep, Q2 Spring Season, Q3 Summer/All-Stars, Q4 Fall Academy), clear board role owners, measurable success metrics, and an explicit Stop-Doing list.

Return ONLY valid JSON matching the schema:
- visionMissionAlignment: { assessment (2-3 sentences on how the current Vision & Mission hold up and what shift in emphasis the board unlocked), recommendedVision (preserved or surgically sharpened), recommendedMission (preserved or surgically sharpened) }
- focusAreas: exactly 3 items with { title, whyItMatters }
- initiatives: 6 to 10 items with { focusArea, initiative, timeline (e.g. "Q1 2027 — Winter Prep"), owner (a specific board role), successMetric (concrete and measurable) }
- stopDoingList: 3 to 5 explicit habits to stop in 2027

Input Data:
${JSON.stringify(
  {
    vision: config.vision,
    mission: config.mission,
    exercise1_pillar_synthesis: synthesis1Shared
      ? synthesis1Shared.pillars.map((p) => ({
          pillar: p.pillar_name,
          consensus_words: p.consensus_words,
          what_this_tells_us: p.what_this_tells_us,
          bridge_question: p.bridge_question,
        }))
      : [],
    exercise2_top_ideas: {
      start: topByColumn('start'),
      stop: topByColumn('stop'),
      reimagine: topByColumn('reimagine'),
    },
    exercise3_ranked_priorities: rankedPriorities,
    all_member_rationales: allRationales,
  },
  null,
  2
)}`;

  const schema = {
    type: Type.OBJECT,
    properties: {
      visionMissionAlignment: {
        type: Type.OBJECT,
        properties: {
          assessment: { type: Type.STRING },
          recommendedVision: { type: Type.STRING },
          recommendedMission: { type: Type.STRING },
        },
        required: ['assessment', 'recommendedVision', 'recommendedMission'],
      },
      focusAreas: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            title: { type: Type.STRING },
            whyItMatters: { type: Type.STRING },
          },
          required: ['title', 'whyItMatters'],
        },
      },
      initiatives: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            focusArea: { type: Type.STRING },
            initiative: { type: Type.STRING },
            timeline: { type: Type.STRING },
            owner: { type: Type.STRING },
            successMetric: { type: Type.STRING },
          },
          required: ['focusArea', 'initiative', 'timeline', 'owner', 'successMetric'],
        },
      },
      stopDoingList: {
        type: Type.ARRAY,
        items: { type: Type.STRING },
      },
    },
    required: ['visionMissionAlignment', 'focusAreas', 'initiatives', 'stopDoingList'],
  };

  const raw = await callGeminiJsonWithRetry<Omit<StrategicRoadmap, 'generatedAt'>>(
    prompt,
    schema,
    3
  );

  return {
    generatedAt: new Date().toISOString(),
    visionMissionAlignment: {
      assessment: (raw.visionMissionAlignment?.assessment ?? '').trim(),
      recommendedVision:
        (raw.visionMissionAlignment?.recommendedVision ?? '').trim() || config.vision,
      recommendedMission:
        (raw.visionMissionAlignment?.recommendedMission ?? '').trim() || config.mission,
    },
    focusAreas: (raw.focusAreas ?? []).slice(0, 3),
    initiatives: (raw.initiatives ?? []).slice(0, 10),
    stopDoingList: (raw.stopDoingList ?? []).slice(0, 5),
  };
}
