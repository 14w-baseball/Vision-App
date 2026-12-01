import 'dotenv/config';
import crypto from 'node:crypto';
import http from 'node:http';
import path from 'node:path';
import express from 'express';
import type { Request, Response } from 'express';
import { WebSocketServer, WebSocket } from 'ws';
import {
  addCustomCandidate,
  createIdea,
  deleteIdea,
  getConfig,
  getCustomCandidates,
  getEx1Submission,
  getIdea,
  getMember,
  getPriorityCandidatesResult,
  getRoadmap,
  getSynthesis1Facilitator,
  getSynthesis1Shared,
  listEx1Submissions,
  listIdeas,
  listMembers,
  listPriorityVotes,
  resetSession,
  saveConfig,
  saveEx1Submission,
  savePriorityCandidatesResultAndResetVotes,
  savePriorityVote,
  saveRoadmap,
  saveSynthesis1,
  toggleIdeaVote,
  upsertMember,
} from './server/db.ts';
import {
  claimFirstRunPasscode,
  getAuthBootstrapStatus,
  getClaimsFromRequest,
  signSessionToken,
  verifyFacilitatorPasscode,
  verifySessionToken,
} from './server/auth.ts';
import type { SessionClaims } from './server/auth.ts';
import {
  computeCodeMetrics,
  runSynthesis1,
  runSynthesis2,
  runSynthesis3,
} from './server/synthesis.ts';
import { BOARD_ROLES, STARTER_PRIORITY_CANDIDATES } from './src/shared/constants.ts';
import type {
  ClientWorkshopState,
  IdeaType,
  PillarConfig,
  PriorityCandidate,
} from './src/shared/types.ts';

const PORT = Number(process.env.PORT) || 3000;

