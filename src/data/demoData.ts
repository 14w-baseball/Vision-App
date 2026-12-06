import { DEFAULT_CONFIG } from '../shared/constants.ts';
import { RTB_META, RTB_TYPES, buildRtbView, emptyPicks } from '../shared/rtb.ts';
import type { RtbCard, RtbStore, RtbType } from '../shared/rtb.ts';
import type {
  ClientWorkshopState,
  Member,
  NamedPillarSynthesis,
  PillarCodeMetrics,
  SharedPillarSynthesis,
  StrategicRoadmap,
  Synthesis1Facilitator,
  Synthesis1Shared,
} from '../shared/types.ts';

const DEMO_MEMBERS: Member[] = [
  { id: 'demo-1', name: 'Dan Kowalski', role: 'President', joinedAt: '2026-12-01T10:00:00Z' },
  { id: 'demo-2', name: 'Rachel Alvarez', role: 'Treasurer', joinedAt: '2026-12-01T10:01:00Z' },
  { id: 'demo-3', name: 'Marcus Webb', role: 'Player & Coach Dev', joinedAt: '2026-12-01T10:02:00Z' },
  { id: 'demo-4', name: 'Priya Nair', role: 'T-Ball Commissioner', joinedAt: '2026-12-01T10:03:00Z' },
  { id: 'demo-5', name: 'Tom Gallagher', role: 'Fields Director', joinedAt: '2026-12-01T10:04:00Z' },
  { id: 'demo-6', name: 'Hannah Brooks', role: 'Community & Events', joinedAt: '2026-12-01T10:05:00Z' },
  { id: 'demo-7', name: 'Devon Patel', role: 'Majors Commissioner', joinedAt: '2026-12-01T10:06:00Z' },
  { id: 'demo-8', name: 'Elena Morales', role: 'Pony+ Commissioner', joinedAt: '2026-12-01T10:07:00Z' },
  { id: 'demo-9', name: 'Chris Okafor', role: 'AA Commissioner', joinedAt: '2026-12-01T10:08:00Z' },
  { id: 'demo-10', name: 'Sarah Lindqvist', role: 'AAA Commissioner', joinedAt: '2026-12-01T10:09:00Z' },
  { id: 'demo-11', name: 'Benji Cho', role: 'Fundraising / Marketing', joinedAt: '2026-12-01T10:10:00Z' },
  { id: 'demo-12', name: 'Megan Doyle', role: 'Incoming Board Member', joinedAt: '2026-12-01T10:11:00Z' },
];

