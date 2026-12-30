// packages/lib/src/workflows/workflow-execution-service.ts

import { type Database, database, schema } from '@auxx/database'
import { createScopedLogger } from '@auxx/logger'
import { and, desc, eq, gt, gte, lt, lte, or } from 'drizzle-orm'
import { UsageLimitError } from '../errors'
import { getQueue, Queues } from '../jobs/queues'
import { SystemUserService } from '../users/system-user-service'
import { type GraphDocument, hydrateGraph } from '../workflow-engine/catalog/graph-hydration'
import { HYDRATION_OPTIONS } from '../workflow-engine/catalog/hydration-policy'
import { calculateTotalTokens } from '../workflow-engine/core/execution-utils'
import { executeSingleNode } from '../workflow-engine/core/single-node-executor'
import type {
  NodeExecutionResult,
  PauseReason,
  StoredExecutionContext,
} from '../workflow-engine/core/types'
import {
  type ExecutionState,
  JoinState, // V5: Added for join state deserialization
  NodeRunningStatus,
  toWorkflowTriggerType,
  WorkflowPausedException,
} from '../workflow-engine/core/types'
// Type-only — the VALUE is loaded dynamically in `initializeEngine()` to break
// an import cycle. See the comment there before making this a static import.
import type { WorkflowEngine } from '../workflow-engine/core/workflow-engine'
import { WorkflowGraphBuilder } from '../workflow-engine/core/workflow-graph-builder'
import { RedisWorkflowExecutionReporter } from '../workflow-engine/execution-reporter'
import { buildWorkflowResumeJobId } from '../workflow-engine/nodes/wait/resume-job-id'
import { WorkflowEventType } from '../workflow-engine/shared/types'
import {
  type ErrorHandler,
  type ListRunOptions,
  NodeTriggerSource,
  type PaginatedResult,
  // type RunWorkflowParams,
  type RunNodeParams,
  type WorkflowExecutionError,
  WorkflowExecutionStatus,
  type WorkflowNode,
  type WorkflowNodeExecution,
  type WorkflowRun,
  WorkflowRunStatus,
  type WorkflowRunStatusValue,
  type WorkflowRunWithDetails,
  type WorkflowTriggerEvent,
  WorkflowTriggerSource,
  WorkflowTriggerType,
} from './types'

type SerializedExecutionState = {
  executionId: string
  workflowId: string
  status: WorkflowExecutionStatus
  currentNodeId: string | null
  visitedNodes: string[]
  nodeResults: Record<string, NodeExecutionResult>
  context: StoredExecutionContext
  startedAt: Date
  pausedAt?: Date
  pauseReason?: PauseReason
  resumeData?: any
  executionTracking?: any
  // Legacy fields for compatibility
  variables: Record<string, any>
  systemVariables: Record<string, any>
  nodeVariables: Record<string, Record<string, any>>
  logs: any[]
  executionPath: string[]
  /** Pre-V5 runs stored join states at the top level rather than under `context`. */
  joinStates?: Record<string, any>
}

/**
 * The subset of a `WorkflowRun` row that `createRun` returns. `executeWorkflowAsync`
 * accepts this shape too — it only reads these columns.
 */
export type CreatedWorkflowRun = Pick<
  WorkflowRun,
  | 'id'
  | 'organizationId'
  | 'workflowAppId'
  | 'workflowId'
  | 'sequenceNumber'
  | 'type'
  | 'triggeredFrom'
  | 'version'
  | 'inputs'
  | 'status'
  | 'totalTokens'
  | 'totalSteps'
  | 'createdBy'
  | 'createdAt'
>

const logger = createScopedLogger('workflow-execution-service')

/**
 * Create a workflow run record directly without instantiating WorkflowExecutionService.
 * Accepts optional overrides for status, error, finishedAt, elapsedTime to support
 * creating runs in terminal states (e.g., FAILED polling trigger runs).
 *
 * The only writer of `WorkflowRun.createdBy`, which is an FK to `User.id`. `userId`
 * is therefore deliberately nullable: headless starts (schedulers, pollers, app
 * triggers) have no acting user and must pass the absence through, so this resolves
 * the org's system user. Callers must never substitute a placeholder id of their own
 * — no such `User` row exists and the insert would fail its FK constraint.
 */
