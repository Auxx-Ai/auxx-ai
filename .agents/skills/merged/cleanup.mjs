// Local cleanup after pull requests merged (the /merged skill).
//   node .claude/skills/merged/cleanup.mjs                 every local branch whose PR merged
//   node .claude/skills/merged/cleanup.mjs <branch|PR#>    just that one
//   --dry-run                                              print what it would do
//
// For each local branch whose pull request merged (squash merges: `git branch -d` cannot tell, so
// GitHub decides): removes its worktrees, deletes the branch, and switches the main checkout to
// main if it was on it. Then brings main up to date: stashes uncommitted work (untracked files
// included), pulls fast-forward only, and applies that exact stash back (by commit id: the stash
// stack is shared with other checkouts and sessions). Also removes leftover agent
// worktrees (`worktree-agent-*`) that hold nothing: clean, no commits beyond origin/main, and not
// locked by a live process.
// Never discards work: a worktree with uncommitted changes, a branch with commits its PR does not
// have, or a branch with an open PR is skipped and reported. A stash that does not apply cleanly
// is kept and reported.
import { execFileSync, spawnSync } from 'node:child_process'

const args = process.argv.slice(2)
const dryRun = args.includes('--dry-run')
const target = args.find((arg) => !arg.startsWith('--'))

const run = (cmd, cmdArgs, opts = {}) =>
  execFileSync(cmd, cmdArgs, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], ...opts }).trim()
const git = (...gitArgs) => run('git', gitArgs)
const gitIn = (cwd, ...gitArgs) => run('git', gitArgs, { cwd })
const tryGit = (...gitArgs) => spawnSync('git', gitArgs, { encoding: 'utf8' })
const gh = (...ghArgs) => JSON.parse(run('gh', ghArgs))

const done = []
const skipped = []
const act = (description, fn) => {
  if (dryRun) {
    done.push(`would ${description}`)
    return true
  }
  try {
    fn()
    done.push(description)
    return true
  } catch (error) {
    skipped.push(`${description}: failed (${String(error.stderr || error.message).trim()})`)
    return false
  }
}

function worktrees() {
  const list = []
  let current
  for (const line of git('worktree', 'list', '--porcelain').split('\n')) {
    if (line.startsWith('worktree ')) list.push((current = { path: line.slice(9) }))
    else if (line.startsWith('branch refs/heads/')) current.branch = line.slice(18)
    else if (line.startsWith('locked')) current.locked = line.slice(7) || 'locked'
  }
  return list
}

const isDirty = (path) => gitIn(path, 'status', '--porcelain') !== ''
const isAncestor = (a, b) => tryGit('merge-base', '--is-ancestor', a, b).status === 0
/** A lock from a Claude agent names its process; once that process is gone the lock is stale. */
function lockIsLive(locked) {
  if (!locked) return false
  const pid = Number(/pid (\d+)/.exec(locked)?.[1])
  if (!pid) return true
  try {
    process.kill(pid, 0)
    return true
  } catch {
    return false
  }
}

function removeWorktree(tree, why) {
  if (isDirty(tree.path)) {
    skipped.push(`${tree.path}: has uncommitted changes (${why}); left in place`)
    return false
  }
  if (lockIsLive(tree.locked)) {
    skipped.push(`${tree.path}: locked by a running process (${tree.locked}); left in place`)
    return false
  }
  const force = tree.locked ? ['--force', '--force'] : []
  return act(`remove worktree ${tree.path} (${why})`, () =>
    git('worktree', 'remove', ...force, tree.path),
  )
}

// 1. Up-to-date view of the remote and of GitHub.
act('fetch origin with prune', () => git('fetch', '--prune', 'origin'))
const primary = worktrees()[0]
const localBranches = git('for-each-ref', '--format=%(refname:short)', 'refs/heads')
  .split('\n')
  .filter(Boolean)

