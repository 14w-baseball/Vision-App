import 'dotenv/config';
import crypto from 'node:crypto';
import http from 'node:http';
import path from 'node:path';
import express from 'express';
import type { Request, Response } from 'express';
import { WebSocketServer, WebSocket } from 'ws';
import {
  getConfig,
  getEx1Submission,
  getMember,
  getRoadmap,
  getRtbStore,
  getSynthesis1Facilitator,
  getSynthesis1Shared,
  listEx1Submissions,
  listMembers,
  resetSession,
  exportSnapshot,
  importSnapshot,
  isValidSnapshot,
  isWorkshopEmpty,
  saveConfig,
  saveEx1Submission,
  saveRoadmap,
  saveRtbStore,
  saveSynthesis1,
  upsertMember,
} from './server/db.ts';
import {
  claimFirstRunPasscode,
  getAuthBootstrapStatus,
  getClaimsFromRequest,
  signSessionToken,
  reloadSigningSecret,
  verifyFacilitatorPasscode,
  verifySessionToken,
} from './server/auth.ts';
import type { SessionClaims } from './server/auth.ts';
import { flushCloudSave, getCloudBackupStatus, restoreFromCloudIfEmpty, scheduleCloudSave } from './server/cloudBackup.ts';
import { computeCodeMetrics, runSynthesis1, runSynthesis3 } from './server/synthesis.ts';
import {
  applyPriorityAction,
  buildRtbView,
  deleteCard,
  setDone,
  setPhase,
  submitVote,
  upsertCard,
} from './src/shared/rtb.ts';
import type { RtbStore } from './src/shared/rtb.ts';
import { BOARD_ROLES, PERSONAL_MOMENT, wardUpRows } from './src/shared/constants.ts';
import type { ClientWorkshopState, PillarConfig } from './src/shared/types.ts';

const PORT = Number(process.env.PORT) || 3000;

function buildClientState(claims: SessionClaims): ClientWorkshopState {
  const config = getConfig();
  const members = listMembers();
  const memberMap = new Map(members.map((m) => [m.id, m]));

  // Verify claimed member still exists (e.g. after a session reset)
  const validMemberId =
    claims.memberId && memberMap.has(claims.memberId) ? claims.memberId : null;
  const isFacilitator = claims.isFacilitator === true;

  const submissions = listEx1Submissions();
  const submittedCount = submissions.filter((s) => s.submitted).length;
  const mySubRaw = validMemberId ? getEx1Submission(validMemberId) : null;

  const mySubmission = mySubRaw
    ? { words: mySubRaw.words, submitted: mySubRaw.submitted }
    : null;

  // The anonymous word wall: the facilitator always gets it; a member gets it only after submitting
  // their own words (so nobody can copy before writing). It holds words and counts, never names.
  const canSeeWall = isFacilitator || Boolean(mySubRaw?.submitted);
  const ex1Pulse = canSeeWall ? computeCodeMetrics(config, members, submissions).metrics : null;
  // Personal moments go on the same wall, sorted alphabetically so the order gives no hint of who wrote them.
  const ex1Moments = canSeeWall
    ? submissions
        .filter((s) => s.submitted && memberMap.has(s.memberId))
        .map((s) => s.words[PERSONAL_MOMENT.key]?.[0]?.trim() ?? '')
        .filter(Boolean)
        .sort((a, b) => a.localeCompare(b))
    : null;

  const rtb = buildRtbView(getRtbStore(), validMemberId, new Set(memberMap.keys()), isFacilitator);

  let facilitatorData: ClientWorkshopState['facilitatorData'] = null;
  if (isFacilitator) {
    facilitatorData = {
      members,
      submittedMemberIds: submissions.filter((s) => s.submitted).map((s) => s.memberId),
      synthesis1Facilitator: getSynthesis1Facilitator(),
    };
  }

  return {
    config,
    memberCount: members.length,
    submittedEx1Count: submittedCount,
    mySubmission,
    ex1Pulse,
    ex1Moments,
    synthesis1Shared: getSynthesis1Shared(),
    rtb,
    roadmap: getRoadmap(),
    authStatus: getAuthBootstrapStatus(),
    storage: (() => {
      const cloud = getCloudBackupStatus();
      return {
        // Safe across restarts when the disk is a mounted volume or the cloud backup is working.
        persistent: Boolean(process.env.DATA_DIR?.trim()) || (cloud.enabled && !cloud.lastError),
        empty: isWorkshopEmpty(),
        cloud: isFacilitator ? cloud : null,
      };
    })(),
    viewer: {
      member: validMemberId ? memberMap.get(validMemberId) ?? null : null,
      isFacilitator,
    },
    facilitatorData,
  };
}