export async function createWorkflowRun(
  db: Database,
  params: {
    workflow: {
      id: string
      workflowAppId: string
      triggerType: string | null
      version: number
      graph: any
    }
    organizationId: string
    inputs: Record<string, any>
    mode: 'test' | 'production'
    /** Acting user, or `null`/`undefined` for a headless run (resolves to the org system user). */
    userId: string | null | undefined
    status?: WorkflowRunStatusValue
    error?: string
    finishedAt?: Date
    elapsedTime?: number
    /**
     * What started this run. Defaults from `mode` — `APP_RUN` in production,
     * `DEBUGGING` in test. Doors that are neither (a webhook hit, a public
     * share) pass their own so run history can tell them apart.
     */
    triggeredFrom?: (typeof WorkflowTriggerSource)[keyof typeof WorkflowTriggerSource]
    /**
     * The `EndUser` who triggered this run, for public-share runs. Omit for
     * every other door — an internal run has no end user, and this is an FK to
     * `EndUser.id`, not `User.id`.
     */
    endUserId?: string | null
    /** Over the plan limit, save the run as FAILED instead of throwing, so its inputs survive. */
    saveWhenOverLimit?: boolean
  }
) {
  const { workflow, organizationId, inputs, mode, userId } = params
  let limitError: string | undefined

  // Usage guard: count workflow runs (skip test/dry-run mode)
  if (mode === 'production') {
    const { createUsageGuard } = await import('../usage/create-usage-guard')
    const guard = await createUsageGuard(db)
    if (guard) {
      const usageResult = await guard.consume(organizationId, 'workflowRuns', {
        userId: userId ?? undefined,
      })
      if (!usageResult.allowed && params.saveWhenOverLimit) {
        limitError = 'Not run: the monthly workflow run limit was reached'
      } else if (!usageResult.allowed) {
        throw new UsageLimitError({
          metric: 'workflowRuns',
          current: usageResult.current ?? 0,
          limit: usageResult.limit ?? 0,
          message:
            'You have reached your monthly workflow execution limit. Upgrade your plan to run more workflows.',
        })
      }
    }
  }

  // Get next sequence number
  const [lastRun] = await db
    .select({ sequenceNumber: schema.WorkflowRun.sequenceNumber })
    .from(schema.WorkflowRun)
    .where(eq(schema.WorkflowRun.workflowAppId, workflow.workflowAppId))
    .orderBy(desc(schema.WorkflowRun.sequenceNumber))
    .limit(1)
  const sequenceNumber = (lastRun?.sequenceNumber ?? 0) + 1

  // Count nodes for progress tracking
  const graph = WorkflowGraphBuilder.buildGraph(workflow)
  const nodeCount = graph.nodes.size

  // Resolve user
  const effectiveUserId =
    userId || (await SystemUserService.getSystemUserForActions(organizationId))

  const [workflowRun] = await db
    .insert(schema.WorkflowRun)
    .values({
      organizationId,
      workflowAppId: workflow.workflowAppId,
      workflowId: workflow.id,
      sequenceNumber,
      type: workflow.triggerType || WorkflowTriggerType.MANUAL,
      triggeredFrom:
        params.triggeredFrom ??
        (mode === 'production' ? WorkflowTriggerSource.APP_RUN : WorkflowTriggerSource.DEBUGGING),
      version: workflow.version.toString(),
      graph: workflow.graph || {},
      inputs,
      status: limitError ? WorkflowRunStatus.FAILED : (params.status ?? WorkflowRunStatus.RUNNING),
      error: limitError ?? params.error,
      finishedAt: limitError ? new Date() : params.finishedAt,
      elapsedTime: params.elapsedTime ?? 0,
      totalTokens: 0,
      totalSteps: nodeCount,
      createdBy: effectiveUserId,
      endUserId: params.endUserId ?? null,
    })
    .returning({
      id: schema.WorkflowRun.id,
      organizationId: schema.WorkflowRun.organizationId,
      workflowAppId: schema.WorkflowRun.workflowAppId,
      workflowId: schema.WorkflowRun.workflowId,
      sequenceNumber: schema.WorkflowRun.sequenceNumber,
      type: schema.WorkflowRun.type,
      triggeredFrom: schema.WorkflowRun.triggeredFrom,
      version: schema.WorkflowRun.version,
      inputs: schema.WorkflowRun.inputs,
      status: schema.WorkflowRun.status,
      totalTokens: schema.WorkflowRun.totalTokens,
      totalSteps: schema.WorkflowRun.totalSteps,
      createdBy: schema.WorkflowRun.createdBy,
      createdAt: schema.WorkflowRun.createdAt,
    })

  return workflowRun!
}

export interface WorkflowExecutionServiceOptions {
  errorHandler?: ErrorHandler
}

export class WorkflowExecutionService {
  private workflowEngine?: WorkflowEngine
  private executingWorkflows = new Map<
    string,
    { startTime: Date; timeout?: NodeJS.Timeout; executionId?: string }
  >()
  private initPromise: Promise<void>
  private errorHandler?: ErrorHandler

  constructor(
    private db: Database = database,
    options: WorkflowExecutionServiceOptions = {}
  ) {
    this.errorHandler = options.errorHandler

    // Construct AND initialize the engine off the constructor — see `engine()`.
    this.initPromise = this.initializeEngine()
  }

  /**
   * Throw an error using the configured error handler or default behavior
   */
  private throwError(error: WorkflowExecutionError): never {
    if (this.errorHandler) {
      return this.errorHandler(error)
    }
    throw new Error(error.message)
  }

  /**
   * Build the engine and register its default processors.
   *
   * The `WorkflowEngine` import is DYNAMIC, and deliberately so: this module is
   * the only edge back into `workflow-engine/` from the rest of lib, and it
   * closes a cycle —
   * `workflow-engine/nodes/base-ai-node` → cache/field-hooks/sequences →
   * here → `workflow-engine/core/workflow-engine` →
   * `node-processor-registry` → `action-nodes/ai-v2` → back to
   * `base-ai-node`. Whichever module in that ring is imported FIRST wins;
   * entering at `base-ai-node` leaves `BaseAiNodeProcessor` undefined and
   * `ai-v2.ts` dies with `Class extends value undefined`. Production happens to
   * enter at the engine, so it works; anything importing a node module
   * directly does not.
   */
  private async initializeEngine() {
    const { WorkflowEngine } = await import('../workflow-engine/core/workflow-engine')
    this.workflowEngine = new WorkflowEngine()
    await this.workflowEngine.getNodeRegistry().initializeWithDefaults()
  }

  /**
   * The initialized engine. Every caller goes through here, which also closes a
   * pre-existing race: only two of the six former `this.workflowEngine` uses
   * awaited `initPromise`, so the rest could reach a registry that had not
   * finished `initializeWithDefaults()`.
   */
  private async engine(): Promise<WorkflowEngine> {
    await this.initPromise
    if (!this.workflowEngine) throw new Error('Workflow engine failed to initialize')
    return this.workflowEngine
  }

  /**
   * Create a new workflow run without executing it.
   *
   * `userId` is nullable — see {@link createWorkflowRun}, which resolves the org
   * system user when no acting user is supplied.
   */
  async createRun(params: {
    workflowId: string
    inputs: Record<string, any>
    mode: 'test' | 'production'
    /** Acting user, or `null`/`undefined` for a headless run (resolves to the org system user). */
    userId: string | null | undefined
    organizationId: string
    userEmail?: string
    userName?: string
    /** See {@link createWorkflowRun}. Omit unless this door is neither an app run nor a debug run. */
    triggeredFrom?: (typeof WorkflowTriggerSource)[keyof typeof WorkflowTriggerSource]
  }): Promise<CreatedWorkflowRun> {
    const { workflowId, inputs, mode, userId, organizationId } = params

    // Get workflow with validation
    const workflow = await this.db.query.Workflow.findFirst({
      where: (workflows, { eq, and }) =>
        and(eq(workflows.id, workflowId), eq(workflows.organizationId, organizationId)),
      with: {
        workflowApp: true,
      },
    })

    if (!workflow) {
      throw new Error('Workflow not found')
    }
    logger.info('create run:', workflow?.workflowAppId, workflowId, organizationId)

    return createWorkflowRun(this.db, {
      workflow,
      organizationId,
      inputs,
      mode,
      userId,
      triggeredFrom: params.triggeredFrom,
    })
  }