const allMerged = gh('pr', 'list', '--state', 'merged', '--limit', '300', '--json', 'number,headRefName,headRefOid')
// Every merged branch, for the report; `merged` narrows to the target, for the cleanup.
const everMerged = new Set(allMerged.map((pr) => pr.headRefName))
let merged = allMerged
const openHeads = new Set(
  gh('pr', 'list', '--state', 'open', '--limit', '300', '--json', 'headRefName').map((pr) => pr.headRefName),
)
if (target) {
  const number = Number(target.replace(/^#/, ''))
  merged = merged.filter((pr) => (number ? pr.number === number : pr.headRefName === target))
  if (!merged.length) {
    console.error(`No merged pull request found for ${target}. Nothing was changed.`)
    process.exit(1)
  }
}
const prByBranch = new Map()
for (const pr of merged) if (!prByBranch.has(pr.headRefName)) prByBranch.set(pr.headRefName, pr)

// 2. Merged branches: worktrees, then the branch.
for (const branch of localBranches) {
  const pr = prByBranch.get(branch)
  if (!pr || branch === 'main') continue
  const label = `${branch} (#${pr.number})`
  if (openHeads.has(branch)) {
    skipped.push(`${label}: another PR from this branch is still open; kept`)
    continue
  }
  const tip = git('rev-parse', branch)
  if (tip !== pr.headRefOid && !isAncestor(tip, pr.headRefOid)) {
    skipped.push(`${label}: has local commits the merged PR does not have; kept`)
    continue
  }
  let blocked = false
  for (const tree of worktrees().filter((t) => t.branch === branch)) {
    if (tree.path === primary.path) {
      if (isDirty(primary.path)) {
        skipped.push(`${label}: the main checkout is on it with uncommitted changes; kept`)
        blocked = true
      } else if (!act('switch the main checkout to main', () => gitIn(primary.path, 'switch', 'main'))) {
        blocked = true
      }
    } else if (!removeWorktree(tree, `merged ${label}`)) {
      blocked = true
    }
  }
  if (!blocked) act(`delete branch ${label}`, () => git('branch', '-D', branch))
}

// 3. Leftover agent worktrees that hold nothing.
for (const tree of worktrees()) {
  if (!tree.branch?.startsWith('worktree-agent-')) continue
  if (!isAncestor(tree.branch, 'origin/main')) continue
  if (removeWorktree(tree, 'agent worktree with no commits beyond origin/main')) {
    act(`delete branch ${tree.branch}`, () => git('branch', '-D', tree.branch))
  }
}
for (const branch of localBranches) {
  if (!branch.startsWith('worktree-agent-')) continue
  if (worktrees().some((t) => t.branch === branch)) continue
  if (tryGit('rev-parse', '--verify', '--quiet', branch).status !== 0) continue
  if (isAncestor(branch, 'origin/main')) act(`delete branch ${branch} (agent, no worktree, no commits)`, () => git('branch', '-D', branch))
}
act('prune worktree records', () => git('worktree', 'prune'))

// 4. Main up to date, with its uncommitted work replayed on top.
const onMain = gitIn(primary.path, 'branch', '--show-current') === 'main'
if (!onMain) {
  skipped.push(`main checkout is on ${gitIn(primary.path, 'branch', '--show-current')}, not main; not pulled`)
} else {
  const dirty = gitIn(primary.path, 'status', '--porcelain')
  const message = `merged-cleanup ${new Date().toISOString()}`
  let stashed = false
  let stashSha = ''
  if (dirty) {
    const files = dirty.split('\n').length
    stashed = act(`stash ${files} changed file(s) in the main checkout ("${message}")`, () =>
      gitIn(primary.path, 'stash', 'push', '--include-untracked', '-m', message),
    )
    // The stash stack is shared by every checkout and session: find this entry by its unique
    // message and from then on name it only by commit id, never by position.
    if (stashed && !dryRun) {
      stashSha =
        gitIn(primary.path, 'stash', 'list', '--format=%H %gs')
          .split('\n')
          .find((line) => line.endsWith(message))
          ?.split(' ')[0] ?? ''
      if (!stashSha) skipped.push(`stash "${message}" not found after stashing; check git stash list`)
    }
  }
  const before = gitIn(primary.path, 'rev-parse', '--short', 'HEAD')
  const pulled = act('pull main (fast-forward only)', () => gitIn(primary.path, 'pull', '--ff-only', 'origin', 'main'))
  if (pulled && !dryRun) {
    const after = gitIn(primary.path, 'rev-parse', '--short', 'HEAD')
    done.push(before === after ? 'main was already up to date' : `main moved ${before} → ${after}`)
  }
  if (stashed && stashSha && !dryRun) {
    const apply = spawnSync('git', ['stash', 'apply', stashSha], { cwd: primary.path, encoding: 'utf8' })
    if (apply.status === 0) {
      done.push('replayed the stashed changes on main')
      // Drop the entry by finding its current position from its commit id.
      const position = gitIn(primary.path, 'stash', 'list', '--format=%H %gd')
        .split('\n')
        .find((line) => line.startsWith(stashSha))
        ?.split(' ')[1]
      if (position) gitIn(primary.path, 'stash', 'drop', position)
    } else {
      const conflicts = gitIn(primary.path, 'diff', '--name-only', '--diff-filter=U')
      skipped.push(
        `stash did not apply cleanly; it is kept ("${message}", commit ${stashSha.slice(0, 10)}). Conflicts:\n    ${conflicts.split('\n').join('\n    ') || apply.stderr.trim()}`,
      )
    }
  } else if (stashed && dryRun) {
    done.push('would replay the stash on main')
  }
}

// 5. Report.
console.log(done.length ? `Done:\n  ${done.join('\n  ')}` : 'Nothing to do.')
if (skipped.length) console.log(`\nNeeds attention:\n  ${skipped.join('\n  ')}`)
const gone = git('for-each-ref', '--format=%(refname:short) %(upstream:track)', 'refs/heads')
  .split('\n')
  .filter((line) => line.endsWith('[gone]'))
  .map((line) => line.split(' ')[0])
  .filter((branch) => !everMerged.has(branch))
  .filter((branch) => tryGit('rev-parse', '--verify', '--quiet', branch).status === 0)
if (gone.length) {
  console.log(`\nRemote deleted, no merged PR found (not touched):\n  ${gone.join('\n  ')}`)
}
process.exit(skipped.some((line) => line.startsWith('stash did not apply')) ? 2 : 0)
