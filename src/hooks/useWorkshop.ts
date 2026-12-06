import { useCallback, useEffect, useRef, useState } from 'react';
import { DEMO_MEMBER_IDS, createDemoRtbStore, createInitialDemoState } from '../data/demoData.ts';
import { DEFAULT_CONFIG } from '../shared/constants.ts';
import {
  applyPriorityAction,
  buildRtbView,
  deleteCard,
  setDone,
  setPhase,
  submitVote,
  upsertCard,
} from '../shared/rtb.ts';
import type { PriorityAction, RtbPhase, RtbPicks, RtbStore, RtbType } from '../shared/rtb.ts';
import type { ClientWorkshopState, Member, SessionConfig } from '../shared/types.ts';

const EMPTY_INITIAL_STATE: ClientWorkshopState = {
  config: DEFAULT_CONFIG,
  memberCount: 0,
  submittedEx1Count: 0,
  mySubmission: null,
  ex1Pulse: null,
  ex1Moments: null,
  synthesis1Shared: null,
  rtb: {
    phase: 'post',
    myCards: [],
    myDone: false,
    doneCount: 0,
    myVote: null,
    votedCount: 0,
    voteCards: [],
    liveCards: null,
    results: null,
    priorities: null,
    priorityUndoCount: 0,
  },
  roadmap: null,
  authStatus: { hasEnvPasscode: false, isClaimed: false },
  storage: { persistent: true, empty: false },
  viewer: { member: null, isFacilitator: false },
  facilitatorData: null,
};

// The signed session token is kept in localStorage so a reload, a locked phone or a
// reopened link keeps the member's seat. It expires server-side after 24 hours and is
// replaced on facilitator lock and session reset. Storage can be unavailable (private
// mode, blocked site data), so every access is guarded and the app still works without it.
const TOKEN_STORAGE_KEY = 'ward14-workshop-token';
const BACKUP_STORAGE_KEY = 'ward14-workshop-backup';

export interface WorkshopSnapshot {
  app: 'ward14-workshop';
  version: 1;
  exportedAt: string;
  kv: Array<{ key: string; value: string }>;
  members: unknown[];
  ex1: unknown[];
}

export interface LocalBackup {
  savedAt: string;
  members: number;
  cards: number;
  snapshot: WorkshopSnapshot;
}

function readLocalBackup(): LocalBackup | null {
  try {
    const raw = window.localStorage.getItem(BACKUP_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as LocalBackup) : null;
  } catch {
    return null;
  }
}

function writeLocalBackup(snapshot: WorkshopSnapshot): LocalBackup | null {
  let cards = 0;
  try {
    const rtb = snapshot.kv.find((r) => r.key === 'rtb');
    cards = rtb ? ((JSON.parse(rtb.value) as { cards?: unknown[] }).cards?.length ?? 0) : 0;
  } catch {
    cards = 0;
  }
  const backup: LocalBackup = { savedAt: new Date().toISOString(), members: snapshot.members.length, cards, snapshot };
  try {
    window.localStorage.setItem(BACKUP_STORAGE_KEY, JSON.stringify(backup));
    return backup;
  } catch {
    return null;
  }
}

