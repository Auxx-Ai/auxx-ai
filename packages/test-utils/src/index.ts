// packages/test-utils/src/index.ts
// Main barrel export for @auxx/test-utils

export type {
  CreateTestAppInput,
  CreateTestConnectionInput,
  CreateTestDeveloperAccountInput,
  CreateTestOrganizationInput,
  CreateTestUserInput,
} from './fixtures'
// Test fixtures
export {
  createTestApp,
  createTestConnection,
  createTestDeveloperAccount,
  createTestOrganization,
  createTestUser,
} from './fixtures'
// Global test database access
export { getTestDb } from './globals'
export type { TestDatabase } from './globals.d'
// Test helpers
export type {
  ExplainAnalyzeResult,
  SqlCensusResult,
  SqlPatternStat,
  SqlQueryRecord,
} from './helpers'
export {
  createTestContext,
  expectRecordCount,
  explainAnalyze,
  measureQueries,
  normalizeSql,
  truncateTable,
  truncateTables,
} from './helpers'