  /**
   * Execute workflow asynchronously with optional reporter for events
   */
  async executeWorkflowAsync(
    workflowRun: CreatedWorkflowRun,
    reporter?: RedisWorkflowExecutionReporter,
    userEmail?: string,
    userName?: string
  ): Promise<void> {
    try {
      // Get workflow details
      const [workflow] = await this.db
        .select()
        .from(schema.Workflow)
        .where(eq(schema.Workflow.id, workflowRun.workflowId))
        .limit(1)

      if (!workflow) {
        throw new Error('Workflow not found')
      }

      // Get organization details
      const [organization] = await this.db
        .select({
          name: schema.Organization.name,
          handle: schema.Organization.handle,
        })
        .from(schema.Organization)
        .where(eq(schema.Organization.id, workflowRun.organizationId))
        .limit(1)

      // Create trigger event
      const triggerEvent: WorkflowTriggerEvent = {
        type: toWorkflowTriggerType(workflow.triggerType),
        data: workflowRun.inputs as Record<string, any>,
        timestamp: new Date(),
        organizationId: workflowRun.organizationId,
        userId: workflowRun.createdBy ?? undefined,
        userEmail: userEmail || undefined,
        userName: userName || undefined,
        organizationName: organization?.name || undefined,
        organizationHandle: organization?.handle || undefined,
      }

      // Execute workflow with optional reporter
      const result = await (await this.engine()).executeWorkflow(workflow, triggerEvent, {
        debug: workflowRun.triggeredFrom === WorkflowTriggerSource.DEBUGGING,
        organizationId: workflowRun.organizationId,
        workflowRunId: workflowRun.id,
        workflowAppId: workflowRun.workflowAppId,
        reporter, // Pass reporter to engine
      })
      const createdAt = new Date(workflowRun.createdAt)

      // Update workflow run with results
      const terminalStatus =
        result.status === WorkflowExecutionStatus.COMPLETED
          ? WorkflowRunStatus.SUCCEEDED
          : WorkflowRunStatus.FAILED
      await this.db
        .update(schema.WorkflowRun)
        .set({
          outputs: result.context?.variables || {},
          status: terminalStatus,
          error: result.error,
          elapsedTime: (Date.now() - createdAt.getTime()) / 1000,
          finishedAt: new Date(),
          totalTokens: calculateTotalTokens(result.nodeResults),
        })
        .where(eq(schema.WorkflowRun.id, workflowRun.id))
      await this.completeSequenceRunIfActive(
        workflowRun.id,
        terminalStatus === WorkflowRunStatus.SUCCEEDED ? 'completed' : 'failed'
      )
    } catch (error) {
      if (error instanceof WorkflowPausedException) {
        // Handle workflow pause correctly - this is expected behavior, not an error
        await this.db
          .update(schema.WorkflowRun)
          .set({
            status: WorkflowRunStatus.WAITING,
            pausedAt: new Date(),
            pausedNodeId: error.state.currentNodeId,
            serializedState: this.serializeExecutionState(error.state),
          })
          .where(eq(schema.WorkflowRun.id, workflowRun.id))

        // Note: Pause events are already emitted by the workflow engine

        // Don't treat pause as error - return normally
        logger.info('Workflow execution paused', {
          workflowRunId: workflowRun.id,
          nodeId: error.state.currentNodeId,
          reason: error.state.pauseReason?.type,
        })
        return
      }

      // Handle real errors
      await this.db
        .update(schema.WorkflowRun)
        .set({
          status: WorkflowRunStatus.FAILED,
          error: error instanceof Error ? error.message : 'Unknown error',
          finishedAt: new Date(),
        })
        .where(eq(schema.WorkflowRun.id, workflowRun.id))
      await this.completeSequenceRunIfActive(workflowRun.id, 'failed')
      throw error
    }
  }

