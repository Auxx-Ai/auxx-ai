---
name: mockup
description: Draw a look-only mockup page of a proposed feature (every place it shows in the app, with variants for open questions) so the owner can review the look before building. Use when the owner asks for a mockup, or during a brainstorm or plan when the look of new UI is still open. Also adds frames to an existing mockup, or writes the owner's review back into the plan (--review).
---

# Mockup

Use `/mockup <plan path | topic | slug> [what to draw] [--worktree] [--review]` (or `$mockup ...`). Take the subject and flags from the user's request.

You make a look-only dev-only mockup page in `apps/web/src/app/(dev)/mockups/<slug>/page.tsx` (guarded by `process.env.NODE_ENV !== 'development' && notFound()`) with its frame components under `apps/web/src/components/mockups/<slug>/`. **Read `docs/ui-design-guide.md` first** for the shared layout/form/dialog/tree primitives (`MainPage`, `NavStack`, `SettingsPage`/`SettingsSection`, `ListCard`, `FieldPanel`/`FieldPanelRow`/`FieldInputAdapter`, `DialogNav`/`DialogNavPages`, `TreeRow`/`TreeRowButton`) and `@auxx/ui/components/*`.

A mockup is a proposal of look. It does not authorize implementation and writes no real data (no tRPC mutations, no DB writes, no network calls). Use scoped typecheck and visual inspection for verification. Skip the application test suites.

## 1. Where to work

- Default: the current checkout. Run `git status` first and leave unrelated changes alone.
- `--worktree`: `git fetch origin main && git worktree add .worktrees/<slug>-mockup -b docs/<slug>-mockup origin/main`, run `pnpm install --frozen-lockfile --prefer-offline` there, and work and serve from it.
- Commit or push only when the owner asks.

## 2. Find what to draw

1. Resolve the argument: a plan path, a topic/feature description, or a slug of an existing mockup under `apps/web/src/components/mockups/` (then you are adding to it, following its existing conventions).
2. Read the plan's decisions and open questions. If there is no plan yet (an early brainstorm), take what the owner said in the conversation and state the assumptions in the page's intro.
3. List every place the feature appears: main view/table/kanban, detail drawer/inspector, settings page, dialogs, menus, notices, empty and crowded states, loading/error states, read-only and disabled states with their reasons. Each becomes a frame.
4. Each open question about look becomes a frame with two to four side-by-side variants (`A`, `B`, `C`...) and one marked `recommended` with the trade-off in its note. Do not hide variants behind a switch: the owner compares them side by side. Questions about behavior stay in the plan.
5. Find the real components first: search `packages/ui/src/components/` and `apps/web/src/components/` for the nearest existing feature. Reuse real components; do not redraw what exists.

For a large page (more than ~12 frames), delegate independent frame groups to subagents with disjoint file ownership. Own `data.ts`, the page route, and integration yourself.

## 3. Build

- Route: `apps/web/src/app/(dev)/mockups/<slug>/page.tsx` — dev-only (`if (process.env.NODE_ENV !== 'development') notFound()`), renders `<SlugMockup />`.
- Code: `apps/web/src/components/mockups/<slug>/`:
  - `<slug>-mockup.tsx` (`'use client'`) — renders frames organized into groups, with `?frame=<id>`, `&variant=<id>`, and `?theme=dark` query-param support for focused review and screenshots.
  - `data.ts` — realistic domain sample data (believable customer/ticket/record names, counts, and long names that test truncation; never lorem ipsum).
  - One file per frame group, keeping each file under 800 lines.
- Draw dialogs, menus, and popovers open and inline inside their frame (not as full-page overlays).
- Never import server-only `@auxx/lib/<module>` barrels in client components (use `@auxx/lib/<module>/client` if needed).
- American English, sentence case, following `docs/ui-design-guide.md`.

## 4. Check

1. Scoped typecheck: `cd apps/web && NODE_OPTIONS="--max-old-space-size=8192" pnpm exec tsc --noEmit`; fix errors in your files.
2. Start the web dev server (`pnpm exec turbo dev --filter=@auxx/web`) unless one is already running.
3. Inspect each frame in the browser (light mode and `?theme=dark`, plus `?frame=<id>` for individual frames). Fix clipped or overflowing text, misaligned rows, and dark-mode contrast issues. Do not loop more than twice per frame.
4. Format/lint changed files with `pnpm lint:fix`.

## 5. Link and report

- Link the mockup route (`/mockups/<slug>`) and code folder in the plan document (if one exists) and mark it pending owner review.
- Report: the URL (`http://localhost:3000/mockups/<slug>`), the frames drawn in a short list, the variant questions with your recommendation for each, assumptions made, and what you checked (typecheck, which frames were inspected in light/dark). Name any new shared component the real build will need.

## `--review`: after the owner has looked

Given the owner's choices (in the conversation, or ask once for unanswered variant questions):

1. Write each choice into the plan as a decision ("decided from the mockup, owner, <date>"); where a frame settles a look the plan described differently, the mockup wins on look and the plan wins on behavior.
2. In the mockup: keep the chosen variant as the frame (drop unchosen variants) and update the intro to "approved by the owner <date>".
3. Implementation still requires its own authorization (`/implement`).
