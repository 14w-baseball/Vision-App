import { DEFAULT_CONFIG } from '../shared/constants.ts';
import type {
  ClientWorkshopState,
  IdeaCard,
  Member,
  NamedPillarSynthesis,
  PillarCodeMetrics,
  PriorityCandidatesResult,
  PriorityVote,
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
    pillar_name: 'Developmental & Player Growth',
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
    pillar_name: 'Character & Value-Driven',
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
    pillar_name: 'Community & Inclusive',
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
    pillar_name: 'Full Potential, Fun Learning & Healthy Competition',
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

const DEMO_IDEAS: IdeaCard[] = [
  {
    id: 'demo-idea-1',
    type: 'start',
    text: 'Run mandatory 90-minute preseason Coach Playbook clinics by division with 6-station zero-standing drill cards.',
    authorId: 'demo-3',
    authorLabel: 'Board Member',
    votes: ['demo-1', 'demo-3', 'demo-4', 'demo-7', 'demo-9', 'demo-10', 'demo-12', 'demo-6', 'demo-2'],
    createdAt: '2026-12-01T10:30:00Z',
  },
  {
    id: 'demo-idea-2',
    type: 'start',
    text: 'Launch a free Spring Gear Library and automatic no-questions-asked scholarship checkbox directly inside registration.',
    authorId: 'demo-2',
    authorLabel: 'Board Member',
    votes: ['demo-2', 'demo-6', 'demo-11', 'demo-4', 'demo-1', 'demo-12', 'demo-8'],
    createdAt: '2026-12-01T10:31:00Z',
  },
  {
    id: 'demo-idea-3',
    type: 'start',
    text: 'Create a teen Youth Umpire Academy paired with a visible zero-tolerance sideline respect pact signed by every parent.',
    authorId: 'demo-7',
    authorLabel: 'Board Member',
    votes: ['demo-7', 'demo-8', 'demo-1', 'demo-5', 'demo-10', 'demo-12'],
    createdAt: '2026-12-01T10:32:00Z',
  },
  {
    id: 'demo-idea-4',
    type: 'start',
    text: 'Publish a 1-page "First Season at 14th Ward" bilingual guide for new T-Ball and AA families.',
    authorId: 'demo-4',
    authorLabel: 'Board Member',
    votes: ['demo-4', 'demo-6', 'demo-11', 'demo-12', 'demo-9'],
    createdAt: '2026-12-01T10:33:00Z',
  },
  {
    id: 'demo-idea-5',
    type: 'stop',
    text: 'Stop allowing unbalanced team drafts in AAA/Majors caused by informal friend-stacking and inconsistent player evaluations.',
    authorId: 'demo-10',
    authorLabel: 'Board Member',
    votes: ['demo-10', 'demo-7', 'demo-8', 'demo-1', 'demo-3', 'demo-9', 'demo-2', 'demo-5'],
    createdAt: '2026-12-01T10:34:00Z',
  },
  {
    id: 'demo-idea-6',
    type: 'stop',
    text: 'Stop relying on 2–3 heroic volunteers for last-minute field prep after rainouts without a shared team field-duty schedule.',
    authorId: 'demo-5',
    authorLabel: 'Board Member',
    votes: ['demo-5', 'demo-1', 'demo-2', 'demo-7', 'demo-8', 'demo-10', 'demo-3'],
    createdAt: '2026-12-01T10:35:00Z',
  },
  {
    id: 'demo-idea-7',
    type: 'stop',
    text: 'Stop running practices where 10 kids stand in line waiting to take 4 swings while coaches pitch one by one.',
    authorId: 'demo-3',
    authorLabel: 'Board Member',
    votes: ['demo-3', 'demo-4', 'demo-9', 'demo-10', 'demo-12', 'demo-6'],
    createdAt: '2026-12-01T10:36:00Z',
  },
  {
    id: 'demo-idea-8',
    type: 'stop',
    text: 'Stop tolerating passive-aggressive comments toward youth umpires without immediate division commissioner follow-up.',
    authorId: 'demo-12',
    authorLabel: 'Board Member',
    votes: ['demo-12', 'demo-1', 'demo-7', 'demo-6', 'demo-8'],
    createdAt: '2026-12-01T10:37:00Z',
  },
  {
    id: 'demo-idea-9',
    type: 'reimagine',
    text: 'Reimagine Fall Ball as a low-pressure Development Academy focusing on pitching/catching clinics and cross-division scrimmages.',
    authorId: 'demo-8',
    authorLabel: 'Board Member',
    votes: ['demo-8', 'demo-3', 'demo-7', 'demo-10', 'demo-1', 'demo-9', 'demo-5', 'demo-4'],
    createdAt: '2026-12-01T10:38:00Z',
  },
  {
    id: 'demo-idea-10',
    type: 'reimagine',
    text: 'Reimagine Opening Day as a true 14th Ward Neighborhood Festival with local food vendors, gear swap, and division parade.',
    authorId: 'demo-6',
    authorLabel: 'Board Member',
    votes: ['demo-6', 'demo-11', 'demo-4', 'demo-1', 'demo-2', 'demo-12'],
    createdAt: '2026-12-01T10:39:00Z',
  },
  {
    id: 'demo-idea-11',
    type: 'reimagine',
    text: 'Reimagine All-Star selection with transparent preseason criteria, open tryout feedback, and a community summer sandlot option.',
    authorId: 'demo-10',
    authorLabel: 'Board Member',
    votes: ['demo-10', 'demo-7', 'demo-8', 'demo-3', 'demo-1'],
    createdAt: '2026-12-01T10:40:00Z',
  },
  {
    id: 'demo-idea-12',
    type: 'reimagine',
    text: 'Reimagine volunteer roles into bite-sized 3-hour micro-shifts tied to each team so every family shares field & concession pride.',
    authorId: 'demo-1',
    authorLabel: 'Board Member',
    votes: ['demo-1', 'demo-5', 'demo-2', 'demo-6', 'demo-11', 'demo-12', 'demo-4'],
    createdAt: '2026-12-01T10:41:00Z',
  },
];

const DEMO_CANDIDATES_RESULT: PriorityCandidatesResult = {
  generatedAt: '2026-12-01T10:48:00Z',
  bridgeSummary:
    'The board translated Exercise 1’s call for prepared coaching, competitive parity, and welcoming neighborhood access into concrete operational shifts. Rather than adding travel-team complexity, your highest-voted cards focus on standardizing practice quality, sharing field & volunteer load, and removing barriers for first-time families.',
  candidates: [
    {
      id: 'demo-cand-1',
      title: 'Standardize Coach Clinics & Active Practice Playbooks',
      description:
        'Launch division-specific preseason coaching clinics and station-based drill playbooks to end standing-in-line practices and build an age-by-age skill ladder.',
      origin: 'Start & Stop',
    },
    {
      id: 'demo-cand-2',
      title: 'Overhaul Upper-Division Parity & Evaluation Process',
      description:
        'Replace informal friend-stacking with transparent skill evaluations, balanced AAA/Majors drafts, and clear preseason All-Star selection criteria.',
      origin: 'Stop & Reimagine',
    },
    {
      id: 'demo-cand-3',
      title: 'Build Shared Field Crews & Micro-Shift Volunteering',
      description:
        'End burnout on 2–3 field heroes by assigning team-linked micro-shifts for rainout prep, dugouts, and game-day setup across every division.',
      origin: 'Stop & Reimagine',
    },
    {
      id: 'demo-cand-4',
      title: 'Remove New-Family Financial & Onboarding Barriers',
      description:
        'Pair a Spring Gear Library and built-in registration scholarships with a plain-language bilingual First Season Guide and Opening Day neighborhood festival.',
      origin: 'Start & Reimagine',
    },
    {
      id: 'demo-cand-5',
      title: 'Launch Fall Development Academy & Pitching Clinics',
      description:
        'Reimagine Fall Ball around pitching, catching, and transition-year readiness so players stepping up to Majors, Pony, and Super Colt thrive.',
      origin: 'Reimagine',
    },
    {
      id: 'demo-cand-6',
      title: 'Protect Sideline Culture & Teen Umpire Academy',
      description:
        'Pair teen umpire training and mentorship with an enforced parent sportsmanship pact and clear commissioner follow-up protocol.',
      origin: 'Start & Stop',
    },
  ],
};

const DEMO_VOTES: PriorityVote[] = [
  {
    memberId: 'demo-1',
    name: 'Dan Kowalski',
    role: 'President',
    picks: ['demo-cand-1', 'demo-cand-3'],
    rationale: 'Great coaches and sustainable volunteer crews are the two levers that improve every single family’s season.',
    updatedAt: '2026-12-01T10:52:00Z',
  },
  {
    memberId: 'demo-2',
    name: 'Rachel Alvarez',
    role: 'Treasurer',
    picks: ['demo-cand-4', 'demo-cand-3'],
    rationale: 'Removing cost friction grows enrollment while shared micro-shifts protect our core volunteer base.',
    updatedAt: '2026-12-01T10:52:30Z',
  },
  {
    memberId: 'demo-3',
    name: 'Marcus Webb',
    role: 'Player & Coach Dev',
    picks: ['demo-cand-1', 'demo-cand-5'],
    rationale: 'Spring playbooks plus a Fall Development Academy finally give us a coherent T-Ball-to-Colt skill ladder.',
    updatedAt: '2026-12-01T10:53:00Z',
  },
  {
    memberId: 'demo-4',
    name: 'Priya Nair',
    role: 'T-Ball Commissioner',
    picks: ['demo-cand-1', 'demo-cand-4'],
    rationale: 'First-year T-Ball parents become lifelong 14th Ward families when practices are active and onboarding is effortless.',
    updatedAt: '2026-12-01T10:53:30Z',
  },
  {
    memberId: 'demo-5',
    name: 'Tom Gallagher',
    role: 'Fields Director',
    picks: ['demo-cand-3', 'demo-cand-1'],
    rationale: 'We cannot maintain six neighborhood diamonds safely without moving from heroic individuals to team-shared field shifts.',
    updatedAt: '2026-12-01T10:54:00Z',
  },
  {
    memberId: 'demo-6',
    name: 'Hannah Brooks',
    role: 'Community & Events',
    picks: ['demo-cand-4', 'demo-cand-6'],
    rationale: 'True neighborhood belonging requires both financial welcome at registration and respectful culture in the stands.',
    updatedAt: '2026-12-01T10:54:30Z',
  },
  {
    memberId: 'demo-7',
    name: 'Devon Patel',
    role: 'Majors Commissioner',
    picks: ['demo-cand-2', 'demo-cand-1'],
    rationale: 'Balanced rosters and prepared coaches eliminate 90% of Majors complaints and keep games genuinely competitive.',
    updatedAt: '2026-12-01T10:55:00Z',
  },
  {
    memberId: 'demo-8',
    name: 'Elena Morales',
    role: 'Pony+ Commissioner',
    picks: ['demo-cand-5', 'demo-cand-2'],
    rationale: 'Retaining 13–16 year olds depends on meaningful competitive balance in spring and strong pitching development in fall.',
    updatedAt: '2026-12-01T10:55:30Z',
  },
  {
    memberId: 'demo-9',
    name: 'Chris Okafor',
    role: 'AA Commissioner',
    picks: ['demo-cand-1', 'demo-cand-4'],
    rationale: 'Station-based AA practices keep every kid swinging and fielding instead of staring at clouds in right field.',
    updatedAt: '2026-12-01T10:56:00Z',
  },
  {
    memberId: 'demo-10',
    name: 'Sarah Lindqvist',
    role: 'AAA Commissioner',
    picks: ['demo-cand-2', 'demo-cand-6'],
    rationale: 'Fair AAA drafts and protected youth umpires set the standard as kids enter kid-pitch baseball.',
    updatedAt: '2026-12-01T10:56:30Z',
  },
];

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
  stopDoingList: [
    'Stop running single-file batting lines where most players stand idle for half of practice.',
    'Stop permitting informal team stacking or unverified drafts in AAA, Majors, and Pony+.',
    'Stop relying on 2–3 board officers to absorb last-minute field prep and rainout recovery alone.',
    'Stop letting disrespectful comments toward youth umpires pass without immediate commissioner follow-up.',
  ],
};