  /**
   * Run a single node
   */
  async runSingleNode(params: RunNodeParams): Promise<WorkflowNodeExecution> {
    const { workflowAppId, workflowId, nodeId, inputs, userId, organizationId } = params

    try {
      // Ensure the workflow engine is initialized
      await this.initPromise

      // Get workflow with graph data
      const [workflow] = await this.db
        .select()
        .from(schema.Workflow)
        .where(
          and(
            eq(schema.Workflow.id, workflowId),
            eq(schema.Workflow.workflowAppId, workflowAppId),
            eq(schema.Workflow.organizationId, organizationId)
          )
        )
        .limit(1)

      if (!workflow) {
        logger.warn('Workflow not found', { workflowId, workflowAppId, organizationId })
        throw new Error('Workflow not found')
      }

      // Get organization details for execution context (name + handle required by app blocks)
      const [organization] = await this.db
        .select({
          name: schema.Organization.name,
          handle: schema.Organization.handle,
        })
        .from(schema.Organization)
        .where(eq(schema.Organization.id, organizationId))
        .limit(1)

      // Build graph to find node (engine handles all transformation)
      const graph = WorkflowGraphBuilder.buildGraph(workflow)
      const graphNode = graph.nodes.get(nodeId)

      if (!graphNode) {
        logger.warn('Node not found', { workflowId, workflowAppId, organizationId })
        throw new Error('Node not found in workflow')
      }

      // Convert GraphNode to WorkflowNode format for execution
      const node: WorkflowNode = {
        id: graphNode.id,
        workflowId: workflow.id,
        nodeId: graphNode.id,
        type: graphNode.type,
        name: graphNode.data?.title || graphNode.data?.name || 'Untitled',
        description: graphNode.data?.desc,
        data: graphNode.data || {},
        // connections: {},
        metadata: graphNode.data?.metadata || {},
      }

      // Convert array format to Record for engine and storage
      const processedInputs = inputs.reduce(
        (acc, input) => {
          acc[input.variableId] = input.value
          return acc
        },
        {} as Record<string, any>
      )

      // Store the structured inputs metadata for analytics/debugging
      const inputMetadata = inputs.map((input) => ({
        variableId: input.variableId,
        nodeId: input.nodeId,
        type: input.type,
        lastUpdated: input.lastUpdated,
      }))

      // Create a standalone node execution record
      const effectiveUserId =
        userId || (await SystemUserService.getSystemUserForActions(organizationId))

      const [nodeExecution] = await this.db
        .insert(schema.WorkflowNodeExecution)
        .values({
          organizationId,
          workflowAppId,
          workflowId,
          workflowRunId: null, // No associated workflow run
          triggeredFrom: NodeTriggerSource.SINGLE_STEP,
          index: 1,
          nodeId,
          nodeType: node.type,
          title: node.name,
          inputs: processedInputs, // Store as Record for compatibility
          status: NodeRunningStatus.Running as any,
          createdById: effectiveUserId, // Use system user if userId is null
          executionMetadata: { inputMetadata }, // Store metadata separately
        })
        .returning()

      // Get node processor (registry already initialized in constructor)
      const nodeRegistry = (await this.engine()).getNodeRegistry()
      const processor = nodeRegistry.getProcessor(node.type)

      if (!processor) {
        throw new Error(`No processor found for node type: ${node.type}`)
      }

      // Execute the node using standalone executeSingleNode function
      const startTime = Date.now()

      try {
        // Use standalone executeSingleNode with initialized registry
        const result = await executeSingleNode(
          node,
          processedInputs,
          {
            workflowId,
            executionId: `node-${nodeId}-${Date.now()}`,
            organizationId,
            userId,
            userEmail: params.userEmail,
            userName: params.userName,
            organizationName: params.organizationName ?? organization?.name ?? undefined,
            organizationHandle: params.organizationHandle ?? organization?.handle ?? undefined,
          },
          nodeRegistry,
          workflow,
          this.db
        )

        const endTime = Date.now()
        const elapsedTime = (endTime - startTime) / 1000

        // Update node execution with results
        const [updatedExecution] = await this.db
          .update(schema.WorkflowNodeExecution)
          .set({
            outputs: result.outputs || null,
            processData: result.processData || null,
            status: NodeRunningStatus.Succeeded as any,
            error: null,
            elapsedTime,
            finishedAt: new Date(),
            executionMetadata: undefined,
          })
          .where(eq(schema.WorkflowNodeExecution.id, nodeExecution!.id))
          .returning()

        if (!updatedExecution) {
          throw new Error(`Node execution ${nodeExecution!.id} disappeared while running`)
        }

        return updatedExecution
      } catch (executionError) {
        const elapsedTime = (Date.now() - startTime) / 1000

        // BlockValidationError — store structured field data and return instead of
        // throwing so the frontend onSuccess handler can surface per-field messages.
        if (
          executionError instanceof Error &&
          (executionError as any).name === 'BlockValidationError'
        ) {
          const fields = (executionError as any).fields as Array<{
            field: string
            message: string
          }>
          const [updatedExecution] = await this.db
            .update(schema.WorkflowNodeExecution)
            .set({
              status: NodeRunningStatus.Failed as any,
              error: executionError.message,
              elapsedTime,
              finishedAt: new Date(),
              executionMetadata: {
                validationError: { fields, message: executionError.message },
              },
            })
            .where(eq(schema.WorkflowNodeExecution.id, nodeExecution!.id))
            .returning()
          return updatedExecution!
        }

        // BlockRuntimeError — store as a failed execution with runtime error metadata.
        // Return instead of re-throwing so the frontend onSuccess handler can render
        // the app error differently from a platform crash.
        if (
          executionError instanceof Error &&
          (executionError as any).name === 'BlockRuntimeError'
        ) {
          const [updatedExecution] = await this.db
            .update(schema.WorkflowNodeExecution)
            .set({
              status: NodeRunningStatus.Failed as any,
              error: executionError.message,
              elapsedTime,
              finishedAt: new Date(),
              executionMetadata: {
                runtimeError: {
                  message: executionError.message,
                  code: (executionError as any).code,
                },
                consoleLogs: (executionError as any).consoleLogs || [],
              },
            })
            .where(eq(schema.WorkflowNodeExecution.id, nodeExecution!.id))
            .returning()
          return updatedExecution!
        }

        // Unhandled Lambda errors (app threw a plain Error) — store with appError
        // metadata so the frontend can distinguish app failures from platform crashes.
        const errorMessage =
          executionError instanceof Error ? executionError.message : 'Unknown error'
        const isAppError = errorMessage.startsWith('Lambda execution failed:')
        const consoleLogs =
          executionError && typeof executionError === 'object' && 'consoleLogs' in executionError
            ? (executionError as any).consoleLogs || []
            : []

        const [updatedExecution] = await this.db
          .update(schema.WorkflowNodeExecution)
          .set({
            status: NodeRunningStatus.Failed as any,
            error: errorMessage,
            elapsedTime,
            finishedAt: new Date(),
            ...(isAppError && {
              executionMetadata: {
                appError: true,
                consoleLogs,
              },
            }),
          })
          .where(eq(schema.WorkflowNodeExecution.id, nodeExecution!.id))
          .returning()

        // App errors return (shown in result tab), platform errors re-throw (trigger onError)
        if (isAppError) {
          return updatedExecution!
        }
        throw executionError
      }
    } catch (error) {
      logger.error('Failed to run node', { error, nodeId, workflowId, organizationId })
      throw new Error(error instanceof Error ? error.message : 'Failed to run node')
    }
  }

