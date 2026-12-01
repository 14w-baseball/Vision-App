import type { PillarConfig, PriorityCandidate, SessionConfig, StrategicRoadmap } from './types.ts';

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
    name: 'Developmental & Player Growth',
    source: 'Vision & Mission',
    hint: 'How do we grow skills across all ages?',
  },
  {
    name: 'Character & Value-Driven',
    source: 'Vision & Mission',
    hint: 'What human traits endure beyond baseball?',
  },
  {
    name: 'Community & Inclusive',
    source: 'Vision & Mission',
    hint: 'How do families and neighborhoods belong?',
  },
  {
    name: 'Full Potential, Fun Learning & Healthy Competition',
    source: 'Vision & Mission',
    hint: 'What makes practice and play joyful, and how do we balance grit with sportsmanship?',
  },
];

export const DEFAULT_CONFIG: SessionConfig = {
  vision: DEFAULT_VISION,
  mission: DEFAULT_MISSION,
  pillars: DEFAULT_PILLARS,
};

export const EXERCISE_1_PROMPT_PREFIX =
  'Looking ahead to the next 3–5 years of 14th Ward: for each core pillar from our Vision and Mission, enter 3 words that capture what ';
export const EXERCISE_1_PROMPT_EMPHASIS = 'YOU personally';
export const EXERCISE_1_PROMPT_SUFFIX =
  ' are most invested in building, protecting, or pushing forward.';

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

export const STARTER_PRIORITY_CANDIDATES: PriorityCandidate[] = [
  {
    id: 'starter-coach-dev',
    title: 'Standardize Coach Development & Practice Playbooks',
    description:
      'Equip volunteer coaches across T-Ball through Super Colt with age-appropriate drills, preseason clinics, and clear sportsmanship standards.',
    origin: 'Starter option (before Synthesis 2)',
  },
  {
    id: 'starter-field-quality',
    title: 'Elevate Field Maintenance & Game-Day Readiness',
    description:
      'Establish repeatable turf, dugout, and scheduling standards so every division plays on safe, well-kept neighborhood diamonds.',
    origin: 'Starter option (before Synthesis 2)',
  },
  {
    id: 'starter-family-access',
    title: 'Expand Neighborhood Outreach & Inclusive Access',
    description:
      'Broaden scholarships, equipment swaps, and welcoming outreach so every family across the 14th Ward feels at home at the ballpark.',
    origin: 'Starter option (before Synthesis 2)',
  },
  {
    id: 'starter-upper-retention',
    title: 'Strengthen Middle-School & Upper-Division Pathways',
    description:
      'Keep older players engaged through Majors, Pony, and Super Colt with competitive balance, skill clinics, and strong team identity.',
    origin: 'Starter option (before Synthesis 2)',
  },
  {
    id: 'starter-volunteer-pipeline',
    title: 'Build Sustainable Volunteer & Board Succession',
    description:
      'Replace last-minute scrambling with clear role playbooks, shared field duties, and early recruitment of next-generation parent leaders.',
    origin: 'Starter option (before Synthesis 2)',
  },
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
  lines.push('## Stop-Doing List (2027)');
  lines.push('');
  roadmap.stopDoingList.forEach((item) => {
    lines.push(`- ${item}`);
  });
  lines.push('');

  return lines.join('\n');
}