// Each pillar has 12 words across 6 representative submitted demo entries (exact math verified!)
const DEMO_NAMED_PILLARS: NamedPillarSynthesis[] = [
  {
    pillar_name: 'Premier',
    total_words: 12,
    member_count: 6,
    consensus_words: ['Crafted Coaching', 'Well-Kept Fields', 'Reliable Operations'],
    clusters: [
      {
        cluster_label: 'Coaching Quality & Standards',
        word_count: 4,
        unique_member_count: 4,
        receipts: [
          { member: 'Marcus Webb', role: 'Player & Coach Dev', word: 'Prepared Coaches' },
          { member: 'Dan Kowalski', role: 'President', word: 'Consistency' },
          { member: 'Devon Patel', role: 'Majors Commissioner', word: 'Coaching Standards' },
          { member: 'Sarah Lindqvist', role: 'AAA Commissioner', word: 'Clinic Quality' },
        ],
      },
      {
        cluster_label: 'Field & Facility Pride',
        word_count: 3,
        unique_member_count: 3,
        receipts: [
          { member: 'Tom Gallagher', role: 'Fields Director', word: 'Safe Diamonds' },
          { member: 'Dan Kowalski', role: 'President', word: 'Field Pride' },
          { member: 'Elena Morales', role: 'Pony+ Commissioner', word: 'Turf Upkeep' },
        ],
      },
      {
        cluster_label: 'Clear Communication & Logistics',
        word_count: 2,
        unique_member_count: 2,
        receipts: [
          { member: 'Rachel Alvarez', role: 'Treasurer', word: 'Organized' },
          { member: 'Marcus Webb', role: 'Player & Coach Dev', word: 'Clear Playbooks' },
        ],
      },
    ],
    fourth_cluster: {
      cluster_label: 'League Reputation & Pride',
      word_count: 2,
      unique_member_count: 2,
      receipts: [
        { member: 'Elena Morales', role: 'Pony+ Commissioner', word: 'Respect' },
        { member: 'Devon Patel', role: 'Majors Commissioner', word: 'Benchmarks' },
      ],
    },
    outliers: [
      {
        member: 'Tom Gallagher',
        role: 'Fields Director',
        word: 'Lighting',
        note: 'Specific capital improvement focused on extending evening practice capacity.',
      },
    ],
    what_this_tells_us:
      'The board defines "Premier" primarily through prepared volunteer coaches (4 of 12 words · 4 of 6 members) and safe, well-maintained neighborhood fields (3 of 12 words · 3 of 6 members) rather than travel-team prestige.',
    bridge_question:
      'Where are we currently asking volunteer coaches or field crews to improvise when a clear league standard would raise the floor for every division?',
  },
  {
    pillar_name: 'Player and Coach Growth and Development',
    total_words: 12,
    member_count: 6,
    consensus_words: ['Age Progression', 'Every-Kid Reps', 'Confidence Building'],
    clusters: [
      {
        cluster_label: 'Structured Age-by-Age Progression',
        word_count: 4,
        unique_member_count: 4,
        receipts: [
          { member: 'Marcus Webb', role: 'Player & Coach Dev', word: 'Skill Ladder' },
          { member: 'Sarah Lindqvist', role: 'AAA Commissioner', word: 'Progression' },
          { member: 'Devon Patel', role: 'Majors Commissioner', word: 'Fundamentals' },
          { member: 'Elena Morales', role: 'Pony+ Commissioner', word: 'Transition Ready' },
        ],
      },
      {
        cluster_label: 'Equal Reps & Positional Rotation',
        word_count: 3,
        unique_member_count: 3,
        receipts: [
          { member: 'Priya Nair', role: 'T-Ball Commissioner', word: 'Fair Playtime' },
          { member: 'Chris Okafor', role: 'AA Commissioner', word: 'All Positions' },
          { member: 'Marcus Webb', role: 'Player & Coach Dev', word: 'Active Practices' },
        ],
      },
      {
        cluster_label: 'Pitching & Catching Foundations',
        word_count: 2,
        unique_member_count: 2,
        receipts: [
          { member: 'Devon Patel', role: 'Majors Commissioner', word: 'Arm Care' },
          { member: 'Sarah Lindqvist', role: 'AAA Commissioner', word: 'Pitcher Clinics' },
        ],
      },
    ],
    fourth_cluster: {
      cluster_label: 'Confidence & Late-Starter Growth',
      word_count: 2,
      unique_member_count: 2,
      receipts: [
        { member: 'Priya Nair', role: 'T-Ball Commissioner', word: 'Confidence' },
        { member: 'Chris Okafor', role: 'AA Commissioner', word: 'Encouragement' },
      ],
    },
    outliers: [
      {
        member: 'Elena Morales',
        role: 'Pony+ Commissioner',
        word: 'High School Bridge',
        note: 'Highlights retention into middle and high school baseball pathways.',
      },
    ],
    what_this_tells_us:
      'Strong consensus around a unified skill ladder from T-Ball to Super Colt (4 of 12 words · 4 of 6 members), paired with a live tension between equal positional rotation in younger divisions and specialized pitching development in AAA/Majors.',
    bridge_question:
      'What practice habits should we stop or reimagine so late-starting 10-year-olds and advanced 12-year-olds both improve every week?',
  },
  {
    pillar_name: 'Value-Driven Character',
    total_words: 12,
    member_count: 6,
    consensus_words: ['Sportsmanship', 'Resilience', 'Accountability'],
    clusters: [
      {
        cluster_label: 'Sportsmanship & Respect for Officials',
        word_count: 5,
        unique_member_count: 5,
        receipts: [
          { member: 'Dan Kowalski', role: 'President', word: 'Sportsmanship' },
          { member: 'Rachel Alvarez', role: 'Treasurer', word: 'Respect' },
          { member: 'Hannah Brooks', role: 'Community & Events', word: 'Kindness' },
          { member: 'Devon Patel', role: 'Majors Commissioner', word: 'Umpire Respect' },
          { member: 'Megan Doyle', role: 'Incoming Board Member', word: 'Sideline Conduct' },
        ],
      },
      {
        cluster_label: 'Grit & Bouncing Back from Failure',
        word_count: 3,
        unique_member_count: 3,
        receipts: [
          { member: 'Marcus Webb', role: 'Player & Coach Dev', word: 'Resilience' },
          { member: 'Elena Morales', role: 'Pony+ Commissioner', word: 'Composure' },
          { member: 'Dan Kowalski', role: 'President', word: 'Effort' },
        ],
      },
      {
        cluster_label: 'Teamwork & Accountability',
        word_count: 2,
        unique_member_count: 2,
        receipts: [
          { member: 'Hannah Brooks', role: 'Community & Events', word: 'Teammates' },
          { member: 'Rachel Alvarez', role: 'Treasurer', word: 'Integrity' },
        ],
      },
    ],
    fourth_cluster: {
      cluster_label: 'Adult Role Modeling',
      word_count: 1,
      unique_member_count: 1,
      receipts: [
        { member: 'Megan Doyle', role: 'Incoming Board Member', word: 'Coach Example' },
      ],
    },
    outliers: [
      {
        member: 'Elena Morales',
        role: 'Pony+ Commissioner',
        word: 'Youth Umpire Mentorship',
        note: 'Connects character building directly to teen umpires officiating younger games.',
      },
    ],
    what_this_tells_us:
      'Nearly half of all words center on visible sportsmanship and dugout/sideline respect (5 of 12 words · 5 of 6 members), signaling appetite for firmer parent and coach conduct norms.',
    bridge_question:
      'What sideline or dugout behaviors have we tolerated out of politeness that we must explicitly stop in 2027?',
  },
  {
    pillar_name: 'Inclusive Community',
    total_words: 12,
    member_count: 6,
    consensus_words: ['Welcoming Belonging', 'Financial Access', 'Neighborhood Gathering'],
    clusters: [
      {
        cluster_label: 'Zero-Barrier Access & Affordability',
        word_count: 4,
        unique_member_count: 4,
        receipts: [
          { member: 'Rachel Alvarez', role: 'Treasurer', word: 'Scholarships' },
          { member: 'Hannah Brooks', role: 'Community & Events', word: 'Accessible' },
          { member: 'Benji Cho', role: 'Fundraising / Marketing', word: 'Gear Library' },
          { member: 'Priya Nair', role: 'T-Ball Commissioner', word: 'Every Family' },
        ],
      },
      {
        cluster_label: 'Ballpark Gathering & Neighborhood Identity',
        word_count: 4,
        unique_member_count: 4,
        receipts: [
          { member: 'Hannah Brooks', role: 'Community & Events', word: 'Opening Day' },
          { member: 'Benji Cho', role: 'Fundraising / Marketing', word: 'Local Sponsors' },
          { member: 'Megan Doyle', role: 'Incoming Board Member', word: 'Welcoming' },
          { member: 'Dan Kowalski', role: 'President', word: 'Neighbors' },
        ],
      },
      {
        cluster_label: 'New-Family Onboarding',
        word_count: 2,
        unique_member_count: 2,
        receipts: [
          { member: 'Priya Nair', role: 'T-Ball Commissioner', word: 'First-Timers' },
          { member: 'Megan Doyle', role: 'Incoming Board Member', word: 'Plain Language' },
        ],
      },
    ],
    fourth_cluster: {
      cluster_label: 'Girls & Underrepresented Pathways',
      word_count: 1,
      unique_member_count: 1,
      receipts: [
        { member: 'Rachel Alvarez', role: 'Treasurer', word: 'Girls Welcome' },
      ],
    },
    outliers: [
      {
        member: 'Benji Cho',
        role: 'Fundraising / Marketing',
        word: 'Bilingual Flyers',
        note: 'Concrete outreach tactic to reach families beyond existing school word-of-mouth.',
      },
    ],
    what_this_tells_us:
      'Members balance warm neighborhood traditions (4 of 12 words · 4 of 6 members) with practical cost and onboarding barriers (4 of 12 words · 4 of 6 members) so newcomers never feel like outsiders.',
    bridge_question:
      'How can we reimagine registration, gear access, and Opening Day so a family with zero baseball background feels completely at home on week one?',
  },
  {
    pillar_name: 'Fun Learning and Healthy Competition',
    total_words: 12,
    member_count: 6,
    consensus_words: ['Joyful Play', 'Balanced Teams', 'High-Energy Practices'],
    clusters: [
      {
        cluster_label: 'Joy & Love of the Game',
        word_count: 4,
        unique_member_count: 4,
        receipts: [
          { member: 'Priya Nair', role: 'T-Ball Commissioner', word: 'Joy' },
          { member: 'Chris Okafor', role: 'AA Commissioner', word: 'Fun Drills' },
          { member: 'Hannah Brooks', role: 'Community & Events', word: 'Smiles' },
          { member: 'Dan Kowalski', role: 'President', word: 'Wanting More' },
        ],
      },
      {
        cluster_label: 'Parity & Competitive Balance',
        word_count: 4,
        unique_member_count: 4,
        receipts: [
          { member: 'Devon Patel', role: 'Majors Commissioner', word: 'Fair Drafts' },
          { member: 'Sarah Lindqvist', role: 'AAA Commissioner', word: 'Parity' },
          { member: 'Elena Morales', role: 'Pony+ Commissioner', word: 'Meaningful Games' },
          { member: 'Chris Okafor', role: 'AA Commissioner', word: 'Close Games' },
        ],
      },
      {
        cluster_label: 'Pace of Play & Active Engagement',
        word_count: 2,
        unique_member_count: 2,
        receipts: [
          { member: 'Marcus Webb', role: 'Player & Coach Dev', word: 'Less Standing' },
          { member: 'Priya Nair', role: 'T-Ball Commissioner', word: 'Fast Pace' },
        ],
      },
    ],
    fourth_cluster: {
      cluster_label: 'Challenge Without Burnout',
      word_count: 1,
      unique_member_count: 1,
      receipts: [
        { member: 'Elena Morales', role: 'Pony+ Commissioner', word: 'Healthy Grit' },
      ],
    },
    outliers: [
      {
        member: 'Sarah Lindqvist',
        role: 'AAA Commissioner',
        word: 'All-Star Clarity',
        note: 'Points to transparency around summer tournament selection criteria.',
      },
    ],
    what_this_tells_us:
      'Fun and competitive parity carry equal weight (4 of 12 words each), underscoring that close, briskly paced games are what keep kids smiling and returning next spring.',
    bridge_question:
      'What rule, draft, or practice format changes would make games noticeably tighter and practices twice as active for every player?',
  },
];

