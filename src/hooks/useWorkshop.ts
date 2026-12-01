import { useCallback, useEffect, useRef, useState } from 'react';
import { createInitialDemoState } from '../data/demoData.ts';
import { DEFAULT_CONFIG } from '../shared/constants.ts';
import type {
  ClientWorkshopState,
  IdeaType,
  Member,
  SessionConfig,
} from '../shared/types.ts';

const EMPTY_INITIAL_STATE: ClientWorkshopState = {
  config: DEFAULT_CONFIG,
  memberCount: 0,
  submittedEx1Count: 0,
  mySubmission: null,
  ex1Pulse: null,
  synthesis1Shared: null,
  ideas: [],
  priorityCandidatesResult: null,
  customCandidates: [],
  myPriorityVote: null,
  priorityVotesShared: [],
  priorityVoterCount: 0,
  roadmap: null,
  authStatus: { hasEnvPasscode: false, isClaimed: false },
  viewer: { member: null, isFacilitator: false },
  facilitatorData: null,
};

// The signed session token is kept in localStorage so a reload, a locked phone or a
// reopened link keeps the member's seat. It expires server-side after 24 hours and is
// replaced on facilitator lock and session reset. Storage can be unavailable (private
// mode, blocked site data), so every access is guarded and the app still works without it.
const TOKEN_STORAGE_KEY = 'ward14-workshop-token';

