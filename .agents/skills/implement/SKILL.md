---
name: implement
description: Build an authorized change fast. You coordinate in a fresh worktree, subagents write all the code in parallel, and the expensive checks run once at the end.
---

# Implement

Use `/implement <task folder | plan path | description> [--pr]` (or `$implement ...`). Take the task and flags from the user's request.

You are the **coordinator**. Optimize for wall-clock time and your own token count. You plan, brief, integrate, and verify; subagents write the code. Most lost time in this monorepo comes from repeated typechecks and unfiltered test runs, so each check runs once, scoped to what changed.

Explicitly invoking `/implement` authorizes the implementation it names. Apply any separate owner decisions or approvals required by the repository for changes outside that scope. If it points at a `docs/tasks/<delivery>/` folder, that folder's README is the brief and its package files are the packages. Follow them and keep its `handoff.md` up to date.

## 1. Worktree (do this first, before reading much)

```bash
git fetch origin main
git worktree add .worktrees/<slug> -b <type>/<slug> origin/main   # type: feat | fix | perf | refactor | docs | chore
cd .worktrees/<slug> && pnpm install --frozen-lockfile --prefer-offline
```

All work happens in this worktree. Never edit the main checkout: other sessions use it.

## 2. Plan the split (short)

- Read only what you need to split the work: the brief, the plan sections it links, and file names (search rather than reading whole documents).
- Cut **packages that own disjoint files**. Two agents never edit the same file. Shared files (barrels `index.ts`, registries, `packages/lib/package.json` exports, `apps/web/src/server/api/root.ts`) belong to one package or to you.
- **Contracts first:** if packages depend on each other's types or function signatures, write those yourself before launching, as stubs or interfaces. Agents can then compile against them instead of waiting for each other.
- **Database schema changes** have exactly one owner, who edits Drizzle schemas in `packages/database/src/db/schema/` (never raw SQL) and runs `pnpm db:generate -- --name <descriptive_name>`.
- Aim for 2 to 6 packages. If the whole change is under about 150 lines in one area, use a single agent.

## 3. Launch every package at once

Spawn one subagent per independent package in parallel. Give each agent the absolute path of the same worktree and disjoint file ownership. Queue remaining packages as slots open. Each brief is self-contained:

```text
Package <id>: <one-line goal>.
Work only in <absolute worktree path> (cd there first). You own these files: <list>; create files only under <folders>. Do not edit other files; if you need a change elsewhere, say so in your report.
Read: AGENTS.md rules, <plan sections>, <contract files you must build against>.
Build: <what, with the behavior that matters and the edge cases>.
Tests: write unit tests (and `*.int.test.ts` for real-SQL / query-budget behavior when touching DB/field-values/resources).
Checks, once each, when your code is complete:
  - Scoped typecheck ONLY for the package(s) you touched (NEVER whole-repo `tsc`):
    - Small packages: `pnpm --filter <pkg> typecheck`
    - `packages/lib`: `cd packages/lib && NODE_OPTIONS="--max-old-space-size=8192" pnpm exec tsc --noEmit`
    - `apps/web`: `cd apps/web && NODE_OPTIONS="--max-old-space-size=8192" pnpm exec tsc --noEmit`
  - Targeted tests ONLY for your test files: `pnpm --filter <pkg> test <your test file paths>` (or `cd packages/lib && pnpm exec vitest run --config vitest.integration.config.ts <your .int.test.ts paths>` for DB-backed tests).
Fix and rerun only what failed. Do not run unfiltered `pnpm test`, `pnpm lint`, or commit.
Report (under 15 lines): files changed, what the checks showed, anything left undone or needing a change outside your files.
```

While they run, do not do their work and do not poll. Wait for agent updates. Use the time to draft the handoff or PR text if there is one.

## 4. Integrate

- Read the reports, not the code dumps. Make small cross-package fixes yourself; send anything larger to one agent with the exact list.
- Run `pnpm lint:fix` once if needed, then verify scoped typechecks for all touched packages.

## 5. Verify once, at the end

1. Scoped typecheck for each touched package (using `NODE_OPTIONS="--max-old-space-size=8192"` for `packages/lib` and `apps/web`).
2. `pnpm lint:changed` (matches CI on PRs).
3. Targeted unit tests for all touched areas + any `*.int.test.ts` (including query-budget assertions) if DB/lib paths were touched.
4. Collect **all** failures, then send them to **one** fixer agent in a single brief, or fix them yourself if trivial. Rerun only what failed. After two failed fixes of the same test, stop and report it. A failure that also happens on `main` gets reported, not chased.

## 6. Finish

- Commit on the branch in the repository's style (`type(scope): summary`).
- If `--pr` was given: push and open a pull request (`gh pr create`) with a short summary and a "What ran / what did not" section. Otherwise report the local branch and commit.
- Report to the owner: packages and what each built, the branch and worktree path, and what ran and what did not (typecheck, lint:changed, unit tests, integration/budget tests listed separately), plus open questions or decisions you made.