function stripToSharedPillars(named: NamedPillarSynthesis[]): SharedPillarSynthesis[] {
  return named.map((p) => ({
    pillar_name: p.pillar_name,
    total_words: p.total_words,
    member_count: p.member_count,
    consensus_words: p.consensus_words,
    clusters: p.clusters.map((c) => ({
      cluster_label: c.cluster_label,
      word_count: c.word_count,
      unique_member_count: c.unique_member_count,
      receipts: c.receipts.map((r) => ({ word: r.word })),
    })),
    fourth_cluster: p.fourth_cluster
      ? {
          cluster_label: p.fourth_cluster.cluster_label,
          word_count: p.fourth_cluster.word_count,
          unique_member_count: p.fourth_cluster.unique_member_count,
          receipts: p.fourth_cluster.receipts.map((r) => ({ word: r.word })),
        }
      : null,
    outliers: p.outliers.map((o) => ({ word: o.word, note: o.note })),
    what_this_tells_us: p.what_this_tells_us,
    bridge_question: p.bridge_question,
  }));
}

const DEMO_SYNTHESIS1_FACILITATOR: Synthesis1Facilitator = {
  generatedAt: '2026-12-01T10:20:00Z',
  submittedMemberCount: 12,
  pillars: DEMO_NAMED_PILLARS,
  facilitator_lens: {
    fault_lines: [
      'Early-division commissioners (T-Ball/AA) emphasize joyful pace and full positional rotation, whereas Majors/Pony+ leaders prioritize pitching specialization, draft parity, and high-school readiness.',
      'Desire for higher coaching and field standards sits in tension with the reality of busy volunteer parents if clear playbooks are not supplied centrally.',
    ],
    role_silos: [
      'Fields Director consistently anchors excellence in physical infrastructure (Safe Diamonds, Lighting) without other operational roles echoing volunteer field-crew support.',
      'Fundraising / Marketing and Treasurer are carrying nearly all mentions of financial access, bilingual outreach, and equipment libraries.',
    ],
    latent_themes: [
      'Onboarding & plain-language guidance appears quietly across Community ("First-Timers", "Plain Language") and Premier ("Clear Playbooks")—hinting that first-year families and rookie coaches both feel an unspoken insider barrier.',
      'Youth umpire retention ("Umpire Respect" + "Youth Umpire Mentorship") spans Character and game-day quality.',
    ],
    whats_missing: [
      'Volunteer burnout and board succession barely appeared despite running a 600+ player volunteer organization.',
      'Explicit parent-engagement strategy (beyond sideline conduct rules) and off-season communication cadence were largely absent.',
    ],
  },
};