  /**
   * Get workflow run with all details.
   *
   * A read boundary (plan 23 §4.2): both graphs on this row reach the client
   * unprojected — `WorkflowRun.graph` (the verbatim snapshot taken at
   * `createRun`) and the joined `Workflow.graph`. The run-history execution
   * tree is built from the first and the tracing tab silently falls back to
   * the second, so the two must arrive in the SAME shape or one variable name
   * carries two documents.
   */
  async getWorkflowRun(runId: string, organizationId: string): Promise<WorkflowRunWithDetails> {
    const run = await this.db.query.WorkflowRun.findFirst({
      where: and(
        eq(schema.WorkflowRun.id, runId),
        eq(schema.WorkflowRun.organizationId, organizationId)
      ),
      with: {
        workflow: true,
        workflowApp: true,
        createdBy: true,
        nodeExecutions: {
          orderBy: [schema.WorkflowNodeExecution.index],
        },
      },
    })

    if (!run) {
      throw new Error('Workflow run not found')
    }

    return {
      ...run,
      graph: run.graph ? hydrateGraph(run.graph as GraphDocument, HYDRATION_OPTIONS) : run.graph,
      ...(run.workflow
        ? {
            workflow: {
              ...run.workflow,
              graph: run.workflow.graph
                ? hydrateGraph(run.workflow.graph as GraphDocument, HYDRATION_OPTIONS)
                : run.workflow.graph,
            },
          }
        : {}),
    }
  }

  /**
   * Serialize execution state for database storage
   */
  private serializeExecutionState(state: ExecutionState): SerializedExecutionState {
    // V5: Serialize join states using toJSON
    const serializedJoinStates = state.context.joinStates
      ? Object.fromEntries(
          Object.entries(state.context.joinStates).map(([k, v]) => [k, v.toJSON()])
        )
      : undefined

    return {
      executionId: state.executionId,
      workflowId: state.workflowId,
      status: state.status,
      currentNodeId: state.currentNodeId,
      visitedNodes: Array.from(state.visitedNodes),
      nodeResults: state.nodeResults,
      context: {
        ...state.context,
        // V5: Add serialized join states for recovery
        joinStates: serializedJoinStates,
      },
      startedAt: state.startedAt,
      pausedAt: state.pausedAt,
      pauseReason: state.pauseReason,
      resumeData: state.resumeData,
      // Include execution tracking for proper pause/resume depth tracking
      executionTracking: state.executionTracking,
      // Legacy fields for compatibility
      variables: state.context.variables,
      systemVariables: state.context.systemVariables,
      nodeVariables: state.context.nodeVariables,
      logs: state.context.logs,
      executionPath: state.context.executionPath,
    }
  }

