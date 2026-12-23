// packages/test-utils/src/helpers/sql-census.ts

import { type SQL, sql } from 'drizzle-orm'

export interface SqlQueryRecord {
  sql: string
  normalized: string
  durationMs: number
  inTx: boolean
}

export interface SqlPatternStat {
  count: number
  totalMs: number
}

export interface SqlCensusResult<T> {
  result: T
  totalQueries: number
  txQueries: number
  totalMs: number
  queries: SqlQueryRecord[]
  byPattern: Map<string, SqlPatternStat>
  /** Count queries whose normalized SQL matches a substring or RegExp. */
  countMatching: (pattern: string | RegExp) => number
  /** Format a compact summary of the top SQL patterns (useful in assertion failure messages). */
  formatSummary: (topN?: number) => string
}

export interface ExplainAnalyzeResult {
  executionTimeMs: number
  planningTimeMs: number
  sharedHitBlocks: number
  sharedReadBlocks: number
  nodeTypes: string[]
  seqScanTables: string[]
  plan: Record<string, unknown>
}

interface PgClientLike {
  query: (...args: unknown[]) => unknown
  __auxxCensusWrapped?: boolean
  __auxxInTx?: boolean
}

interface PgPoolLike {
  connect?: (...args: unknown[]) => unknown
  query?: (...args: unknown[]) => unknown
}

type QueryRecorder = (text: string, durationMs: number, inTx: boolean) => void

// Active recorder stack so nested or sequential `measureQueries` calls stay isolated.
const activeRecorders = new WeakMap<object, Set<QueryRecorder>>()

/** Normalize SQL whitespace and parameter placeholders for grouping. */
export function normalizeSql(text: string): string {
  return text.replace(/\s+/g, ' ').replace(/\$\d+/g, '?').trim()
}

function extractQueryText(firstArg: unknown): string {
  if (typeof firstArg === 'string') return firstArg
  if (firstArg && typeof firstArg === 'object' && 'text' in firstArg) {
    return String((firstArg as { text: unknown }).text)
  }
  return String(firstArg ?? '')
}

function wrapClient(poolKey: object, client: PgClientLike): PgClientLike {
  if (client.__auxxCensusWrapped) return client
  client.__auxxCensusWrapped = true
  client.__auxxInTx = false

  const origQuery = client.query.bind(client)
  client.query = (...args: unknown[]) => {
    const recorders = activeRecorders.get(poolKey)
    const text = extractQueryText(args[0])
    const lowered = text.trim().toLowerCase()
    if (lowered.startsWith('begin')) client.__auxxInTx = true
    const inTx = Boolean(client.__auxxInTx)
    if (lowered.startsWith('commit') || lowered.startsWith('rollback')) {
      client.__auxxInTx = false
    }

    if (!recorders || recorders.size === 0) {
      return origQuery(...args)
    }

    const started = performance.now()
    const notify = () => {
      const durationMs = performance.now() - started
      for (const rec of recorders) rec(text, durationMs, inTx)
    }

    const out = origQuery(...args)
    if (out && typeof (out as PromiseLike<unknown>).then === 'function') {
      return (out as Promise<unknown>).finally(notify)
    }
    notify()
    return out
  }

  return client
}

function ensurePoolWrapped(pool: PgPoolLike): void {
  const key = pool as object
  if (activeRecorders.has(key)) return
  activeRecorders.set(key, new Set())

  if (typeof pool.connect === 'function') {
    const origConnect = pool.connect.bind(pool)
    pool.connect = (...args: unknown[]) => {
      if (typeof args[0] === 'function') {
        const cb = args[0] as (
          err: unknown,
          client: PgClientLike | undefined,
          release: unknown
        ) => void
        return origConnect((err: unknown, client: PgClientLike | undefined, release: unknown) =>
          cb(err, client ? wrapClient(key, client) : client, release)
        )
      }
      const res = origConnect(...args) as Promise<PgClientLike | undefined>
      return res.then((client) => (client ? wrapClient(key, client) : client))
    }
  } else if (typeof pool.query === 'function') {
    // Single-client fallback (e.g. unit-test mocks without `.connect`).
    wrapClient(key, pool as PgClientLike)
  }
}

/**
 * Measure every SQL statement executed against `db` while `fn()` runs.
 *
 * Works against real `pg.Pool`-backed Drizzle instances (like `getTestDb()` in
 * `vitest.integration.config.ts`) as well as lightweight single-client doubles.
 */