function getActiveCandidates(): PriorityCandidate[] {
  const synth2 = getPriorityCandidatesResult();
  const custom = getCustomCandidates();
  const base = synth2 ? synth2.candidates : STARTER_PRIORITY_CANDIDATES;
  return [...base, ...custom];
}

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

  // Rule R5: Exercise 1 pulse is strictly withheld until member submits (or caller is facilitator)
  const canSeePulse = Boolean(mySubmission?.submitted) || isFacilitator;
  const ex1Pulse = canSeePulse
    ? computeCodeMetrics(config, members, submissions).metrics
    : null;

  const rawIdeas = listIdeas();
  const ideas = rawIdeas.map((idea) => {
    const isOwn = validMemberId !== null && idea.authorId === validMemberId;
    // Anonymize other voters' IDs while preserving exact count and caller's own vote check
    const safeVotes = idea.votes.map((voterId, idx) =>
      validMemberId !== null && voterId === validMemberId ? validMemberId : `voter-${idx}`
    );
    return {
      id: idea.id,
      type: idea.type,
      text: idea.text,
      authorId: isOwn ? validMemberId : '',
      authorLabel: isOwn ? 'Your Card' : 'Board Member',
      votes: safeVotes,
      createdAt: idea.createdAt,
      isOwn,
    };
  });

  const priorityCandidatesResult = getPriorityCandidatesResult();
  const customCandidates = getCustomCandidates();
  const activeCandidates = getActiveCandidates();
  const validCandidateIds = new Set(activeCandidates.map((c) => c.id));

  const rawVotes = listPriorityVotes();
  // Acceptance Check 7: Filter every vote's picks to currently existing candidates only
  const sanitizedVotes = rawVotes
    .map((v) => ({
      ...v,
      picks: v.picks.filter((pid) => validCandidateIds.has(pid)).slice(0, 2),
    }))
    .filter((v) => v.picks.length > 0);

  const myVoteRaw =
    validMemberId !== null
      ? sanitizedVotes.find((v) => v.memberId === validMemberId) ?? null
      : null;

  const priorityVotesShared = sanitizedVotes.map((v) => ({
    picks: v.picks,
    rationale: v.rationale,
    isOwn: validMemberId !== null && v.memberId === validMemberId,
  }));

  let facilitatorData: ClientWorkshopState['facilitatorData'] = null;
  if (isFacilitator) {
    const ideaAuthors: Record<string, { name: string; role: string }> = {};
    for (const idea of rawIdeas) {
      const m = memberMap.get(idea.authorId);
      if (m) {
        ideaAuthors[idea.id] = { name: m.name, role: m.role };
      }
    }

    facilitatorData = {
      members,
      submittedMemberIds: submissions.filter((s) => s.submitted).map((s) => s.memberId),
      synthesis1Facilitator: getSynthesis1Facilitator(),
      priorityVotesNamed: sanitizedVotes,
      ideaAuthors,
    };
  }

  return {
    config,
    memberCount: members.length,
    submittedEx1Count: submittedCount,
    mySubmission,
    ex1Pulse,
    synthesis1Shared: getSynthesis1Shared(),
    ideas,
    priorityCandidatesResult,
    customCandidates,
    myPriorityVote: myVoteRaw
      ? { picks: myVoteRaw.picks, rationale: myVoteRaw.rationale }
      : null,
    priorityVotesShared,
    priorityVoterCount: sanitizedVotes.length,
    roadmap: getRoadmap(),
    authStatus: getAuthBootstrapStatus(),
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
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: '/ws' });

  const sendState = (sock: AuthedSocket) => {
    sock.send(
      JSON.stringify({ type: 'state', seq: sock.authSeq, state: buildClientState(sock.claims) })
    );
  };

  const broadcastState = () => {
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
    res.json(buildClientState(claims));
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

    for (const pillar of config.pillars) {
      const rawArr = Array.isArray(inputMap[pillar.name]) ? (inputMap[pillar.name] as unknown[]) : [];
      const triplet: [string, string, string] = ['', '', ''];
      for (let i = 0; i < 3; i++) {
        const val = typeof rawArr[i] === 'string' ? (rawArr[i] as string).trim().slice(0, 60) : '';
        triplet[i] = val;
        if (val) totalEntered += 1;
      }
      sanitized[pillar.name] = triplet;
    }

    if (totalEntered === 0) {
      res.status(400).json({ error: 'Enter at least one word before submitting.' });
      return;
    }

    saveEx1Submission(auth.memberId, sanitized, true);
    broadcastState();
    res.json({ ok: true, state: buildClientState(auth.claims) });
  });

  app.post('/api/ideas', (req: Request, res: Response) => {
    const auth = requireMember(req, res);
    if (!auth) return;

    const body = req.body as { type?: unknown; text?: unknown };
    const type = body.type as IdeaType;
    const text = typeof body.text === 'string' ? body.text.trim() : '';

    if (type !== 'start' && type !== 'stop' && type !== 'reimagine') {
      res.status(400).json({ error: 'Idea column must be start, stop, or reimagine.' });
      return;
    }
    if (text.length < 2 || text.length > 400) {
      res.status(400).json({ error: 'Idea must be between 2 and 400 characters.' });
      return;
    }

    const idea = {
      id: `idea-${crypto.randomUUID()}`,
      type,
      text,
      authorId: auth.memberId,
      votes: [auth.memberId],
      createdAt: new Date().toISOString(),
    };

    createIdea(idea);
    broadcastState();
    res.status(201).json({ ok: true, id: idea.id });
  });

  app.post('/api/ideas/:id/vote', (req: Request, res: Response) => {
    const auth = requireMember(req, res);
    if (!auth) return;

    const ideaId = req.params.id;
    const updated = toggleIdeaVote(ideaId, auth.memberId);
    if (!updated) {
      res.status(404).json({ error: 'Idea not found.' });
      return;
    }

    broadcastState();
    res.json({ ok: true });
  });

  app.delete('/api/ideas/:id', (req: Request, res: Response) => {
    const claims = getClaimsFromRequest(req);
    const idea = getIdea(req.params.id);
    if (!idea) {
      res.status(404).json({ error: 'Idea not found.' });
      return;
    }

    const isOwner = claims.memberId !== null && idea.authorId === claims.memberId;
    if (!isOwner && !claims.isFacilitator) {
      res.status(403).json({ error: 'You can only delete your own idea cards.' });
      return;
    }

    deleteIdea(idea.id);
    broadcastState();
    res.json({ ok: true });
  });

  app.post('/api/priorities/vote', (req: Request, res: Response) => {
    const auth = requireMember(req, res);
    if (!auth) return;

    const body = req.body as { picks?: unknown; rationale?: unknown };
    const rawPicks = Array.isArray(body.picks) ? body.picks : [];
    const rationale = typeof body.rationale === 'string' ? body.rationale.trim().slice(0, 350) : '';

    const activeIds = new Set(getActiveCandidates().map((c) => c.id));
    const validPicks = Array.from(
      new Set(rawPicks.filter((p): p is string => typeof p === 'string' && activeIds.has(p)))
    ).slice(0, 2);

    if (validPicks.length === 0) {
      res.status(400).json({ error: 'Select 1 or 2 valid priority options.' });
      return;
    }
    if (rationale.length < 3) {
      res.status(400).json({ error: 'Please include a brief one-sentence rationale.' });
      return;
    }

    savePriorityVote(auth.memberId, validPicks, rationale);
    broadcastState();
    res.json({ ok: true, state: buildClientState(auth.claims) });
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

  app.post('/api/facilitator/candidates/custom', (req: Request, res: Response) => {
    const claims = requireFacilitator(req, res);
    if (!claims) return;

    const body = req.body as { title?: unknown; description?: unknown };
    const title = typeof body.title === 'string' ? body.title.trim().slice(0, 120) : '';
    const description =
      typeof body.description === 'string' ? body.description.trim().slice(0, 400) : '';

    if (title.length < 3 || description.length < 5) {
      res.status(400).json({ error: 'Enter a clear title and brief description.' });
      return;
    }

    const candidate: PriorityCandidate = {
      id: `custom-${crypto.randomUUID()}`,
      title,
      description,
      origin: 'Added by Facilitator',
      isCustom: true,
    };

    addCustomCandidate(candidate);
    broadcastState();
    res.status(201).json({ ok: true, candidate });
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

  app.post('/api/facilitator/synthesize/2', async (req: Request, res: Response) => {
    const claims = requireFacilitator(req, res);
    if (!claims) return;

    try {
      const config = getConfig();
      const synth1 = getSynthesis1Shared();
      const ideas = listIdeas();
      const result = await runSynthesis2(config, synth1, ideas);

      // Replaces previous candidates and clears stale priority votes
      savePriorityCandidatesResultAndResetVotes(result);
      broadcastState();
      res.json({ ok: true, state: buildClientState(claims) });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Synthesis 2 failed. Please try again.';
      res.status(502).json({ error: msg });
    }
  });

  app.post('/api/facilitator/synthesize/3', async (req: Request, res: Response) => {
    const claims = requireFacilitator(req, res);
    if (!claims) return;

    try {
      const config = getConfig();
      const synth1 = getSynthesis1Shared();
      const ideas = listIdeas();
      const activeCandidates = getActiveCandidates();
      const votes = listPriorityVotes();
      const roadmap = await runSynthesis3(config, synth1, ideas, activeCandidates, votes);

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
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`14th Ward Workshop server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
