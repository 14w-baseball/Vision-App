# 14th Ward Workshop App — Build Plan

As of Dec 2, 2026 · Living version: the Claude Doc "14th Ward Workshop App — Build Plan"

## Summary

We rebuild the workshop around one rule: AI does the sorting, humans do the choosing. The night runs in four pages for about 10 board members over roughly 2 hours, and ends with the board's own top-voted ideas as the 2027 priorities.

The night's flow:

1. **Visioning** — everyone joins on their phone (name, optional role).
2. **Ward Up!** — each member enters 1–3 words per Vision & Mission pillar. The facilitator projects all words, then debates pillar by pillar. No consensus required.
3. **Ideas (Rose / Thorn / Bud)** — each member posts 1 Rose, 1 Stop, 1 Fix and 1 Bud, then votes for up to 2 cards per column.
4. **Priorities** — the top 2 cards per column (ties included, max 3) become "Our 2027 Priorities." The facilitator can then draft a 2027 Plan with AI and export it.

Build target: the existing app on branch `claude/gracious-thompson-q7x729`, merged to `main` for AI Studio.

## Menu & navigation

The menu becomes four short items, identical on desktop and phone: **Visioning · Ward Up! · Ideas · Priorities.**

- No numbers in the labels; page titles inside each page stay as they are.
- The separate "2027 Plan" menu item is removed. The plan lives as a facilitator-only button on the Priorities page.
- The "14th Ward Baseball" logo returns to Visioning.
- A member who already joined (saved session) skips Visioning on reload and lands on Ward Up!.

## Visioning

Built and live on `main`; this plan changes only the instruction text, which becomes the strip below.

- Title **Visioning**, then a three-step strip showing how each exercise feeds the next, with a short line under each step, then "Enter your name below to join." The strip replaces the long instruction sentence.
- Join card: **Your name**, **Board role (optional)**, button **Join** → goes to Ward Up!.
- Small "President / Facilitator login" link. No footer on this page.

```
Each exercise feeds the next

┌─────────────────────────┐    ┌─────────────────────────┐    ┌─────────────────────────┐
│ Step 1                  │    │ Step 2                  │    │ Step 3  (highlighted)   │
│ Ward Up!                │ →  │ Rose / Thorn / Bud      │ →  │ Priorities              │
│ Share what you          │    │ Use it to suggest what  │    │ The ideas you vote up   │
│ personally care about   │    │ to protect, fix, build  │    │ become our 2027         │
│                         │    │                         │    │ priorities              │
└─────────────────────────┘    └─────────────────────────┘    └─────────────────────────┘
```

On the page the strip sits under the title and above the join card; on phones the three steps stack top to bottom with downward arrows.

## Ward Up! (Exercise 1)

Ward Up! is a conversation starter, not a decision: the board debates the words and takes them in; nothing here is voted on.

**Member (phone)** — unchanged from what is live:

- Instructions, Vision and Mission in one plain text size, then the pillar table ("Vision & Mission Pillar" / "Your Forward-Looking 1-3 Words").
- 1–3 words per pillar; at least one word in total to submit.
- After submitting: "Your words are in. Thank you!" — no pulse, no results on phones.

**Facilitator (projector)** — new and changed:

- **New all-pillars wall**, titled "Ward Up!": five columns, one per pillar, every word entered, repeated words larger and green with a ×count. Fits one screen. Opening view for the discussion.
- **Toggle: All pillars / One pillar at a time.** One pillar = the existing live word cloud → Synthesize → Land the top 3, with the "Let's discuss" question.
- The AI headline above the top 3 is labeled **"Everything we said"**, so it reads as a starting point, not a consensus.
- Words still appear live as members submit; "Waiting on: …" names show only when not projecting.

## Ideas (Rose / Thorn / Bud)

Ideas replaces Start / Stop / Reimagine with Rose / Thorn / Bud, run in three steps the facilitator advances: post, vote, results.

**Page header** (title "Rose / Thorn / Bud"): "To shape the future of 14th Ward, share your candid take:" then three bullets — Rose: what's working, so protect it · Thorn: what's hurting, so stop or fix it · Bud: what could bloom, so build it. The old "Strategic Lens from Exercise 1" box is removed.

| Column | Question under the title | Sentence starter(s) |
| --- | --- | --- |
| 🌹 Rose | What's working well that we must protect and not lose? | I want to protect… because… |
| 🌵 Thorn | What's draining energy or no longer serving us? | I want to fix… by… / I want to stop… because… (two cards, no buttons) |
| 🌱 Bud | What new idea could bloom into something big for 14th Ward? | I want to build a new… |

Protect, Fix and Stop cards have two short boxes: the idea, then the reason or method after "because" or "by". Both parts are required, so every card explains itself when the board votes. Build cards have one box. A card reads as one sentence, e.g. "I want to fix rainout makeups by publishing one makeup calendar in March."

**Step 1 — Post (phones)**

- Up to 4 cards per member: 1 Rose, 1 Stop, 1 Fix, 1 Bud. Once a Stop or Fix is posted, the other Thorn box stays open, so the Thorn column can reach 20 cards.
- Members see only their own cards; they can edit or delete until voting opens.
- "I'm done posting" button.
- Facilitator sees "X of 10 posted" and opens voting.

**Step 2 — Vote (phones)**

- All cards, anonymous, as full sentences. Up to 2 picks per column; fewer is allowed. A member's own card is grayed out and can't be picked.
- Phones get Rose / Thorn / Bud tabs (one column at a time, "2 of 2 ✓" when done); laptops show three columns side by side.
- Card order is shuffled per member so top-of-list cards don't get extra votes.
- No vote counts shown while voting. Picks can change until "Submit my votes"; then "You're done."