const DEMO_SYNTHESIS1_SHARED: Synthesis1Shared = {
  generatedAt: '2026-12-01T10:20:00Z',
  submittedMemberCount: 12,
  pillars: stripToSharedPillars(DEMO_NAMED_PILLARS),
};

const DEMO_PULSE: PillarCodeMetrics[] = DEMO_NAMED_PILLARS.map((p) => {
  const allWords = [
    ...p.clusters.flatMap((c) => c.receipts.map((r) => r.word)),
    ...(p.fourth_cluster ? p.fourth_cluster.receipts.map((r) => r.word) : []),
    ...p.outliers.map((o) => o.word),
  ];
  return {
    pillar: p.pillar_name,
    total_words: p.total_words,
    member_count: p.member_count,
    word_frequency: allWords.map((w) => ({ word: w, count: 1, unique_members: 1 })),
  };
});

// Sample Rose / Thorn / Bud cards from the other 11 demo members. `pop` steers the sample
// votes so the rehearsal results look like a real room (clear leaders, a few ties).
const DEMO_CARD_SEEDS: Array<{ m: number; type: RtbType; part1: string; part2: string; pop: number }> = [
  { m: 2, type: 'rose', part1: 'the neighborhood feel at every field', part2: 'it is why families stay for years', pop: 9 },
  { m: 3, type: 'rose', part1: 'our preseason volunteer coach clinics', part2: 'prepared coaches make every practice better', pop: 8 },
  { m: 4, type: 'rose', part1: 'the T-Ball "everyone bats" rule', part2: 'our youngest players learn to love the game first', pop: 4 },
  { m: 5, type: 'rose', part1: 'free registration for families who need it', part2: 'cost should never keep a kid off the field', pop: 6 },
  { m: 6, type: 'rose', part1: 'opening day parade', part2: 'it brings the whole ward together', pop: 3 },
  { m: 7, type: 'rose', part1: 'equal playing time through AAA', part2: 'development matters more than wins at that age', pop: 5 },
  { m: 8, type: 'rose', part1: 'our Pony+ teams staying in the league', part2: 'older players are role models for the little ones', pop: 2 },
  { m: 9, type: 'rose', part1: 'small-sided games for 6U', part2: 'kids get more touches and more fun', pop: 2 },
  { m: 10, type: 'rose', part1: 'the end-of-season picnic', part2: 'volunteers feel thanked', pop: 1 },
  { m: 11, type: 'rose', part1: 'bilingual sign-ups', part2: 'every family should feel welcome', pop: 3 },
  { m: 2, type: 'thorn_fix', part1: 'how we schedule rainout makeups', part2: 'publishing one makeup calendar in March', pop: 9 },
  { m: 3, type: 'thorn_fix', part1: 'how we tell parents about field closures', part2: 'using one text alert instead of group chats', pop: 6 },
  { m: 5, type: 'thorn_fix', part1: 'lining fields before games', part2: 'training a crew of parent volunteers per field', pop: 3 },
  { m: 7, type: 'thorn_fix', part1: 'draft night rules', part2: 'writing them down and sharing them in January', pop: 4 },
  { m: 9, type: 'thorn_fix', part1: 'end-of-season equipment return', part2: 'collecting bags at the last game', pop: 2 },
  { m: 11, type: 'thorn_fix', part1: 'concession volunteer sign-ups', part2: 'moving them online with reminders', pop: 2 },
  { m: 12, type: 'thorn_fix', part1: 'uniform ordering delays', part2: 'ordering in February with a size kit', pop: 1 },
  { m: 4, type: 'thorn_stop', part1: 'scrambling for umpires the week of games', part2: 'it burns out commissioners every spring', pop: 8 },
  { m: 6, type: 'thorn_stop', part1: 'travel-team tryouts for 10U', part2: 'it splits friends too early', pop: 5 },
  { m: 8, type: 'thorn_stop', part1: '8:30 pm weeknight starts for 8U', part2: 'young kids are exhausted the next day', pop: 5 },
  { m: 10, type: 'thorn_stop', part1: 'paper registration forms', part2: 'they get lost and slow everything down', pop: 3 },
  { m: 12, type: 'thorn_stop', part1: 'announcing changes in group chats', part2: 'half the parents never see them', pop: 2 },
  { m: 2, type: 'bud', part1: 'paid teen umpire program', part2: '', pop: 9 },
  { m: 3, type: 'bud', part1: "girls' softball pathway", part2: '', pop: 7 },
  { m: 4, type: 'bud', part1: 'Fall Ball skills academy for 9–12 year olds', part2: '', pop: 6 },
  { m: 5, type: 'bud', part1: 'parent coaching certification night', part2: '', pop: 3 },
  { m: 6, type: 'bud', part1: 'sponsor wall at the main field', part2: '', pop: 2 },
  { m: 7, type: 'bud', part1: 'alumni mentor program', part2: '', pop: 3 },
  { m: 8, type: 'bud', part1: 'Saturday pitching clinic', part2: '', pop: 4 },
  { m: 9, type: 'bud', part1: 'league app for schedules', part2: '', pop: 2 },
  { m: 10, type: 'bud', part1: 'spring break camp', part2: '', pop: 1 },
  { m: 11, type: 'bud', part1: 'field lights fundraiser', part2: '', pop: 1 },
];