interface AuthedSocket extends WebSocket {
  claims: SessionClaims;
  // False until the client's first 'auth' frame; unauthenticated sockets get no broadcasts.
  authed: boolean;
  // Echoes the client's latest auth sequence so it can drop states built from older claims.
  authSeq: number;
}

async function startServer() {
  // A fresh disk (Cloud Run restart, scale-to-zero, republish): bring the workshop back from Cloud Storage
  // before anyone connects. The snapshot carries the original sign-in secret, so reload it.
  if (await restoreFromCloudIfEmpty()) reloadSigningSecret();

  const app = express();
  app.use(express.json({ limit: '5mb' }));

  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: '/ws' });

  const sendState = (sock: AuthedSocket) => {
    sock.send(
      JSON.stringify({ type: 'state', seq: sock.authSeq, state: buildClientState(sock.claims) })
    );
  };

  // Every change ends here, so this is also where the Cloud Storage backup is scheduled.
  const broadcastState = () => {
    scheduleCloudSave();
    for (const client of wss.clients) {
      const sock = client as AuthedSocket;
      if (sock.authed && sock.readyState === WebSocket.OPEN) {
        sendState(sock);
      }
    }
  };

  wss.on('connection', (ws: WebSocket) => {
    const sock = ws as AuthedSocket;
    sock.claims = { memberId: null, isFacilitator: false, exp: 0 };
    sock.authed = false;
    sock.authSeq = 0;

    // The client sends an 'auth' frame (token may be null) as soon as the socket opens;
    // state is sent only after that so every frame reflects the caller's real identity.
    sock.on('message', (raw) => {
      try {
        const msg = JSON.parse(String(raw)) as {
          type?: string;
          token?: string | null;
          seq?: unknown;
        };
        if (msg.type === 'auth') {
          const verified = verifySessionToken(msg.token);
          sock.claims = verified ?? { memberId: null, isFacilitator: false, exp: 0 };
          sock.authSeq = typeof msg.seq === 'number' && Number.isFinite(msg.seq) ? msg.seq : 0;
          sock.authed = true;
          sendState(sock);
        }
      } catch {
        // Ignore malformed client frames
      }
    });
  });

  // Helper: Require authenticated facilitator (Rule R4 & R9)
  function requireFacilitator(req: Request, res: Response): SessionClaims | null {
    const claims = getClaimsFromRequest(req);
    if (!claims.isFacilitator) {
      res.status(403).json({ error: 'Facilitator access is required for this action.' });
      return null;
    }
    return claims;
  }

  // Helper: Require active joined member
  function requireMember(req: Request, res: Response): { claims: SessionClaims; memberId: string } | null {
    const claims = getClaimsFromRequest(req);
    if (!claims.memberId || !getMember(claims.memberId)) {
      res.status(401).json({ error: 'Please enter your name to join the workshop first.' });
      return null;
    }
    return { claims, memberId: claims.memberId };
  }

  // --- Public / Member API ---

  app.get('/api/state', (req: Request, res: Response) => {
    const claims = getClaimsFromRequest(req);
    // Renew a valid sign-in on every load so returning over several days never signs anyone out.
    const token =
      claims.memberId || claims.isFacilitator
        ? signSessionToken({ memberId: claims.memberId, isFacilitator: claims.isFacilitator })
        : undefined;
    res.json({ ...buildClientState(claims), token });
  });

  // --- Backup & restore (facilitator) ---

  app.get('/api/facilitator/backup', (req: Request, res: Response) => {
    if (!requireFacilitator(req, res)) return;
    res.json(exportSnapshot());
  });

  app.post('/api/facilitator/restore', (req: Request, res: Response) => {
    const claims = requireFacilitator(req, res);
    if (!claims) return;
    const snap = (req.body as { snapshot?: unknown }).snapshot;
    if (!isValidSnapshot(snap)) {
      res.status(400).json({ error: 'That file is not a workshop backup.' });
      return;
    }
    importSnapshot(snap);
    // The backup carries the original sign-in secret, so members' saved sign-ins work again.
    reloadSigningSecret();
    scheduleCloudSave();
    const restoredClaims = { memberId: null, isFacilitator: true, exp: Date.now() + 60000 };
    // Ask every open screen to sign in again with its saved token.
    for (const client of wss.clients) {
      if (client.readyState === WebSocket.OPEN) client.send(JSON.stringify({ type: 'reauth' }));
    }
    res.json({
      ok: true,
      token: signSessionToken({ memberId: null, isFacilitator: true }),
      state: buildClientState(restoredClaims),
    });
  });

  app.post('/api/members/join', (req: Request, res: Response) => {
    const existingClaims = getClaimsFromRequest(req);
    const body = req.body as { name?: unknown; role?: unknown };
    const name = typeof body.name === 'string' ? body.name.trim() : '';
    const rawRole = typeof body.role === 'string' ? body.role.trim() : '';

    if (name.length < 1 || name.length > 80) {
      res.status(400).json({ error: 'Please enter your name (1–80 characters).' });
      return;
    }

    const role =
      rawRole && (BOARD_ROLES.includes(rawRole) || rawRole === 'Board Member')
        ? rawRole
        : 'Board Member';

    let memberId = existingClaims.memberId;
    const existingMember = memberId ? getMember(memberId) : null;
    if (!existingMember) {
      memberId = `m-${crypto.randomUUID()}`;
    }

    const member = {
      id: memberId!,
      name,
      role,
      joinedAt: existingMember?.joinedAt ?? new Date().toISOString(),
    };
    upsertMember(member);

    const token = signSessionToken({
      memberId: member.id,
      isFacilitator: existingClaims.isFacilitator,
    });

    broadcastState();
    res.json({
      member,
      token,
      isFacilitator: existingClaims.isFacilitator,
      state: buildClientState({
        memberId: member.id,
        isFacilitator: existingClaims.isFacilitator,
        exp: Date.now() + 60000,
      }),
    });
  });

  app.post('/api/exercise1/submit', (req: Request, res: Response) => {
    const auth = requireMember(req, res);
    if (!auth) return;

    const config = getConfig();
    const body = req.body as { words?: unknown };
    if (!body.words || typeof body.words !== 'object') {
      res.status(400).json({ error: 'Invalid words submission.' });
      return;
    }

    const inputMap = body.words as Record<string, unknown>;
    const sanitized: Record<string, [string, string, string]> = {};
    let totalEntered = 0;

    for (const pillar of wardUpRows(config.pillars)) {
      const rawArr = Array.isArray(inputMap[pillar.name]) ? (inputMap[pillar.name] as unknown[]) : [];
      const triplet: [string, string, string] = ['', '', ''];
      for (let i = 0; i < 3; i++) {
        const val =
          typeof rawArr[i] === 'string'
            ? (rawArr[i] as string).trim().split(/\s+/).filter(Boolean).slice(0, 8).join(' ').slice(0, 100)
            : '';
        triplet[i] = val;
        if (val) totalEntered += 1;
      }
      sanitized[pillar.name] = triplet;
    }

    // Optional personal moment: one or two sentences, kept as typed (spaces tidied, length capped).
    const rawMoment = Array.isArray(inputMap[PERSONAL_MOMENT.key]) ? (inputMap[PERSONAL_MOMENT.key] as unknown[])[0] : '';
    const moment = typeof rawMoment === 'string' ? rawMoment.replace(/\s+/g, ' ').trim().slice(0, PERSONAL_MOMENT.maxChars) : '';
    if (moment) {
      sanitized[PERSONAL_MOMENT.key] = [moment, '', ''];
      totalEntered += 1;
    }

    if (totalEntered === 0) {
      res.status(400).json({ error: 'Enter at least one word before submitting.' });
      return;
    }

    saveEx1Submission(auth.memberId, sanitized, true);
    broadcastState();
    res.json({ ok: true, state: buildClientState(auth.claims) });
  });

  // --- Rose / Thorn / Bud (Ideas) ---

  // Run one change against the stored exercise; save and broadcast only if it succeeded.
  const changeRtb = (
    res: Response,
    claims: SessionClaims,
    change: (store: RtbStore) => { ok: true } | { ok: false; error: string }
  ) => {
    const store = getRtbStore();
    const result = change(store);
    if (!result.ok) {
      res.status(409).json({ error: result.error });
      return;
    }
    saveRtbStore(store);
    broadcastState();
    res.json({ ok: true, state: buildClientState(claims) });
  };

  app.put('/api/rtb/cards', (req: Request, res: Response) => {
    const auth = requireMember(req, res);
    if (!auth) return;
    const body = req.body as { type?: unknown; part1?: unknown; part2?: unknown };
    changeRtb(res, auth.claims, (store) =>
      upsertCard(store, auth.memberId, body, () => `card-${crypto.randomUUID()}`, new Date().toISOString())
    );
  });

  app.delete('/api/rtb/cards/:type', (req: Request, res: Response) => {
    const auth = requireMember(req, res);
    if (!auth) return;
    changeRtb(res, auth.claims, (store) => deleteCard(store, auth.memberId, req.params.type, req.query.position));
  });

  app.post('/api/rtb/done', (req: Request, res: Response) => {
    const auth = requireMember(req, res);
    if (!auth) return;
    const done = (req.body as { done?: unknown }).done === true;
    changeRtb(res, auth.claims, (store) => setDone(store, auth.memberId, done));
  });

  app.post('/api/rtb/vote', (req: Request, res: Response) => {
    const auth = requireMember(req, res);
    if (!auth) return;
    const picks = (req.body as { picks?: unknown }).picks;
    changeRtb(res, auth.claims, (store) => submitVote(store, auth.memberId, picks));
  });

  // --- Facilitator Auth & Protected Endpoints ---

  app.post('/api/facilitator/claim', (req: Request, res: Response) => {
    const existingClaims = getClaimsFromRequest(req);
    const body = req.body as { passcode?: unknown };
    const passcode = typeof body.passcode === 'string' ? body.passcode : '';

    const result = claimFirstRunPasscode(passcode);
    if (!result.ok) {
      res.status(409).json({ error: result.error });
      return;
    }

    const nextClaims: SessionClaims = {
      memberId: existingClaims.memberId,
      isFacilitator: true,
      exp: Date.now() + 60000,
    };
    const token = signSessionToken({
      memberId: nextClaims.memberId,
      isFacilitator: true,
    });

    broadcastState();
    res.json({
      ok: true,
      token,
      isFacilitator: true,
      state: buildClientState(nextClaims),
    });
  });

  app.post('/api/facilitator/login', (req: Request, res: Response) => {
    const existingClaims = getClaimsFromRequest(req);
    const body = req.body as { passcode?: unknown };
    const passcode = typeof body.passcode === 'string' ? body.passcode : '';

    if (!verifyFacilitatorPasscode(passcode)) {
      res.status(401).json({ error: 'Incorrect facilitator passcode.' });
      return;
    }

    const nextClaims: SessionClaims = {
      memberId: existingClaims.memberId,
      isFacilitator: true,
      exp: Date.now() + 60000,
    };
    const token = signSessionToken({
      memberId: nextClaims.memberId,
      isFacilitator: true,
    });

    res.json({
      ok: true,
      token,
      isFacilitator: true,
      state: buildClientState(nextClaims),
    });
  });

  app.post('/api/facilitator/logout', (req: Request, res: Response) => {
    const existingClaims = getClaimsFromRequest(req);
    const nextToken = existingClaims.memberId
      ? signSessionToken({ memberId: existingClaims.memberId, isFacilitator: false })
      : null;

    res.json({
      ok: true,
      token: nextToken,
      isFacilitator: false,
      state: buildClientState({
        memberId: existingClaims.memberId,
        isFacilitator: false,
        exp: Date.now() + 60000,
      }),
    });
  });

  app.put('/api/facilitator/config', (req: Request, res: Response) => {
    const claims = requireFacilitator(req, res);
    if (!claims) return;

    const body = req.body as { vision?: unknown; mission?: unknown; pillars?: unknown };
    const vision = typeof body.vision === 'string' ? body.vision.trim().slice(0, 600) : '';
    const mission = typeof body.mission === 'string' ? body.mission.trim().slice(0, 600) : '';

    if (!vision || !mission || !Array.isArray(body.pillars) || body.pillars.length === 0) {
      res.status(400).json({ error: 'Vision, mission, and at least one pillar are required.' });
      return;
    }

    const pillars: PillarConfig[] = [];
    for (const raw of body.pillars.slice(0, 10)) {
      const p = raw as { name?: unknown; source?: unknown; hint?: unknown };
      const name = typeof p.name === 'string' ? p.name.trim().slice(0, 120) : '';
      const source = typeof p.source === 'string' ? p.source.trim().slice(0, 60) : 'Vision & Mission';
      const hint = typeof p.hint === 'string' ? p.hint.trim().slice(0, 240) : '';
      if (!name) {
        res.status(400).json({ error: 'Every pillar must have a name.' });
        return;
      }
      pillars.push({ name, source: source || 'Vision & Mission', hint });
    }

    saveConfig({ vision, mission, pillars });
    broadcastState();
    res.json({ ok: true, state: buildClientState(claims) });
  });

  app.post('/api/facilitator/rtb/phase', (req: Request, res: Response) => {
    const claims = requireFacilitator(req, res);
    if (!claims) return;
    const phase = (req.body as { phase?: unknown }).phase;
    changeRtb(res, claims, (store) => setPhase(store, phase));
  });

  app.post('/api/facilitator/priorities', (req: Request, res: Response) => {
    const claims = requireFacilitator(req, res);
    if (!claims) return;
    const action = (req.body as { action?: unknown }).action;
    changeRtb(res, claims, (store) => applyPriorityAction(store, action, () => crypto.randomUUID()));
  });

  app.post('/api/facilitator/synthesize/1', async (req: Request, res: Response) => {
    const claims = requireFacilitator(req, res);
    if (!claims) return;

    try {
      const config = getConfig();
      const members = listMembers();
      const submissions = listEx1Submissions();
      const { shared, facilitator } = await runSynthesis1(config, members, submissions);

      // Save ONLY after both calls succeed and validate (Rule R7)
      saveSynthesis1(shared, facilitator);
      broadcastState();
      res.json({ ok: true, state: buildClientState(claims) });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Synthesis 1 failed. Please try again.';
      res.status(502).json({ error: msg });
    }
  });

  app.post('/api/facilitator/synthesize/3', async (req: Request, res: Response) => {
    const claims = requireFacilitator(req, res);
    if (!claims) return;

    try {
      const store = getRtbStore();
      const priorities = store.phase === 'results' ? store.priorities?.items ?? [] : [];
      const roadmap = await runSynthesis3(getConfig(), getSynthesis1Shared(), priorities);

      saveRoadmap(roadmap);
      broadcastState();
      res.json({ ok: true, state: buildClientState(claims) });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Synthesis 3 failed. Please try again.';
      res.status(502).json({ error: msg });
    }
  });

  app.post('/api/facilitator/reset', (req: Request, res: Response) => {
    const claims = requireFacilitator(req, res);
    if (!claims) return;

    const body = req.body as { confirmText?: unknown };
    if (body.confirmText !== 'RESET') {
      res.status(400).json({ error: 'Confirmation text RESET is required.' });
      return;
    }

    resetSession();

    // Downgrade WebSocket member references since members table is cleared
    for (const client of wss.clients) {
      const sock = client as AuthedSocket;
      sock.claims = {
        memberId: null,
        isFacilitator: sock.claims.isFacilitator,
        exp: sock.claims.exp,
      };
    }

    broadcastState();
    res.json({
      ok: true,
      token: signSessionToken({ memberId: null, isFacilitator: true }),
      state: buildClientState({ memberId: null, isFacilitator: true, exp: Date.now() + 60000 }),
    });
  });

  // --- Frontend Serving (Vite Dev Middleware vs Production Dist) ---
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    // The service worker and manifest must never be cached by the browser, or updates get stuck.
    app.get(['/sw.js', '/manifest.webmanifest'], (req: Request, res: Response, next) => {
      res.setHeader('Cache-Control', 'no-cache');
      next();
    });
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`14th Ward Workshop server running on http://0.0.0.0:${PORT}`);
  });
}

// Cloud Run sends SIGTERM before stopping an instance: write any pending change to Cloud Storage first.
for (const signal of ['SIGTERM', 'SIGINT'] as const) {
  process.on(signal, () => {
    flushCloudSave().finally(() => process.exit(0));
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