  /**
   * Resume a paused workflow from a specific node
   * This is called when manual confirmation nodes are approved/denied or when wait conditions are met
   */
  async resumeWorkflow(workflowRunId: string, fromNodeId: string, nodeOutput?: any): Promise<void> {
    console.log('RESUME WORKFLOW CALLED', workflowRunId, fromNodeId, nodeOutput)
    try {
      // Ensure engine is initialized
      await this.initPromise

      logger.info('Starting workflow resume', { workflowRunId, fromNodeId, nodeOutput })

      // Load complete workflow run data with all relationships
      const workflowRun = await this.db.query.WorkflowRun.findFirst({
        where: eq(schema.WorkflowRun.id, workflowRunId),
        with: {
          workflow: true,
          createdBy: {
            columns: { email: true, name: true },
          },
        },
      })

      if (!workflowRun) {
        throw new Error(`Workflow run not found: ${workflowRunId}`)
      }

      if (workflowRun.status !== WorkflowRunStatus.WAITING) {
        logger.warn('Attempted to resume workflow not in WAITING status', {
          workflowRunId,
          currentStatus: workflowRun.status,
          fromNodeId,
        })
        throw new Error(`Cannot resume workflow in status ${workflowRun.status}`)
      }

      // Validate serialized state exists
      if (!workflowRun.serializedState) {
        throw new Error(`No serialized state found for workflow run: ${workflowRunId}`)
      }

      // Get organization details for context
      const [organization] = await this.db
        .select({
          name: schema.Organization.name,
          handle: schema.Organization.handle,
        })
        .from(schema.Organization)
        .where(eq(schema.Organization.id, workflowRun.organizationId))
        .limit(1)

      // Deserialize execution state using proper deserialization
      const serializedState = workflowRun.serializedState as SerializedExecutionState

      // V5: Deserialize join states from JSON
      const joinStates =
        serializedState?.context?.joinStates || serializedState?.joinStates
          ? Object.fromEntries(
              Object.entries(
                (serializedState?.context?.joinStates || serializedState?.joinStates) as Record<
                  string,
                  any
                >
              ).map(([k, v]) => [k, JoinState.fromJSON(v)])
            )
          : undefined

      const executionState: ExecutionState = {
        executionId: workflowRun.id,
        workflowId: workflowRun.workflowId,
        status: WorkflowExecutionStatus.PAUSED,
        currentNodeId: fromNodeId,
        visitedNodes: new Set(serializedState?.visitedNodes || []),
        nodeResults: serializedState?.nodeResults || {},
        context: {
          variables: serializedState?.variables || {},
          systemVariables: serializedState?.systemVariables || {},
          nodeVariables: serializedState?.nodeVariables || {},
          logs: serializedState?.logs || [],
          executionPath: serializedState?.executionPath || [],
          // V5: Restore join states
          joinStates,
          // V5: Restore branch context flags
          isBranchContext: serializedState?.context?.isBranchContext || false,
          parentExecutionId: serializedState?.context?.parentExecutionId,
          waitingJoin: serializedState?.context?.waitingJoin,
        },
        startedAt: new Date(workflowRun.createdAt),
        pausedAt: workflowRun.pausedAt ? new Date(workflowRun.pausedAt) : new Date(),
        pauseReason: serializedState?.pauseReason,
        // Restore execution tracking for proper depth continuation
        executionTracking: serializedState?.executionTracking,
        resumeData: {
          resumedAt: new Date(),
          resumedBy: workflowRun.createdBy,
          fromNodeId,
          nodeOutput,
        },
      }

      // Update workflow run status to RUNNING before resuming
      await this.db
        .update(schema.WorkflowRun)
        .set({
          status: WorkflowRunStatus.RUNNING,
          pausedAt: null,
          resumeAt: null,
          pausedNodeId: null,
        })
        .where(eq(schema.WorkflowRun.id, workflowRunId))

      // Create reporter for SSE events during resume
      const reporter = new RedisWorkflowExecutionReporter(workflowRunId)

      // Prepare resume options
      const resumeOptions = {
        fromNodeId,
        nodeOutput,
        variables: {
          resumedAt: new Date().toISOString(),
          resumedBy: workflowRun.createdBy,
        },
        workflowRunId,
        workflowAppId: workflowRun.workflowAppId, // Required for creating node execution records
        organizationId: workflowRun.organizationId, // Required for creating node execution records
        reporter,
        skipValidation: false,
        // Re-derived from the run row, identical to the initial execution above — NOT
        // read back out of `serializedState`. A run already paused when this shipped has
        // no debug flag in its blob, and re-deriving covers those too. Without it the
        // second half of a builder test run (anything after a Wait/approval pause) ran
        // as a production run and the Answer node really sent mail to the customer.
        debug: workflowRun.triggeredFrom === WorkflowTriggerSource.DEBUGGING,
      }

      logger.info('Resuming workflow execution via engine', {
        workflowRunId,
        fromNodeId,
        hasNodeOutput: !!nodeOutput,
      })

      // Resume execution using the workflow engine
      const result = await (await this.engine()).resumeExecution(executionState, resumeOptions)
      const isTerminal =
        result.status === WorkflowExecutionStatus.COMPLETED ||
        result.status === WorkflowExecutionStatus.FAILED

      // Handle successful resume - update database with final results
      await this.db
        .update(schema.WorkflowRun)
        .set({
          outputs: result.context?.variables || {},
          status:
            result.status === WorkflowExecutionStatus.COMPLETED
              ? WorkflowRunStatus.SUCCEEDED
              : result.status === WorkflowExecutionStatus.FAILED
                ? WorkflowRunStatus.FAILED
                : WorkflowRunStatus.RUNNING,
          finishedAt: isTerminal ? new Date() : null,
          error: result.error,
          elapsedTime: (Date.now() - new Date(workflowRun.createdAt).getTime()) / 1000,
          totalTokens: calculateTotalTokens(result.nodeResults),
          // Clear serialized state if workflow completed
          serializedState: isTerminal
            ? null
            : this.serializeExecutionState({
                ...executionState,
                status: result.status,
                context: {
                  ...executionState.context,
                  variables: result.context?.variables || {},
                },
              }),
        })
        .where(eq(schema.WorkflowRun.id, workflowRunId))

      if (isTerminal) {
        await this.completeSequenceRunIfActive(
          workflowRunId,
          result.status === WorkflowExecutionStatus.COMPLETED ? 'completed' : 'failed'
        )
      }

      logger.info('Workflow resume completed successfully', {
        workflowRunId,
        fromNodeId,
        finalStatus: result.status,
      })
    } catch (error) {
      // Handle WorkflowPausedException during resume - this is valid behavior
      if (error instanceof WorkflowPausedException) {
        logger.info('Workflow paused again during resume', {
          workflowRunId,
          fromNodeId,
          pausedAtNode: error.state.currentNodeId,
          reason: error.state.pauseReason?.type,
        })

        // Update database with new pause state
        await this.db
          .update(schema.WorkflowRun)
          .set({
            status: WorkflowRunStatus.WAITING,
            pausedAt: new Date(),
            pausedNodeId: error.state.currentNodeId,
            serializedState: this.serializeExecutionState(error.state),
          })
          .where(eq(schema.WorkflowRun.id, workflowRunId))

        // Resume from pause is considered successful - workflow is properly paused
        return
      }

      // Handle real errors during resume
      logger.error('Failed to resume workflow execution', {
        workflowRunId,
        fromNodeId,
        error: error instanceof Error ? error.message : String(error),
      })

      // Update workflow run with error
      await this.db
        .update(schema.WorkflowRun)
        .set({
          status: WorkflowRunStatus.FAILED,
          error: error instanceof Error ? error.message : 'Unknown error',
          finishedAt: new Date(),
        })
        .where(eq(schema.WorkflowRun.id, workflowRunId))
      await this.completeSequenceRunIfActive(workflowRunId, 'failed')

      throw error
    }
  }

  /**
   * Client-notifications plan §4.1/§7 Q5 — run-completion fix. Nothing previously moved a
   * `SequenceRun` off `'active'` once its compiled workflow finished, which silently broke
   * per-sequence stats AND blocked re-enrollment (the active-run unique index never frees
   * up). Hooked at every place a `WorkflowRun` reaches a terminal status (SUCCEEDED/FAILED)
   * rather than gating on `WorkflowApp.ownerType==='sequence'` — `SequenceRun.workflowRunId`
   * is already unique, so a miss (the overwhelming majority of workflow runs are NOT
   * sequences) is one indexed lookup. Idempotent: only touches a run that's still `'active'`,
   * so it can't clobber a run that already exited via reply/bounce/unsubscribe/manual/etc.
   */
  private async completeSequenceRunIfActive(
    workflowRunId: string,
    outcome: 'completed' | 'failed'
  ): Promise<void> {
    try {
      const sequenceRun = await this.db.query.SequenceRun.findFirst({
        where: eq(schema.SequenceRun.workflowRunId, workflowRunId),
        columns: { id: true, status: true },
      })
      if (!sequenceRun || sequenceRun.status !== 'active') return

      await this.db
        .update(schema.SequenceRun)
        .set({ status: outcome })
        .where(eq(schema.SequenceRun.id, sequenceRun.id))
    } catch (error) {
      logger.error('Failed to transition SequenceRun on workflow completion', {
        workflowRunId,
        outcome,
        error: error instanceof Error ? error.message : String(error),
      })
    }
  }