function clearLocalBackup(): void {
  try {
    window.localStorage.removeItem(BACKUP_STORAGE_KEY);
  } catch {
    // Storage unavailable
  }
}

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
  stage: 1 | 3 | null;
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
  // The rehearsal's Rose / Thorn / Bud store, run through the same rules as the server
  const demoRtbRef = useRef<RtbStore>(createDemoRtbStore());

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
          const data = (await res.json()) as ClientWorkshopState & { token?: string };
          // The server renews a valid sign-in on every load (30 days), so pre-work over days stays signed in.
          const { token: renewed, ...nextState } = data;
          if (renewed) updateToken(renewed);
          setLiveState(nextState);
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
          // After a backup restore the server asks every screen to sign in again with its saved token.
          if (msg.type === 'reauth') {
            sendAuth(ws);
            return;
          }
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
  }, [authHeaders, sendAuth, updateToken]);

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

  // --- Rose / Thorn / Bud ---

  type ActionResult = { ok: boolean; error?: string };

  // Demo: apply the same rule function to the local store, then rebuild the view.
  const runDemoRtb = useCallback(
    (change: (store: RtbStore) => { ok: true } | { ok: false; error: string }): ActionResult => {
      const store = structuredClone(demoRtbRef.current);
      const result = change(store);
      if (!result.ok) return { ok: false, error: result.error };
      demoRtbRef.current = store;
      setDemoState((prev) => ({ ...prev, rtb: buildRtbView(store, 'demo-1', DEMO_MEMBER_IDS, true) }));
      return { ok: true };
    },
    []
  );

  const callRtb = useCallback(
    async (url: string, method: string, body?: unknown): Promise<ActionResult> => {
      try {
        const res = await fetch(url, {
          method,
          headers: authHeaders(),
          body: body === undefined ? undefined : JSON.stringify(body),
        });
        const data = (await res.json()) as { error?: string; state?: ClientWorkshopState };
        if (!res.ok) return { ok: false, error: data.error ?? 'Something went wrong. Please try again.' };
        if (data.state) setLiveState(data.state);
        return { ok: true };
      } catch {
        return { ok: false, error: 'Network error. Please try again.' };
      }
    },
    [authHeaders]
  );

  const saveCard = useCallback(
    (type: RtbType, position: number, part1: string, part2: string): Promise<ActionResult> =>
      demoMode
        ? Promise.resolve(
            runDemoRtb((st) =>
              upsertCard(st, 'demo-1', { type, position, part1, part2 }, () => `demo-card-${Date.now()}`, new Date().toISOString())
            )
          )
        : callRtb('/api/rtb/cards', 'PUT', { type, position, part1, part2 }),
    [callRtb, demoMode, runDemoRtb]
  );

  const removeCard = useCallback(
    (type: RtbType, position: number): Promise<ActionResult> =>
      demoMode
        ? Promise.resolve(runDemoRtb((st) => deleteCard(st, 'demo-1', type, position)))
        : callRtb(`/api/rtb/cards/${encodeURIComponent(type)}?position=${position}`, 'DELETE'),
    [callRtb, demoMode, runDemoRtb]
  );

  const setPostDone = useCallback(
    (done: boolean): Promise<ActionResult> =>
      demoMode
        ? Promise.resolve(runDemoRtb((st) => setDone(st, 'demo-1', done)))
        : callRtb('/api/rtb/done', 'POST', { done }),
    [callRtb, demoMode, runDemoRtb]
  );

  const submitRtbVote = useCallback(
    (picks: RtbPicks): Promise<ActionResult> =>
      demoMode
        ? Promise.resolve(runDemoRtb((st) => submitVote(st, 'demo-1', picks)))
        : callRtb('/api/rtb/vote', 'POST', { picks }),
    [callRtb, demoMode, runDemoRtb]
  );

  const setRtbPhase = useCallback(
    (phase: RtbPhase): Promise<ActionResult> =>
      demoMode
        ? Promise.resolve(runDemoRtb((st) => setPhase(st, phase)))
        : callRtb('/api/facilitator/rtb/phase', 'POST', { phase }),
    [callRtb, demoMode, runDemoRtb]
  );

  const priorityAction = useCallback(
    (action: PriorityAction): Promise<ActionResult> =>
      demoMode
        ? Promise.resolve(runDemoRtb((st) => applyPriorityAction(st, action, () => `demo-${Date.now()}`)))
        : callRtb('/api/facilitator/priorities', 'POST', { action }),
    [callRtb, demoMode, runDemoRtb]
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

  const triggerSynthesis = useCallback(
    async (stage: 1 | 3): Promise<{ ok: boolean; error?: string }> => {
      const stageMessages: Record<1 | 3, string> = {
        1: 'Analyzing pillar themes & facilitator lens in parallel, then verifying every receipt against board entries…',
        3: 'Drafting the 2027 Strategic Action Plan from the board’s priorities…',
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
      demoRtbRef.current = createDemoRtbStore();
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
      // An intentional reset: forget the old backup so it isn't offered as a "restore" later.
      clearLocalBackup();
      setLocalBackup(null);
      if (data.token) updateToken(data.token);
      if (data.state) setLiveState(data.state);
      return { ok: true };
    } catch {
      return { ok: false, error: 'Network error while resetting session.' };
    }
  }, [authHeaders, demoMode, updateToken]);

  // --- Backup & restore -----------------------------------------------------------------
  // The facilitator's browser keeps a fresh copy of all workshop data. If the server's disk is
  // wiped (e.g. a Cloud Run restart without a volume), the facilitator restores it in one click.
  const [localBackup, setLocalBackup] = useState<LocalBackup | null>(readLocalBackup);
  const liveIsFacilitator = Boolean(liveState.viewer?.isFacilitator);
  const liveEmpty = liveState.storage?.empty ?? true;
  useEffect(() => {
    if (!liveIsFacilitator || liveEmpty) return;
    // Debounced: one backup a few seconds after the latest change.
    const timer = window.setTimeout(async () => {
      try {
        const res = await fetch('/api/facilitator/backup', { headers: authHeaders() });
        if (!res.ok) return;
        const snapshot = (await res.json()) as WorkshopSnapshot;
        const saved = writeLocalBackup(snapshot);
        if (saved) setLocalBackup(saved);
      } catch {
        // Offline: keep the previous backup.
      }
    }, 3000);
    return () => window.clearTimeout(timer);
  }, [liveState, liveIsFacilitator, liveEmpty, authHeaders]);

  const restoreBackup = useCallback(
    async (snapshot: unknown): Promise<{ ok: boolean; error?: string }> => {
      try {
        const res = await fetch('/api/facilitator/restore', {
          method: 'POST',
          headers: authHeaders(),
          body: JSON.stringify({ snapshot }),
        });
        const data = (await res.json()) as { error?: string; token?: string; state?: ClientWorkshopState };
        if (!res.ok) return { ok: false, error: data.error ?? 'Could not restore the backup.' };
        if (data.token) updateToken(data.token);
        if (data.state) setLiveState(data.state);
        return { ok: true };
      } catch {
        return { ok: false, error: 'Network error while restoring.' };
      }
    },
    [authHeaders, updateToken]
  );

  const downloadBackup = useCallback(async (): Promise<{ ok: boolean; error?: string }> => {
    try {
      const res = await fetch('/api/facilitator/backup', { headers: authHeaders() });
      if (!res.ok) return { ok: false, error: 'Could not create a backup.' };
      const snapshot = await res.text();
      const url = URL.createObjectURL(new Blob([snapshot], { type: 'application/json' }));
      const a = document.createElement('a');
      a.href = url;
      a.download = `14th-ward-workshop-backup-${new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-')}.json`;
      a.click();
      URL.revokeObjectURL(url);
      return { ok: true };
    } catch {
      return { ok: false, error: 'Network error while creating a backup.' };
    }
  }, [authHeaders]);

  const toggleDemoMode = useCallback(() => {
    if (!isFacilitator) return;
    setDemoMode((prev) => {
      if (!prev) {
        demoRtbRef.current = createDemoRtbStore();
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
    saveCard,
    removeCard,
    setPostDone,
    submitRtbVote,
    setRtbPhase,
    priorityAction,
    claimFacilitator,
    loginFacilitator,
    logoutFacilitator,
    updateConfig,
    triggerSynthesis,
    resetLiveSession,
    localBackup,
    restoreBackup,
    downloadBackup,
  };
}