**Step 3 — Results (projector)**

- All cards in three columns, sorted by votes with bars and counts; Thorn cards tagged FIX or STOP.
- The top 2 per column are marked "✓ Priority option"; a tie for 2nd place also goes through (max 3 per column).
- Button "Show the Priority options →" moves to Priorities.

## Priorities

The Ideas vote is the final say: the top-voted cards are the 2027 priorities, and there is no second vote.

**"Our 2027 Priorities" (projector and phones)**

- The top 2 per column (ties included, max 3), grouped as **Keep** (Rose), **Stop / Fix** (Thorn) and **Build** (Bud), each with its full sentence and Ideas vote count.
- Example: Keep — neighborhood feel at every field, volunteer coach clinics · Stop / Fix — fix rainout makeup scheduling, stop scrambling for umpires · Build — paid teen umpire program, girls' softball pathway.
- Used for discussion; members only view it.

**Facilitator controls (hidden from members)**

- **Merge** two priorities into one (both original wordings kept underneath), **Remove** one, or **+ Add** one the room wants.
- A look-alike hint by simple word match (e.g. "umpire" in two items); no AI involved.
- If more than 3 cards tie in a column, the facilitator picks in the room.

**Draft 2027 Plan (facilitator button at the bottom)**

- AI drafts the plan from the final priorities, the Ward Up! themes as background, and the Vision & Mission. Takes about a minute.
- Contents: Vision & Mission check, 3 focus areas, 6–10 initiatives (quarter, owner role, success measure), a Keep-doing list from Rose and a Stop-doing list from Thorn.
- **Export** saves it as a document — the record of the night, since the app keeps no data afterwards.

## AI's role

AI runs at only two points, and each one follows a human step: grouping Ward Up! words, and drafting the 2027 Plan from the voted priorities.

| Step | Humans do | AI does |
| --- | --- | --- |
| Ward Up! | Enter words, debate on the projector | Groups words into top-3 themes per pillar + a "Let's discuss" question (unchanged) |
| Ideas | Post cards, vote 2 per column | Nothing |
| Priorities | Read results, merge/remove/add | Nothing |
| 2027 Plan | Review and edit the draft | Drafts the plan from the final priorities |

Prompt changes:

- Ward Up! "Let's discuss" questions lead into Rose / Thorn / Bud (protect, fix, build) instead of Start / Stop / Reimagine.
- The 2027 Plan prompt treats Rose as keep, Thorn-Stop as stop, Thorn-Fix as improve, and Bud as new initiatives; it adds a Keep-doing list.
- The AI step that wrote 5–6 priority options is removed: the board's own cards are the options.

## Technical changes

Most of the work is in the Ideas and Priorities pages and the server rules behind them; Visioning and the member side of Ward Up! stay as they are apart from the strip.

| Area | Change |
| --- | --- |
| Ideas data (`server/db.ts`) | Card types become `rose`, `thorn_stop`, `thorn_fix`, `bud`, with an optional second part (because / by). Server enforces 1 card of each type per member (1 Rose, 1 Stop, 1 Fix, 1 Bud). |
| Ideas votes | New per-member vote record: up to 2 picks per column, never own card, submitted once. Replaces today's unlimited +1 toggle. |
| Ideas phase | New session setting `post` → `vote` → `results`, changed only by the facilitator; every phone follows it live over the existing WebSocket. |
| Visibility | While posting, members receive only their own cards. While voting, all cards without authors and without counts. Counts are sent only in results. |
| Priorities | Computed from Ideas results (top 2 per column + ties, max 3). Facilitator merges, removals and additions are stored as edits on top. |
| 2027 Plan | Existing plan drafting reworked to take the final priorities; moved to a facilitator button on Priorities. Export kept. |
| Ward Up! (`PulseShowcase`) | Adds the all-pillars wall and the All / One pillar toggle; headline label "Everything we said." |
| Visioning (`JoinBanner`) | Replaces the instruction sentence with the three-step strip. |
| Menu (`TopBar`) | Four items; 2027 Plan item removed. |
| Demo mode | Sample data rewritten for Rose / Thorn / Bud and the new Priorities, so rehearsal matches the real night. |

Removed: the Exercise 3 vote (top 2 + why sentence), facilitator custom candidates in their old form, the AI priority-options step (Synthesis 2), and the "Strategic Lens" box. A session reset clears all new data too.

## Testing & rollout

Each change is tested in a real browser with 10 simulated members before it reaches `main`.

1. Build on the branch; type-check and production build must pass.
2. Browser run with 10 simulated members on phone and laptop sizes: join, Ward Up! submit, post cards, vote 2 per column, results, Priorities, Draft Plan with a test key.
3. Rule checks: a second card of the same type is refused; a 3rd pick or a pick of your own card is refused; counts never reach phones before results; ties produce 3 options; merge and remove work.
4. Screenshots of every new screen for review before merging.
5. Update `main` only after sign-off; then pull into AI Studio.
6. Rehearsal: facilitator runs the whole night in Local Demo Mode before the real session.

## Open questions for review

- [x] Visioning instruction: use Rose / Thorn / Bud wording, shown as the three-step strip (decided)
- [x] 🌹 🌵 🌱 emojis next to column titles (decided: yes)
- [ ] Is the "because / by" part required, or optional? (default: required)
- [ ] Keep the look-alike hint on Priorities, or rely on the facilitator's judgment? (default: keep)
- [ ] Show the Ideas vote count on "Our 2027 Priorities"? (default: yes)
- [ ] Should members be able to see "Our 2027 Priorities" on their phones, or projector only? (default: phones too)
- [ ] Is a Gemini API key set in AI Studio for Ward Up! grouping and the 2027 Plan?