/** A fresh rehearsal store: the other 11 members have posted and voted; the viewer (demo-1) has not. */
export function createDemoRtbStore(): RtbStore {
  const cards: RtbCard[] = DEMO_CARD_SEEDS.map((c, i) => ({
    id: `demo-card-${i + 1}`,
    memberId: `demo-${c.m}`,
    type: c.type,
    part1: c.part1,
    part2: c.part2,
    createdAt: `2026-12-01T10:${String(20 + i).padStart(2, '0')}:00Z`,
  }));
  const pop = new Map(DEMO_CARD_SEEDS.map((c, i) => [`demo-card-${i + 1}`, c.pop]));
  const votes: RtbStore['votes'] = {};
  for (let v = 2; v <= 12; v++) {
    const memberId = `demo-${v}`;
    const picks = emptyPicks();
    for (const type of RTB_TYPES) {
      picks[type] = cards
        .filter((c) => c.type === type && c.memberId !== memberId)
        .map((c, idx) => ({ id: c.id, score: (pop.get(c.id) ?? 0) * 10 + ((v * 7 + idx * 3) % 23) }))
        .sort((a, b) => b.score - a.score)
        .slice(0, RTB_META[type].picks)
        .map((c) => c.id);
    }
    votes[memberId] = picks;
  }
  return {
    phase: 'post',
    seed: 'demo-seed',
    cards,
    votes,
    done: DEMO_MEMBERS.filter((m) => m.id !== 'demo-1').map((m) => m.id),
    priorities: null,
  };
}

