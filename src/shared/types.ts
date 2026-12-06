import type { RtbView } from './rtb.ts';

export type WorkshopStage = 'welcome' | 'ex1' | 'ideas' | 'priorities';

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
  keepDoingList: string[];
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
  // Facilitator-only live word counts per pillar; always null for members
  ex1Pulse: PillarCodeMetrics[] | null;
  // Optional personal moments from Ward Up!, no names; same visibility as ex1Pulse
  ex1Moments: string[] | null;
  synthesis1Shared: Synthesis1Shared | null;
  // Rose / Thorn / Bud: everything this viewer may see in the current phase
  rtb: RtbView;
  roadmap: StrategicRoadmap | null;
  authStatus: AuthBootstrapStatus;
  // Where the workshop data lives. persistent=false means a server restart can wipe it.
  storage: {
    persistent: boolean;
    empty: boolean;
    // Cloud Storage backup status (facilitator only)
    cloud?: { enabled: boolean; lastSavedAt: string | null; lastError: string | null; restoredAt: string | null } | null;
  };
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
  } | null;
}