  /**
   * List workflow runs with pagination
   */
  async listWorkflowRuns(
    workflowAppId: string,
    organizationId: string,
    options: ListRunOptions = {}
  ): Promise<PaginatedResult<WorkflowRun>> {
    const { limit = 20, cursor, status, startDate, endDate } = options

    // Build where conditions
    const whereConditions = [
      eq(schema.WorkflowRun.workflowAppId, workflowAppId),
      eq(schema.WorkflowRun.organizationId, organizationId),
    ]

    if (status) {
      whereConditions.push(eq(schema.WorkflowRun.status, status))
    }

    // Resolve cursor bounds for deterministic keyset pagination
    if (cursor) {
      // Fetch cursor run to derive stable keyset pagination bounds
      const cursorRun = await this.db.query.WorkflowRun.findFirst({
        where: and(
          eq(schema.WorkflowRun.id, cursor),
          eq(schema.WorkflowRun.organizationId, organizationId)
        ),
        columns: { createdAt: true, id: true },
      })

      if (cursorRun) {
        const cursorBound = or(
          lt(schema.WorkflowRun.createdAt, cursorRun.createdAt),
          and(
            eq(schema.WorkflowRun.createdAt, cursorRun.createdAt),
            lt(schema.WorkflowRun.id, cursorRun.id)
          )
        )
        if (cursorBound) whereConditions.push(cursorBound)
      }
    }

    if (startDate) {
      whereConditions.push(gte(schema.WorkflowRun.createdAt, startDate))
    }

    if (endDate) {
      whereConditions.push(lte(schema.WorkflowRun.createdAt, endDate))
    }

    const runs = await this.db.query.WorkflowRun.findMany({
      where: and(...whereConditions),
      orderBy: [desc(schema.WorkflowRun.createdAt), desc(schema.WorkflowRun.id)],
      limit: limit + 1,
      with: {
        workflow: {
          columns: { name: true, version: true },
        },
        createdBy: {
          columns: { id: true, name: true, email: true },
        },
      },
    })

    const hasNextPage = runs.length > limit
    const items = hasNextPage ? runs.slice(0, limit) : runs
    const nextCursor = hasNextPage ? (items[items.length - 1]?.id ?? null) : null

    return { items, nextCursor, hasNextPage }
  }

  /**
   * Subscribe to workflow run events
   * @deprecated SSE connections now handled directly via Redis in the API route
   */
  subscribeToRun(runId: string, response: Response): void {
    // No-op: Redis-based SSE handles this in the API route
    logger.warn('subscribeToRun is deprecated - SSE handled via Redis in API route', { runId })
  }

  /**
   * Unsubscribe from workflow run events
   * @deprecated SSE connections now handled directly via Redis in the API route
   */
  unsubscribeFromRun(runId: string): void {
    // No-op: Redis-based SSE handles this in the API route
    logger.warn('unsubscribeFromRun is deprecated - SSE handled via Redis in API route', { runId })
  }

  /**
   * Stop a workflow run
   */
  async stopWorkflowRun(params: {
    runId: string
    userId: string
    organizationId: string
    reporter?: RedisWorkflowExecutionReporter
  }): Promise<any> {
    const { runId, userId, organizationId, reporter } = params

    logger.info('Stopping workflow run (enhanced)', { runId, userId })

    try {
      // 1. Get the workflow run with validation
      await this.getWorkflowRunWithValidation(runId, organizationId)

      // 2. Cancel scheduled workers FIRST (before status change)
      await this.cancelScheduledWorkers(runId)

      // 3. Signal running workflow engine
      await this.signalWorkflowEngineStop(runId)

      // 4. Update database status
      const updatedRun = await this.updateRunStatusToStopped(runId, userId)

      // 5. Emit stopped events using provided reporter
      await this.emitWorkflowStoppedEvents(runId, userId, reporter)

      // 6. Cleanup execution resources
      await this.cleanupExecutionResources(runId)

      logger.info('Workflow run stopped successfully (enhanced)', { runId })
      return updatedRun
    } catch (error) {
      logger.error('Failed to stop workflow run (enhanced)', { runId, error })
      throw error
    }
  }

  /**
   * Get workflow run with validation for stopping
   */
  private async getWorkflowRunWithValidation(runId: string, organizationId: string) {
    const run = await this.db.query.WorkflowRun.findFirst({
      where: eq(schema.WorkflowRun.id, runId),
      with: { workflow: true },
    })

    if (!run) {
      this.throwError({
        code: 'NOT_FOUND',
        message: 'Workflow run not found',
        statusCode: 404,
      })
    }

    // Check permissions
    if (run?.workflow?.organizationId !== organizationId) {
      this.throwError({
        code: 'FORBIDDEN',
        message: 'You do not have permission to stop this workflow run',
        statusCode: 403,
      })
    }

    // Enhanced status checking - allow stopping more states
    const stoppableStates: string[] = [
      WorkflowRunStatus.RUNNING,
      WorkflowRunStatus.WAITING,
      // Allow stopping paused workflows
    ]

    if (!stoppableStates.includes(run.status)) {
      logger.warn('Attempted to stop workflow with invalid status', {
        runId,
        status: run.status,
      })
      this.throwError({
        code: 'BAD_REQUEST',
        message: `Cannot stop workflow run with status: ${run.status}`,
        statusCode: 400,
      })
    }

    return run
  }

