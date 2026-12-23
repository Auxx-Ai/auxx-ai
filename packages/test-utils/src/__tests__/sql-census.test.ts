// packages/test-utils/src/__tests__/sql-census.test.ts

import { sql } from 'drizzle-orm'
import { describe, expect, it } from 'vitest'
import { explainAnalyze, measureQueries, normalizeSql } from '../helpers/sql-census'

function createFakePoolDb() {
  const client = {
    async query(textOrObj: string | { text: string }) {
      const text = typeof textOrObj === 'string' ? textOrObj : textOrObj.text
      return { rows: [{ text }] }
    },
  }
  const pool = {
    async connect() {
      return client
    },
    async query(textOrObj: string | { text: string }) {
      const c = await this.connect()
      return c.query(textOrObj)
    },
  }
  return { $client: pool }
}

describe('sql-census helpers', () => {
  it('normalizes whitespace and positional parameters', () => {
    expect(
      normalizeSql('SELECT *\n  FROM "FieldValue"\n  WHERE "entityId" = $1 AND "fieldId" = $2')
    ).toBe('SELECT * FROM "FieldValue" WHERE "entityId" = ? AND "fieldId" = ?')
  })

  it('counts queries, tracks tx boundaries, and cleans up after completion', async () => {
    const db = createFakePoolDb()

    const census = await measureQueries(db, async () => {
      await db.$client.query('SELECT id FROM "EntityInstance" WHERE id = $1')
      const c = await db.$client.connect()
      await c.query('BEGIN')
      await c.query('UPDATE "FieldValue" SET "valueText" = $1 WHERE id = $2')
      await c.query('UPDATE "FieldValue" SET "valueText" = $1 WHERE id = $2')
      await c.query('COMMIT')
      return 'ok'
    })

    expect(census.result).toBe('ok')
    expect(census.totalQueries).toBe(5)
    expect(census.txQueries).toBe(4)
    expect(census.countMatching('UPDATE "FieldValue"')).toBe(2)
    expect(census.countMatching(/EntityInstance/)).toBe(1)
    expect(census.formatSummary()).toContain('Total SQL: 5 (4 in tx')

    // Subsequent queries outside measureQueries are not recorded in the finished census.
    await db.$client.query('SELECT 1')
    expect(census.totalQueries).toBe(5)
  })

  it('parses EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON) output', async () => {
    const fakeDb = {
      async execute() {
        return {
          rows: [
            {
              'QUERY PLAN': [
                {
                  'Planning Time': 0.42,
                  'Execution Time': 1.85,
                  Plan: {
                    'Node Type': 'Nested Loop',
                    'Shared Hit Blocks': 10,
                    'Shared Read Blocks': 2,
                    Plans: [
                      {
                        'Node Type': 'Index Scan',
                        'Relation Name': 'EntityInstance',
                        'Shared Hit Blocks': 4,
                        'Shared Read Blocks': 0,
                      },
                      {
                        'Node Type': 'Seq Scan',
                        'Relation Name': 'FieldValue',
                        'Shared Hit Blocks': 6,
                        'Shared Read Blocks': 1,
                      },
                    ],
                  },
                },
              ],
            },
          ],
        }
      },
    }

    const plan = await explainAnalyze(fakeDb, sql`SELECT 1`)
    expect(plan.planningTimeMs).toBe(0.42)
    expect(plan.executionTimeMs).toBe(1.85)
    expect(plan.sharedHitBlocks).toBe(20)
    expect(plan.sharedReadBlocks).toBe(3)
    expect(plan.nodeTypes).toEqual(['Nested Loop', 'Index Scan', 'Seq Scan'])
    expect(plan.seqScanTables).toEqual(['FieldValue'])
  })
})