export function createInitialDemoState(): ClientWorkshopState {
  const ideaAuthors: Record<string, { name: string; role: string }> = {};
  const memberById = new Map(DEMO_MEMBERS.map((m) => [m.id, m]));
  for (const idea of DEMO_IDEAS) {
    const m = memberById.get(idea.authorId);
    if (m) ideaAuthors[idea.id] = { name: m.name, role: m.role };
  }

  return {
    config: structuredClone(DEFAULT_CONFIG),
    memberCount: DEMO_MEMBERS.length,
    submittedEx1Count: DEMO_MEMBERS.length,
    mySubmission: {
      words: {
        Premier: ['Consistency', 'Field Pride', 'Preparedness'],
        'Developmental & Player Growth': ['Skill Ladder', 'Confidence', 'Reps'],
        'Character & Value-Driven': ['Sportsmanship', 'Effort', 'Accountability'],
        'Community & Inclusive': ['Neighbors', 'Access', 'Belonging'],
        'Full Potential, Fun Learning & Healthy Competition': ['Wanting More', 'Parity', 'Joy'],
      },
      submitted: true,
    },
    ex1Pulse: structuredClone(DEMO_PULSE),
    synthesis1Shared: structuredClone(DEMO_SYNTHESIS1_SHARED),
    ideas: DEMO_IDEAS.map((i) => ({ ...i, isOwn: i.authorId === 'demo-1' })),
    priorityCandidatesResult: structuredClone(DEMO_CANDIDATES_RESULT),
    customCandidates: [],
    myPriorityVote: {
      picks: ['demo-cand-1', 'demo-cand-3'],
      rationale:
        'Great coaches and sustainable volunteer crews are the two levers that improve every single family’s season.',
    },
    priorityVotesShared: DEMO_VOTES.map((v) => ({
      picks: v.picks,
      rationale: v.rationale,
      isOwn: v.memberId === 'demo-1',
    })),
    priorityVoterCount: DEMO_VOTES.length,
    roadmap: structuredClone(DEMO_ROADMAP),
    authStatus: { hasEnvPasscode: false, isClaimed: true },
    viewer: { member: structuredClone(DEMO_MEMBERS[0]), isFacilitator: true },
    facilitatorData: {
      members: structuredClone(DEMO_MEMBERS),
      submittedMemberIds: DEMO_MEMBERS.map((m) => m.id),
      synthesis1Facilitator: structuredClone(DEMO_SYNTHESIS1_FACILITATOR),
      priorityVotesNamed: structuredClone(DEMO_VOTES),
      ideaAuthors,
    },
  };
}