export const DEMO_MEMBER_IDS = new Set(DEMO_MEMBERS.map((m) => m.id));

const DEMO_ROADMAP: StrategicRoadmap = {
  generatedAt: '2026-12-01T11:02:00Z',
  visionMissionAlignment: {
    assessment:
      'The existing Vision and Mission hold up strongly across all twelve board voices—no identity overhaul is needed. The board’s clearest strategic shift for 2027 is moving from individual volunteer heroics to repeatable league-wide standards in coaching, team balance, and new-family welcome.',
    recommendedVision: DEFAULT_CONFIG.vision,
    recommendedMission:
      'A value-driven, welcoming community baseball experience built on prepared coaching, joyful player growth, and healthy competitive balance.',
  },
  focusAreas: [
    {
      title: '1. Coach Craft & Age-by-Age Player Development',
      whyItMatters:
        'Earned the top board mandate (6 of 10 voters) as the highest-leverage way to guarantee active, joyful practices and steady skill progression from T-Ball through Super Colt.',
    },
    {
      title: '2. Welcoming Neighborhood Access & Balanced Competition',
      whyItMatters:
        'Pairs zero-barrier family onboarding and gear access (4 of 10 voters) with fair upper-division drafts (3 of 10 voters) so newcomers feel at home and returning players stay challenged.',
    },
    {
      title: '3. Sustainable Field Pride & Shared Volunteer Culture',
      whyItMatters:
        'Replaces last-minute volunteer burnout with bite-sized team field shifts (3 of 10 voters) and protected teen umpires so 14th Ward’s 600+ player scale stays joyful to run.',
    },
  ],
  initiatives: [
    {
      focusArea: 'Coach Craft & Player Development',
      initiative: 'Publish division-specific 6-station Practice Playbooks and host two mandatory 90-minute preseason Coach Clinics.',
      timeline: 'Q1 2027 — Winter Prep',
      owner: 'Player & Coach Dev',
      successMetric: '90%+ of head coaches complete clinic and download division playbook before Opening Day.',
    },
    {
      focusArea: 'Welcoming Access & Balanced Competition',
      initiative: 'Add automatic scholarship checkbox inside registration, launch Spring Gear Library, and release bilingual First-Season Guide.',
      timeline: 'Q1 2027 — Winter Prep',
      owner: 'Treasurer & Community / Events',
      successMetric: '100% of scholarship requests fulfilled within 48 hours; 75+ gear items redistributed; 20% lift in first-time T-Ball/AA registrations.',
    },
    {
      focusArea: 'Welcoming Access & Balanced Competition',
      initiative: 'Run standardized preseason player evaluations and balanced blind-assist drafts for AAA, Majors, and Pony+.',
      timeline: 'Q1 2027 — Winter Prep',
      owner: 'AAA, Majors & Pony+ Commissioners',
      successMetric: '75%+ of spring regular-season games decided by 4 runs or fewer; zero friend-stacking grievances.',
    },
    {
      focusArea: 'Sustainable Field Pride & Volunteer Culture',
      initiative: 'Roll out team-assigned 3-hour micro-shifts for field prep, rainout recovery, and game-day setup across all rosters.',
      timeline: 'Q2 2027 — Spring Season',
      owner: 'Fields Director',
      successMetric: '85%+ of scheduled field-prep shifts staffed by team parents; zero canceled games due to unstaffed dry-out.',
    },
    {
      focusArea: 'Sustainable Field Pride & Volunteer Culture',
      initiative: 'Launch Teen Umpire Mentorship cohort paired with parent Sideline Respect Pact and 48-hour commissioner review.',
      timeline: 'Q2 2027 — Spring Season',
      owner: 'Majors Commissioner & Secretary',
      successMetric: '20+ neighborhood teens trained and retained through June; zero umpire ejections due to adult conduct.',
    },
    {
      focusArea: 'Welcoming Access & Balanced Competition',
      initiative: 'Host reimagined 14th Ward Opening Day Neighborhood Festival with local sponsors, gear swap, and all-division parade.',
      timeline: 'Q2 2027 — Spring Season',
      owner: 'Community & Events / Fundraising',
      successMetric: '450+ families attend Opening Day; 15% growth in neighborhood business sponsorships.',
    },
    {
      focusArea: 'Welcoming Access & Balanced Competition',
      initiative: 'Publish transparent All-Star selection rubrics alongside a no-cut Summer Sandlot pick-up series.',
      timeline: 'Q3 2027 — Summer / All-Stars',
      owner: 'President & Division Commissioners',
      successMetric: 'Criteria published by April 15; 100+ non-All-Star players participate in Summer Sandlot nights.',
    },
    {
      focusArea: 'Coach Craft & Player Development',
      initiative: 'Launch Fall Development Academy featuring weekly pitching/catching clinics and transition-year division scrimmages.',
      timeline: 'Q4 2027 — Fall Academy',
      owner: 'Player & Coach Dev & Pony+ Commissioner',
      successMetric: '180+ fall registrants and 80%+ spring-to-spring retention among rising Majors and Pony players.',
    },
  ],
  keepDoingList: [
    'Keep the neighborhood feel at every field: local diamonds, local coaches, families who stay for years.',
    'Keep the preseason volunteer coach clinics as the standard entry point for every new head coach.',
  ],
  stopDoingList: [
    'Stop running single-file batting lines where most players stand idle for half of practice.',
    'Stop permitting informal team stacking or unverified drafts in AAA, Majors, and Pony+.',
    'Stop relying on 2–3 board officers to absorb last-minute field prep and rainout recovery alone.',
    'Stop letting disrespectful comments toward youth umpires pass without immediate commissioner follow-up.',
  ],
};