  /**
   * Cancel scheduled workers using database-first approach
   */
  private async cancelScheduledWorkers(runId: string): Promise<void> {
    try {
      // 1. First check database for any scheduled items related to this workflow run
      const [workflowRun, approvalRequests] = await Promise.all([
        // Check if there's a resumeAt scheduled for this workflow run
        this.db.query.WorkflowRun.findFirst({
          where: eq(schema.WorkflowRun.id, runId),
          columns: { resumeAt: true, pausedNodeId: true },
        }),

        // Check for any pending approval requests that may have scheduled jobs
        this.db.query.ApprovalRequest.findMany({
          where: and(
            eq(schema.ApprovalRequest.workflowRunId, runId),
            eq(schema.ApprovalRequest.status, 'pending'),
            gt(schema.ApprovalRequest.expiresAt, new Date())
          ),
          columns: { id: true, expiresAt: true },
        }),
      ])

      logger.info('Found scheduled items in database', {
        runId,
        hasResumeAt: !!workflowRun?.resumeAt,
        pausedNodeId: workflowRun?.pausedNodeId,
        pendingApprovals: approvalRequests.length,
      })

      // 2. Cancel BullMQ jobs based on database findings
      const workflowDelayQueue = getQueue(Queues.workflowDelayQueue)
      const cancelledJobs: string[] = []

      // Cancel resume job if workflow is scheduled to resume. Deterministic jobId
      // (client-notifications plan §3/§7 — verified gap: `scheduleResume` set no jobId and
      // nothing persisted one, so this used to scan the first 50 delayed jobs every time)
      // gives O(1) removal; the scan survives only as a fallback for a legacy run paused
      // before this jobId scheme existed (no persisted `pausedNodeId`+jobId match).
      if (workflowRun?.pausedNodeId) {
        const jobId = buildWorkflowResumeJobId(runId, workflowRun.pausedNodeId)
        const job = await workflowDelayQueue.getJob(jobId)
        if (job) {
          await job.remove()
          cancelledJobs.push(`resumeWorkflowJob:${jobId}`)
        } else if (workflowRun.resumeAt) {
          const resumeJobs = await workflowDelayQueue.getJobs(['delayed', 'waiting'], 0, 50)
          const targetResumeJobs = resumeJobs.filter(
            (legacyJob) =>
              legacyJob.name === 'resumeWorkflowJob' &&
              legacyJob.data.workflowRunId === runId &&
              legacyJob.data.resumeFromNodeId === workflowRun.pausedNodeId
          )

          for (const legacyJob of targetResumeJobs) {
            await legacyJob.remove()
            cancelledJobs.push(`resumeWorkflowJob:${legacyJob.id}`)
          }
        }
      }

      // Cancel approval-related jobs for each pending approval
      if (approvalRequests.length > 0) {
        const allDelayedJobs = await workflowDelayQueue.getJobs(['delayed', 'waiting'], 0, 100)

        for (const approval of approvalRequests) {
          // Cancel timeout jobs
          const timeoutJobs = allDelayedJobs.filter(
            (job) => job.name === 'approvalTimeoutJob' && job.data.approvalRequestId === approval.id
          )

          // Cancel reminder jobs
          const reminderJobs = allDelayedJobs.filter(
            (job) =>
              job.name === 'approvalReminderJob' && job.data.approvalRequestId === approval.id
          )

          for (const job of [...timeoutJobs, ...reminderJobs]) {
            await job.remove()
            cancelledJobs.push(`${job.name}:${job.id}`)
          }
        }
      }

      logger.info('Cancelled scheduled jobs', {
        runId,
        cancelledCount: cancelledJobs.length,
        cancelledJobs,
      })
    } catch (error) {
      logger.error('Failed to cancel scheduled workers', { runId, error })
      // Don't throw - continue with other stopping mechanisms
    }
  }

  /**
   * Signal the workflow engine to stop
   */
  private async signalWorkflowEngineStop(runId: string): Promise<void> {
    try {
      // Cancel the execution in the workflow engine
      logger.info('Cancelling workflow execution in engine', { runId })
      ;(await this.engine()).cancelWorkflowRun(runId)
    } catch (error) {
      logger.error('Failed to signal workflow engine stop', { runId, error })
      // Don't throw - continue with other stopping mechanisms
    }
  }

  /**
   * Update run status to stopped
   */
  private async updateRunStatusToStopped(runId: string, _userId: string) {
    const [updatedRun] = await this.db
      .update(schema.WorkflowRun)
      .set({
        status: WorkflowRunStatus.STOPPED,
        finishedAt: new Date(),
        error: 'Workflow was manually stopped by user',
      })
      .where(eq(schema.WorkflowRun.id, runId))
      .returning()

    return updatedRun
  }

  /**
   * Emit workflow stopped events
   */
  private async emitWorkflowStoppedEvents(
    runId: string,
    userId: string,
    reporter?: RedisWorkflowExecutionReporter
  ): Promise<void> {
    try {
      // Use the provided reporter (modern approach)
      if (reporter) {
        await reporter.emit(WorkflowEventType.WORKFLOW_CANCELLED, {
          workflowRunId: runId,
          cancelledBy: userId,
          cancelledAt: new Date(),
          reason: 'manual_stop',
          message: 'Workflow was manually stopped by user',
        })

        logger.info('Workflow stopped event emitted via reporter', { runId, userId })
      } else {
        // Fallback: create a temporary reporter for the event
        const tempReporter = new RedisWorkflowExecutionReporter(runId)
        await tempReporter.emit(WorkflowEventType.WORKFLOW_CANCELLED, {
          workflowRunId: runId,
          cancelledBy: userId,
          cancelledAt: new Date(),
          reason: 'manual_stop',
          message: 'Workflow was manually stopped by user',
        })

        logger.info('Workflow stopped event emitted via temporary reporter', { runId, userId })
      }
    } catch (error) {
      logger.error('Failed to emit workflow stopped events', { runId, error })
      // Don't throw - the workflow is already stopped
    }
  }

  /**
   * Cleanup execution resources
   */
  private async cleanupExecutionResources(runId: string): Promise<void> {
    try {
      // Clean up any resources
      if (this.executingWorkflows.has(runId)) {
        const execution = this.executingWorkflows.get(runId)
        if (execution?.timeout) {
          clearTimeout(execution.timeout)
        }
        this.executingWorkflows.delete(runId)
      }

      // Clean up pending approval requests for this workflow run
      try {
        // Lazy import — `approval-requests`' workflow kind handler imports THIS
        // module, so a static import here would close the very cycle the old
        // `// Removed ApprovalResponseService export` comment was papering over.
        const { cleanupApprovalsForWorkflowRun } = await import('../approval-requests')
        const cleanedCount = await cleanupApprovalsForWorkflowRun(this.db as never, runId)
        if (cleanedCount > 0) {
          logger.info('Cleaned up approval requests during workflow stop', {
            runId,
            cleanedCount,
          })
        }
      } catch (approvalError) {
        logger.error('Failed to cleanup approval requests during workflow stop', {
          runId,
          error: approvalError instanceof Error ? approvalError.message : String(approvalError),
        })
        // Don't throw - this is cleanup, main workflow stop should still succeed
      }

      logger.info('Cleaned up execution resources', { runId })
    } catch (error) {
      logger.error('Failed to cleanup execution resources', { runId, error })
      // Don't throw - this is cleanup
    }
  }
}
