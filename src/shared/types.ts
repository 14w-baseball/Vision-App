export type WorkshopStage = 'welcome' | 'ex1' | 'ex2' | 'ex3' | 'plan';

export interface PillarConfig {
  name: string;
  source: string;
  hint: string;
}

export interface SessionConfig {
  vision: string;
  mission: string;
  pillars: PillarConfig[];
}

export interface Member {
  id: string;
  name: string;
  role: string;
  joinedAt: string;
}

export interface Exercise1Submission {
  memberId: string;
  name: string;
  role: string;
  words: Record<string, [string, string, string]>;
  submitted: boolean;
  updatedAt: string;
}

export interface WordFrequencyItem {
  word: string;
  count: number;
  unique_members: number;
}

export interface PillarCodeMetrics {
  pillar: string;
  total_words: number;
  member_count: number;
  word_frequency: WordFrequencyItem[];
}

export interface SharedReceipt {
  word: string;
}

export interface NamedReceipt {
  member: string;
  role: string;
  word: string;
}

export interface SharedCluster {
  cluster_label: string;
  word_count: number;
  unique_member_count: number;
  receipts: SharedReceipt[];
}

export interface NamedCluster {
  cluster_label: string;
  word_count: number;
  unique_member_count: number;
  receipts: NamedReceipt[];
}

export interface SharedOutlier {
  word: string;
  note: string;
}

export interface NamedOutlier {
  member: string;
  role: string;
  word: string;
  note: string;
}

export interface SharedPillarSynthesis {
  pillar_name: string;
  total_words: number;
  member_count: number;
  consensus_words: string[];
  clusters: SharedCluster[];
  fourth_cluster: SharedCluster | null;
  outliers: SharedOutlier[];
  what_this_tells_us: string;
  bridge_question: string;
}

export interface NamedPillarSynthesis {
  pillar_name: string;
  total_words: number;
  member_count: number;
  consensus_words: string[];
  clusters: NamedCluster[];
  fourth_cluster: NamedCluster | null;
  outliers: NamedOutlier[];
  what_this_tells_us: string;
  bridge_question: string;
}

export interface FacilitatorLens {
  fault_lines: string[];
  role_silos: string[];
  latent_themes: string[];
  whats_missing: string[];
}

export interface Synthesis1Shared {
  generatedAt: string;
  submittedMemberCount: number;
  pillars: SharedPillarSynthesis[];
}

export interface Synthesis1Facilitator {
  generatedAt: string;
  submittedMemberCount: number;
  pillars: NamedPillarSynthesis[];
  facilitator_lens: FacilitatorLens;
}

export type IdeaType = 'start' | 'stop' | 'reimagine';

export interface IdeaCard {
  id: string;
  type: IdeaType;
  text: string;
  authorId: string;
  authorLabel: string;
  votes: string[];
  createdAt: string;
  isOwn?: boolean;
}

export interface PriorityCandidate {
  id: string;
  title: string;
  description: string;
  origin: string;
  isCustom?: boolean;
}

export interface PriorityCandidatesResult {
  generatedAt: string;
  bridgeSummary: string;
  candidates: PriorityCandidate[];
}

export interface PriorityVote {
  memberId: string;
  name: string;
  role: string;
  picks: string[];
  rationale: string;
  updatedAt: string;
}

export interface SharedPriorityVoteSummary {
  picks: string[];
  rationale: string;
  isOwn?: boolean;
}

export interface StrategicInitiative {
  focusArea: string;
  initiative: string;
  timeline: string;
  owner: string;
  successMetric: string;
}

export interface StrategicRoadmap {
  generatedAt: string;
  visionMissionAlignment: {
    assessment: string;
    recommendedVision: string;
    recommendedMission: string;
  };
  focusAreas: Array<{
    title: string;
    whyItMatters: string;
  }>;
  initiatives: StrategicInitiative[];
  stopDoingList: string[];
}

export interface AuthBootstrapStatus {
  hasEnvPasscode: boolean;
  isClaimed: boolean;
}

export interface ClientWorkshopState {
  config: SessionConfig;
  memberCount: number;
  submittedEx1Count: number;
  mySubmission: {
    words: Record<string, [string, string, string]>;
    submitted: boolean;
  } | null;
  // Rule R5: null until current member has submitted (or caller is facilitator)
  ex1Pulse: PillarCodeMetrics[] | null;
  synthesis1Shared: Synthesis1Shared | null;
  ideas: IdeaCard[];
  priorityCandidatesResult: PriorityCandidatesResult | null;
  // Always includes custom facilitator additions even before Synthesis 2 runs
  customCandidates: PriorityCandidate[];
  myPriorityVote: {
    picks: string[];
    rationale: string;
  } | null;
  priorityVotesShared: SharedPriorityVoteSummary[];
  priorityVoterCount: number;
  roadmap: StrategicRoadmap | null;
  authStatus: AuthBootstrapStatus;
  // Who the server recognizes this caller as (from their verified session token)
  viewer: {
    member: Member | null;
    isFacilitator: boolean;
  };
  // Strictly null for non-facilitators; populated ONLY for verified facilitators
  facilitatorData: {
    members: Member[];
    submittedMemberIds: string[];
    synthesis1Facilitator: Synthesis1Facilitator | null;
    priorityVotesNamed: PriorityVote[];
    ideaAuthors: Record<string, { name: string; role: string }>;
  } | null;
}