export function createInitialDemoState(): ClientWorkshopState {
  return {
    config: structuredClone(DEFAULT_CONFIG),
    memberCount: DEMO_MEMBERS.length,
    submittedEx1Count: DEMO_MEMBERS.length,
    mySubmission: {
      words: {
        Premier: ['Consistency', 'Field Pride', 'Preparedness'],
        'Player and Coach Growth and Development': ['Skill Ladder', 'Confidence', 'Reps'],
        'Value-Driven Character': ['Sportsmanship', 'Effort', 'Accountability'],
        'Inclusive Community': ['Neighbors', 'Access', 'Belonging'],
        'Fun Learning and Healthy Competition': ['Wanting More', 'Parity', 'Joy'],
      },
      submitted: true,
    },
    ex1Pulse: structuredClone(DEMO_PULSE),
    ex1Moments: [],
    synthesis1Shared: structuredClone(DEMO_SYNTHESIS1_SHARED),
    rtb: buildRtbView(createDemoRtbStore(), 'demo-1', DEMO_MEMBER_IDS, true),
    roadmap: structuredClone(DEMO_ROADMAP),
    authStatus: { hasEnvPasscode: false, isClaimed: true },
    storage: { persistent: true, empty: false },
    viewer: { member: structuredClone(DEMO_MEMBERS[0]), isFacilitator: true },
    facilitatorData: {
      members: structuredClone(DEMO_MEMBERS),
      submittedMemberIds: DEMO_MEMBERS.map((m) => m.id),
      synthesis1Facilitator: structuredClone(DEMO_SYNTHESIS1_FACILITATOR),
    },
  };
}