function readStoredToken(): string | null {
  try {
    return window.localStorage.getItem(TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

function writeStoredToken(token: string | null): void {
  try {
    if (token) {
      window.localStorage.setItem(TOKEN_STORAGE_KEY, token);
    } else {
      window.localStorage.removeItem(TOKEN_STORAGE_KEY);
    }
  } catch {
    // Storage unavailable: the token still lives in memory for this page.
  }
}

export interface SynthesisProgressState {
  stage: 1 | 2 | 3 | null;
  message: string;
  error: string | null;
}

export function useWorkshop() {
  const [liveState, setLiveState] = useState<ClientWorkshopState>(EMPTY_INITIAL_STATE);
  const [loading, setLoading] = useState(true);
  const [connected, setConnected] = useState(false);

  const [token, setToken] = useState<string | null>(readStoredToken);
  const tokenRef = useRef<string | null>(token);
  // Bumped on every token change; the server echoes it on WebSocket states so frames
  // built from an older identity (e.g. a broadcast racing a join) are ignored.
  const authSeqRef = useRef(0);

  // Identity comes from the server's verified view of our token, never from local guesses.
  const currentMember: Member | null = liveState.viewer.member;
  const isFacilitator = liveState.viewer.isFacilitator;

  // Facilitator-only local rehearsal demo mode (never writes to live server)
  const [demoMode, setDemoMode] = useState(false);
  const [demoState, setDemoState] = useState<ClientWorkshopState>(() => createInitialDemoState());

  // Facilitator projector-safe presentation toggle
  const [projectorMode, setProjectorMode] = useState(false);

  const [synthProgress, setSynthProgress] = useState<SynthesisProgressState>({
    stage: null,
    message: '',
    error: null,
  });

  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimerRef = useRef<number | null>(null);

  const sendAuth = useCallback((ws: WebSocket) => {
    ws.send(JSON.stringify({ type: 'auth', token: tokenRef.current, seq: authSeqRef.current }));
  }, []);

  const updateToken = useCallback(
    (nextToken: string | null) => {
      tokenRef.current = nextToken;
      authSeqRef.current += 1;
      setToken(nextToken);
      writeStoredToken(nextToken);
      if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
        sendAuth(wsRef.current);
      }
    },
    [sendAuth]
  );

  // Facilitator-only modes end if facilitator access goes away (lock, expiry, restart).
  useEffect(() => {
    if (!isFacilitator) {
      setDemoMode(false);
      setProjectorMode(false);
    }
  }, [isFacilitator]);

  const authHeaders = useCallback((): Record<string, string> => {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (tokenRef.current) {
      headers.Authorization = `Bearer ${tokenRef.current}`;
    }
    return headers;
  }, []);

  // Fetch initial state + connect WebSocket with auto-reconnect
  useEffect(() => {
    let cancelled = false;

    async function fetchInitial() {
      try {
        const res = await fetch('/api/state', { headers: authHeaders() });
        if (res.ok && !cancelled) {
          const data = (await res.json()) as ClientWorkshopState;
          setLiveState(data);
        }
      } catch {
        // WebSocket reconnect will sync state
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    fetchInitial();

    function connectWs() {
      if (cancelled) return;
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const ws = new WebSocket(`${protocol}//${window.location.host}/ws`);
      wsRef.current = ws;

      ws.onopen = () => {
        if (cancelled) return;
        setConnected(true);
        sendAuth(ws);
      };

      ws.onmessage = (event) => {
        if (cancelled) return;
        try {
          const msg = JSON.parse(event.data as string) as {
            type?: string;
            seq?: number;
            state?: ClientWorkshopState;
          };
          if (msg.type === 'state' && msg.state && msg.seq === authSeqRef.current) {
            setLiveState(msg.state);
            setLoading(false);
          }
        } catch {
          // Ignore malformed message
        }
      };

      ws.onclose = () => {
        if (cancelled) return;
        setConnected(false);
        reconnectTimerRef.current = window.setTimeout(connectWs, 2000);
      };

      ws.onerror = () => {
        ws.close();
      };
    }

    connectWs();

    return () => {
      cancelled = true;
      if (reconnectTimerRef.current !== null) {
        window.clearTimeout(reconnectTimerRef.current);
      }
      wsRef.current?.close();
    };
  }, [authHeaders, sendAuth]);

  const activeState = demoMode ? demoState : liveState;
  const activeMember = demoMode
    ? { id: 'demo-1', name: 'Dan Kowalski (Demo)', role: 'President', joinedAt: '' }
    : currentMember;

  // --- Member Actions ---

  const joinWorkshop = useCallback(
    async (name: string, role: string): Promise<{ ok: boolean; error?: string }> => {
      if (demoMode) {
        return { ok: true };
      }
      try {
        const res = await fetch('/api/members/join', {
          method: 'POST',
          headers: authHeaders(),
          body: JSON.stringify({ name, role }),
        });
        const data = (await res.json()) as {
          error?: string;
          member?: Member;
          token?: string;
          isFacilitator?: boolean;
          state?: ClientWorkshopState;
        };
        if (!res.ok) return { ok: false, error: data.error ?? 'Could not join workshop.' };
        if (data.token) updateToken(data.token);
        if (data.state) setLiveState(data.state);
        return { ok: true };
      } catch {
        return { ok: false, error: 'Network error while joining. Please try again.' };
      }
    },
    [authHeaders, demoMode, updateToken]
  );

  const submitExercise1 = useCallback(
    async (
      words: Record<string, [string, string, string]>
    ): Promise<{ ok: boolean; error?: string }> => {
      if (demoMode) {
        setDemoState((prev) => ({
          ...prev,
          mySubmission: { words, submitted: true },
        }));
        return { ok: true };
      }
      try {
        const res = await fetch('/api/exercise1/submit', {
          method: 'POST',
          headers: authHeaders(),
          body: JSON.stringify({ words }),
        });
        const data = (await res.json()) as { error?: string; state?: ClientWorkshopState };
        if (!res.ok) return { ok: false, error: data.error ?? 'Could not save words.' };
        if (data.state) setLiveState(data.state);
        return { ok: true };
      } catch {
        return { ok: false, error: 'Network error while submitting. Please try again.' };
      }
    },
    [authHeaders, demoMode]
  );

  const addIdea = useCallback(
    async (type: IdeaType, text: string): Promise<{ ok: boolean; error?: string }> => {
      if (demoMode) {
        const trimmed = text.trim();
        if (trimmed.length < 2) return { ok: false, error: 'Enter a brief idea first.' };
        setDemoState((prev) => ({
          ...prev,
          ideas: [
            {
              id: `demo-idea-${Date.now()}`,
              type,
              text: trimmed,
              authorId: 'demo-1',
              authorLabel: 'Your Card',
              votes: ['demo-1'],
              createdAt: new Date().toISOString(),
              isOwn: true,
            },
            ...prev.ideas,
          ],
        }));
        return { ok: true };
      }
      try {
        const res = await fetch('/api/ideas', {
          method: 'POST',
          headers: authHeaders(),
          body: JSON.stringify({ type, text }),
        });
        const data = (await res.json()) as { error?: string };
        if (!res.ok) return { ok: false, error: data.error ?? 'Could not post idea.' };
        return { ok: true };
      } catch {
        return { ok: false, error: 'Network error while posting idea.' };
      }
    },
    [authHeaders, demoMode]
  );

  const toggleIdeaVote = useCallback(
    async (ideaId: string): Promise<{ ok: boolean; error?: string }> => {
      if (demoMode) {
        setDemoState((prev) => ({
          ...prev,
          ideas: prev.ideas.map((idea) => {
            if (idea.id !== ideaId) return idea;
            const has = idea.votes.includes('demo-1');
            return {
              ...idea,
              votes: has
                ? idea.votes.filter((v) => v !== 'demo-1')
                : [...idea.votes, 'demo-1'],
            };
          }),
        }));
        return { ok: true };
      }
      try {
        const res = await fetch(`/api/ideas/${encodeURIComponent(ideaId)}/vote`, {
          method: 'POST',
          headers: authHeaders(),
        });
        const data = (await res.json()) as { error?: string };
        if (!res.ok) return { ok: false, error: data.error ?? 'Could not update vote.' };
        return { ok: true };
      } catch {
        return { ok: false, error: 'Network error while voting.' };
      }
    },
    [authHeaders, demoMode]
  );

  const removeIdea = useCallback(
    async (ideaId: string): Promise<{ ok: boolean; error?: string }> => {
      if (demoMode) {
        setDemoState((prev) => ({
          ...prev,
          ideas: prev.ideas.filter((i) => i.id !== ideaId),
        }));
        return { ok: true };
      }
      try {
        const res = await fetch(`/api/ideas/${encodeURIComponent(ideaId)}`, {
          method: 'DELETE',
          headers: authHeaders(),
        });
        const data = (await res.json()) as { error?: string };
        if (!res.ok) return { ok: false, error: data.error ?? 'Could not delete card.' };
        return { ok: true };
      } catch {
        return { ok: false, error: 'Network error while deleting card.' };
      }
    },
    [authHeaders, demoMode]
  );

  const submitPriorityVote = useCallback(
    async (picks: string[], rationale: string): Promise<{ ok: boolean; error?: string }> => {
      if (demoMode) {
        setDemoState((prev) => {
          const filteredShared = prev.priorityVotesShared.filter((v) => !v.isOwn);
          const nextShared = [...filteredShared, { picks, rationale, isOwn: true }];
          const nextNamed = prev.facilitatorData
            ? [
                ...prev.facilitatorData.priorityVotesNamed.filter((v) => v.memberId !== 'demo-1'),
                {
                  memberId: 'demo-1',
                  name: 'Dan Kowalski',
                  role: 'President',
                  picks,
                  rationale,
                  updatedAt: new Date().toISOString(),
                },
              ]
            : [];
          return {
            ...prev,
            myPriorityVote: { picks, rationale },
            priorityVotesShared: nextShared,
            priorityVoterCount: nextShared.length,
            facilitatorData: prev.facilitatorData
              ? { ...prev.facilitatorData, priorityVotesNamed: nextNamed }
              : null,
          };
        });
        return { ok: true };
      }
      try {
        const res = await fetch('/api/priorities/vote', {
          method: 'POST',
          headers: authHeaders(),
          body: JSON.stringify({ picks, rationale }),
        });
        const data = (await res.json()) as { error?: string; state?: ClientWorkshopState };
        if (!res.ok) return { ok: false, error: data.error ?? 'Could not save vote.' };
        if (data.state) setLiveState(data.state);
        return { ok: true };
      } catch {
        return { ok: false, error: 'Network error while saving vote.' };
      }
    },
    [authHeaders, demoMode]
  );

  // --- Facilitator Auth & Controls ---

  const claimFacilitator = useCallback(
    async (passcode: string): Promise<{ ok: boolean; error?: string }> => {
      try {
        const res = await fetch('/api/facilitator/claim', {
          method: 'POST',
          headers: authHeaders(),
          body: JSON.stringify({ passcode }),
        });
        const data = (await res.json()) as {
          error?: string;
          token?: string;
          state?: ClientWorkshopState;
        };
        if (!res.ok) return { ok: false, error: data.error ?? 'Could not set passcode.' };
        if (data.token) updateToken(data.token);
        if (data.state) setLiveState(data.state);
        return { ok: true };
      } catch {
        return { ok: false, error: 'Network error while claiming facilitator access.' };
      }
    },
    [authHeaders, updateToken]
  );

  const loginFacilitator = useCallback(
    async (passcode: string): Promise<{ ok: boolean; error?: string }> => {
      try {
        const res = await fetch('/api/facilitator/login', {
          method: 'POST',
          headers: authHeaders(),
          body: JSON.stringify({ passcode }),
        });
        const data = (await res.json()) as {
          error?: string;
          token?: string;
          state?: ClientWorkshopState;
        };
        if (!res.ok) return { ok: false, error: data.error ?? 'Invalid passcode.' };
        if (data.token) updateToken(data.token);
        if (data.state) setLiveState(data.state);
        return { ok: true };
      } catch {
        return { ok: false, error: 'Network error while unlocking facilitator mode.' };
      }
    },
    [authHeaders, updateToken]
  );

  const logoutFacilitator = useCallback(async () => {
    setDemoMode(false);
    setProjectorMode(false);
    try {
      const res = await fetch('/api/facilitator/logout', {
        method: 'POST',
        headers: authHeaders(),
      });
      const data = (await res.json()) as {
        token?: string | null;
        state?: ClientWorkshopState;
      };
      updateToken(data.token ?? null);
      if (data.state) setLiveState(data.state);
    } catch {
      // Lock locally even if the server is unreachable: drop facilitator claims from the token.
      updateToken(null);
      setLiveState((prev) => ({
        ...prev,
        viewer: { ...prev.viewer, isFacilitator: false },
        facilitatorData: null,
      }));
    }
  }, [authHeaders, updateToken]);

  const updateConfig = useCallback(
    async (config: SessionConfig): Promise<{ ok: boolean; error?: string }> => {
      if (demoMode) {
        setDemoState((prev) => ({ ...prev, config }));
        return { ok: true };
      }
      try {
        const res = await fetch('/api/facilitator/config', {
          method: 'PUT',
          headers: authHeaders(),
          body: JSON.stringify(config),
        });
        const data = (await res.json()) as { error?: string; state?: ClientWorkshopState };
        if (!res.ok) return { ok: false, error: data.error ?? 'Could not save configuration.' };
        if (data.state) setLiveState(data.state);
        return { ok: true };
      } catch {
        return { ok: false, error: 'Network error while saving settings.' };
      }
    },
    [authHeaders, demoMode]
  );

  const addCustomPriority = useCallback(
    async (title: string, description: string): Promise<{ ok: boolean; error?: string }> => {
      if (demoMode) {
        setDemoState((prev) => ({
          ...prev,
          customCandidates: [
            ...prev.customCandidates,
            {
              id: `demo-custom-${Date.now()}`,
              title: title.trim(),
              description: description.trim(),
              origin: 'Added by Facilitator',
              isCustom: true,
            },
          ],
        }));
        return { ok: true };
      }
      try {
        const res = await fetch('/api/facilitator/candidates/custom', {
          method: 'POST',
          headers: authHeaders(),
          body: JSON.stringify({ title, description }),
        });
        const data = (await res.json()) as { error?: string };
        if (!res.ok) return { ok: false, error: data.error ?? 'Could not add priority option.' };
        return { ok: true };
      } catch {
        return { ok: false, error: 'Network error while adding custom priority.' };
      }
    },
    [authHeaders, demoMode]
  );

  const triggerSynthesis = useCallback(
    async (stage: 1 | 2 | 3): Promise<{ ok: boolean; error?: string }> => {
      const stageMessages: Record<1 | 2 | 3, string> = {
        1: 'Analyzing pillar themes & facilitator lens in parallel, then verifying every receipt against board entries…',
        2: 'Clustering top-voted Start, Stop & Reimagine cards into 5–6 actionable Priority Candidates…',
        3: 'Drafting the 2027 Strategic Action Plan from all three workshop exercises…',
      };

      setSynthProgress({ stage, message: stageMessages[stage], error: null });

      if (demoMode) {
        await new Promise((r) => setTimeout(r, 900));
        setDemoState((prev) => {
          const fresh = createInitialDemoState();
          if (stage === 1) {
            return {
              ...prev,
              synthesis1Shared: { ...fresh.synthesis1Shared!, generatedAt: new Date().toISOString() },
              facilitatorData: prev.facilitatorData
                ? {
                    ...prev.facilitatorData,
                    synthesis1Facilitator: {
                      ...fresh.facilitatorData!.synthesis1Facilitator!,
                      generatedAt: new Date().toISOString(),
                    },
                  }
                : null,
            };
          }
          if (stage === 2) {
            return {
              ...prev,
              priorityCandidatesResult: {
                ...fresh.priorityCandidatesResult!,
                generatedAt: new Date().toISOString(),
              },
            };
          }
          return {
            ...prev,
            roadmap: { ...fresh.roadmap!, generatedAt: new Date().toISOString() },
          };
        });
        setSynthProgress({ stage: null, message: '', error: null });
        return { ok: true };
      }

      try {
        const res = await fetch(`/api/facilitator/synthesize/${stage}`, {
          method: 'POST',
          headers: authHeaders(),
        });
        const data = (await res.json()) as { error?: string; state?: ClientWorkshopState };
        if (!res.ok) {
          const errMsg =
            data.error ??
            'The AI synthesis encountered an error. Any previous synthesis has been preserved—please retry.';
          setSynthProgress({ stage: null, message: '', error: errMsg });
          return { ok: false, error: errMsg };
        }
        if (data.state) setLiveState(data.state);
        setSynthProgress({ stage: null, message: '', error: null });
        return { ok: true };
      } catch {
        const errMsg =
          'Connection interrupted during synthesis. Any existing synthesis is still intact—please retry.';
        setSynthProgress({ stage: null, message: '', error: errMsg });
        return { ok: false, error: errMsg };
      }
    },
    [authHeaders, demoMode]
  );

  const clearSynthError = useCallback(() => {
    setSynthProgress((prev) => ({ ...prev, error: null }));
  }, []);

  const resetLiveSession = useCallback(async (): Promise<{ ok: boolean; error?: string }> => {
    if (demoMode) {
      setDemoState(createInitialDemoState());
      return { ok: true };
    }
    try {
      const res = await fetch('/api/facilitator/reset', {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({ confirmText: 'RESET' }),
      });
      const data = (await res.json()) as {
        error?: string;
        token?: string;
        state?: ClientWorkshopState;
      };
      if (!res.ok) return { ok: false, error: data.error ?? 'Could not reset session.' };
      if (data.token) updateToken(data.token);
      if (data.state) setLiveState(data.state);
      return { ok: true };
    } catch {
      return { ok: false, error: 'Network error while resetting session.' };
    }
  }, [authHeaders, demoMode, updateToken]);

  const toggleDemoMode = useCallback(() => {
    if (!isFacilitator) return;
    setDemoMode((prev) => {
      if (!prev) {
        setDemoState(createInitialDemoState());
      }
      return !prev;
    });
  }, [isFacilitator]);

  return {
    state: activeState,
    loading,
    connected,
    token,
    currentMember: activeMember,
    isFacilitator,
    demoMode,
    projectorMode,
    setProjectorMode,
    toggleDemoMode,
    synthProgress,
    clearSynthError,
    joinWorkshop,
    submitExercise1,
    addIdea,
    toggleIdeaVote,
    removeIdea,
    submitPriorityVote,
    claimFacilitator,
    loginFacilitator,
    logoutFacilitator,
    updateConfig,
    addCustomPriority,
    triggerSynthesis,
    resetLiveSession,
  };
}