export async function measureQueries<T>(
  db: { $client?: unknown },
  fn: () => Promise<T>
): Promise<SqlCensusResult<T>> {
  const pool = db.$client as PgPoolLike | undefined
  if (!pool) {
    throw new Error('measureQueries requires a Drizzle db instance with `$client`.')
  }

  ensurePoolWrapped(pool)
  const recorders = activeRecorders.get(pool as object)!

  const queries: SqlQueryRecord[] = []
  const byPattern = new Map<string, SqlPatternStat>()
  let txQueries = 0
  let totalMs = 0

  const recorder: QueryRecorder = (text, durationMs, inTx) => {
    const normalized = normalizeSql(text)
    queries.push({ sql: text, normalized, durationMs, inTx })
    if (inTx) txQueries++
    totalMs += durationMs

    const key = normalized.slice(0, 200)
    const stat = byPattern.get(key) ?? { count: 0, totalMs: 0 }
    stat.count++
    stat.totalMs += durationMs
    byPattern.set(key, stat)
  }

  recorders.add(recorder)
  try {
    const result = await fn()
    return {
      result,
      totalQueries: queries.length,
      txQueries,
      totalMs,
      queries,
      byPattern,
      countMatching(pattern: string | RegExp): number {
        if (typeof pattern === 'string') {
          const needle = pattern.toLowerCase()
          return queries.filter((q) => q.normalized.toLowerCase().includes(needle)).length
        }
        return queries.filter((q) => pattern.test(q.normalized)).length
      },
      formatSummary(topN = 10): string {
        const sorted = [...byPattern.entries()]
          .sort((a, b) => b[1].count - a[1].count || b[1].totalMs - a[1].totalMs)
          .slice(0, topN)
        const lines = [
          `Total SQL: ${queries.length} (${txQueries} in tx, ${totalMs.toFixed(1)}ms)`,
          ...sorted.map(
            ([pattern, s]) =>
              `  ${String(s.count).padStart(3)}x (${s.totalMs.toFixed(1)}ms) ${pattern}`
          ),
        ]
        return lines.join('\n')
      },
    }
  } finally {
    recorders.delete(recorder)
  }
}

interface RawExplainNode {
  'Node Type'?: string
  'Relation Name'?: string
  'Shared Hit Blocks'?: number
  'Shared Read Blocks'?: number
  Plans?: RawExplainNode[]
}

function collectPlanMetrics(
  node: RawExplainNode,
  out: {
    sharedHitBlocks: number
    sharedReadBlocks: number
    nodeTypes: Set<string>
    seqScanTables: Set<string>
  }
): void {
  if (node['Node Type']) {
    out.nodeTypes.add(node['Node Type'])
    if (node['Node Type'] === 'Seq Scan' && node['Relation Name']) {
      out.seqScanTables.add(node['Relation Name'])
    }
  }
  out.sharedHitBlocks += node['Shared Hit Blocks'] ?? 0
  out.sharedReadBlocks += node['Shared Read Blocks'] ?? 0
  for (const child of node.Plans ?? []) {
    collectPlanMetrics(child, out)
  }
}

/**
 * Run `EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON)` on a Drizzle SQL query and return
 * structured timing, buffer hits/reads, node types, and any sequential-scanned tables.
 */
export async function explainAnalyze(
  db: { execute: (query: SQL) => Promise<unknown> },
  query: SQL
): Promise<ExplainAnalyzeResult> {
  const res = await db.execute(sql`EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON) ${query}`)
  const rows = Array.isArray(res) ? res : ((res as { rows?: unknown[] }).rows ?? [])
  const firstRow = rows[0] as Record<string, unknown> | undefined
  const rawPlan = firstRow?.['QUERY PLAN']
  const parsed = (typeof rawPlan === 'string' ? JSON.parse(rawPlan) : rawPlan) as Array<{
    Plan?: RawExplainNode
    'Execution Time'?: number
    'Planning Time'?: number
  }>

  const top = parsed?.[0]
  const rootPlan = top?.Plan ?? {}
  const metrics = {
    sharedHitBlocks: 0,
    sharedReadBlocks: 0,
    nodeTypes: new Set<string>(),
    seqScanTables: new Set<string>(),
  }
  collectPlanMetrics(rootPlan, metrics)

  return {
    executionTimeMs: top?.['Execution Time'] ?? 0,
    planningTimeMs: top?.['Planning Time'] ?? 0,
    sharedHitBlocks: metrics.sharedHitBlocks,
    sharedReadBlocks: metrics.sharedReadBlocks,
    nodeTypes: [...metrics.nodeTypes],
    seqScanTables: [...metrics.seqScanTables],
    plan: rootPlan as Record<string, unknown>,
  }
}
