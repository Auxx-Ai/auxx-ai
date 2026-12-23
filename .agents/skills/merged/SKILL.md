---
name: merged
description: Local cleanup after pull requests merged. Deletes merged branches and their worktrees, removes empty leftover agent worktrees, then updates main with any uncommitted work stashed and replayed.
---

# /merged

Run the cleanup script from the repository root (the main checkout, not a worktree), with the arguments as given:

```bash
node .agents/skills/merged/cleanup.mjs <args>
```

With no argument it cleans up every local branch whose pull request merged; with a branch name or PR number, only that one (add `--dry-run` to preview). The script works out "merged" from GitHub, since squash merges make `git branch -d` useless, and refuses anything that could lose work:

- a worktree with uncommitted changes, or one locked by a process that is still running;
- a branch with commits its merged PR does not have, or one with another PR still open;
- a stash that does not apply cleanly. It is kept and its conflicting files are listed.

Do not work around a refusal (no `--force`, no `git stash drop`, no `git checkout --` on conflicts). Report it and let the owner decide.

Afterwards report in a few lines:

1. Which branches and worktrees were removed, and where main moved (`old → new`).
2. Anything under "Needs attention", word for word.
3. Branches listed under "Remote deleted, no merged PR found". These were not touched; ask whether to delete them.

If the script exits with code 2, the stash did not apply. Show `git status --short` and the conflicting files, and stop.
