import type { PillarConfig, SessionConfig, StrategicRoadmap } from './types.ts';

export const DEFAULT_VISION =
  'To be the premier developmental community baseball league dedicated to building character, fostering community, and enabling every child to reach their full potential.';

export const DEFAULT_MISSION =
  'Value-driven and inclusive community baseball experience, focused on player growth, fun learning, and healthy competition.';

export const DEFAULT_PILLARS: PillarConfig[] = [
  {
    name: 'Premier',
    source: 'Vision',
    hint: 'What sets our standard of excellence apart?',
  },
  {
    name: 'Player and Coach Growth and Development',
    source: 'Vision & Mission',
    hint: 'How do we grow skills across all ages?',
  },
  {
    name: 'Value-Driven Character',
    source: 'Vision & Mission',
    hint: 'What human traits endure beyond baseball?',
  },
  {
    name: 'Inclusive Community',
    source: 'Vision & Mission',
    hint: 'How do families and neighborhoods belong?',
  },
  {
    name: 'Fun Learning and Healthy Competition',
    source: 'Vision & Mission',
    hint: 'What makes practice and play joyful, and how do we balance grit with sportsmanship?',
  },
];

// Ward Up! ends with one fixed, optional row for anything the pillars above leave out.
export const WHATS_MISSING: PillarConfig = {
  name: "What's Missing?",
  source: 'Optional',
  hint: "Optional — anything that belongs in our Vision that isn't above",
};

/** The Ward Up! rows: the Vision pillars, then the optional What's Missing? row. */
export function wardUpRows(pillars: PillarConfig[]): PillarConfig[] {
  return [...pillars.filter((p) => p.name !== WHATS_MISSING.name), WHATS_MISSING];
}

// Below the table, one optional free-text box. It travels in the same words map under this key,
// so it is saved, drafted and restored with the rest of the member's answers.
export const PERSONAL_MOMENT = {
  key: '__moment',
  title: 'Personal Moment',
  prompt: 'Share personal moments that relate to these pillars from last year that stuck with you — good or bad.',
  maxChars: 800,
};

export const DEFAULT_CONFIG: SessionConfig = {
  vision: DEFAULT_VISION,
  mission: DEFAULT_MISSION,
  pillars: DEFAULT_PILLARS,
};

// Ward Up! instructions as text segments; `bold` segments are shown in bold.
export const EXERCISE_1_PROMPT: Array<{ text: string; bold?: boolean }> = [
  { text: "Before we decide what to do in 2027, let's anchor ourselves in our Vision. For each pillar below, " },
  { text: 'share 2–3 short phrases', bold: true },
  { text: " on why it matters to you personally—or if it doesn't ring true, why not. No right answers; we want your honest take." },
];

export const BOARD_ROLES: string[] = [
  'President',
  'Treasurer',
  'Secretary',
  'T-Ball Commissioner',
  'AA Commissioner',
  'AAA Commissioner',
  'Majors Commissioner',
  'Pony+ Commissioner',
  'Player & Coach Dev',
  'Fields Director',
  'Community & Events',
  'Fundraising / Marketing',
  'Incoming Board Member',
];

// Normalize a word for matching: lowercase, non-alphanumerics to spaces, trimmed.
// Shared by the server's word counts and the facilitator's pulse view.
export function normalizeWord(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

export function formatRoadmapMarkdown(roadmap: StrategicRoadmap): string {
  const lines: string[] = [];

  lines.push('# 14th Ward Youth Baseball — 2027 Strategic Action Plan');
  lines.push('');
  lines.push('## Vision & Mission Alignment');
  lines.push('');
  lines.push(roadmap.visionMissionAlignment.assessment);
  lines.push('');
  lines.push(`- **Recommended Vision:** ${roadmap.visionMissionAlignment.recommendedVision}`);
  lines.push(`- **Recommended Mission:** ${roadmap.visionMissionAlignment.recommendedMission}`);
  lines.push('');
  lines.push('## 2027 Focus Areas');
  lines.push('');
  roadmap.focusAreas.forEach((area, idx) => {
    lines.push(`${idx + 1}. **${area.title}** — ${area.whyItMatters}`);
  });
  lines.push('');
  lines.push('## 2027 Quarterly Initiatives');
  lines.push('');
  lines.push('| Focus Area | Initiative | Timeline | Owner | Success Metric |');
  lines.push('| --- | --- | --- | --- | --- |');
  roadmap.initiatives.forEach((item) => {
    const clean = (s: string) => s.replace(/\|/g, '\\|').replace(/\n/g, ' ').trim();
    lines.push(
      `| ${clean(item.focusArea)} | ${clean(item.initiative)} | ${clean(item.timeline)} | ${clean(item.owner)} | ${clean(item.successMetric)} |`
    );
  });
  lines.push('');
  lines.push('## Keep-Doing List (2027)');
  lines.push('');
  (roadmap.keepDoingList ?? []).forEach((item) => {
    lines.push(`- ${item}`);
  });
  lines.push('');
  lines.push('## Stop-Doing List (2027)');
  lines.push('');
  roadmap.stopDoingList.forEach((item) => {
    lines.push(`- ${item}`);
  });
  lines.push('');

  return lines.join('\n');
}
