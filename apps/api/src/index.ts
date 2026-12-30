// apps/api/src/index.ts

// Side-effect import: registers the OpenObserve log sink when OPENOBSERVE_URL is set.
import '@auxx/logger/openobserve'
import { configService } from '@auxx/credentials'
import { initGeo } from '@auxx/lib/geo'
import { createScopedLogger } from '@auxx/logger'
import { serve } from '@hono/node-server'
import { Hono } from 'hono'
import { logger } from 'hono/logger'
import { prettyJSON } from 'hono/pretty-json'
import { NODE_ENV, PORT } from './config'

// Middleware
import { allowedOrigins, corsMiddleware } from './middleware/cors'
import { errorMiddleware } from './middleware/error'
import appRuntime from './routes/app-runtime'
import apps from './routes/apps'
import bundleAssets from './routes/bundle-assets'
import sdkBundles from './routes/bundles'
import chat from './routes/chat'
import deployments from './routes/deployments'
import developers from './routes/developers'
import emailEvents from './routes/email-events'
import entitiesFindByIntegrationId from './routes/entities/find-by-integration-id'
import entitiesFindByValue from './routes/entities/find-by-value'
import entitiesFindContactByEmail from './routes/entities/find-contact-by-email'
import entitiesFindContactByPhone from './routes/entities/find-contact-by-phone'
import entitiesGetValues from './routes/entities/get-values'
import entitiesSetValues from './routes/entities/set-values'
import forms from './routes/forms'
import freeToolLeads from './routes/free-tool-leads'
// Routes
import health from './routes/health'
import installations from './routes/installations'
import kb from './routes/kb'
import me from './routes/me'
import organizations from './routes/organizations'
import recordingWebhooks from './routes/recording-webhooks'
import settings from './routes/settings'
import storage from './routes/storage'
import tracking from './routes/tracking'
import unsubscribe from './routes/unsubscribe'
import webhookHandlers from './routes/webhook-handlers'
import webhooks from './routes/webhooks'
import workflows from './routes/workflows'

const log = createScopedLogger('api-server')

/**
 * Auxx API Server
 * Provides RESTful endpoints for SDK and external clients
 */
async function main() {
  await configService.init()
  await initGeo()

  const app = new Hono()

  // Global middleware
  app.use('*', logger())
  // Own CORS: called from customers' websites. Must stay ahead of the global middleware.
  app.route('/api/v1/forms', forms)
  app.use('*', corsMiddleware)
  app.use('*', errorMiddleware)

  // Pretty JSON in development
  if (NODE_ENV === 'development') {
    app.use('*', prettyJSON())
  }

  // Root endpoint
  app.get('/', (c) => {
    return c.json({
      name: 'Auxx API',
      version: '1.0.0',
      status: 'online',
      environment: NODE_ENV,
    })
  })

  // Mount routes
  app.route('/health', health)
  app.route('/api/v1/developers', developers)
  app.route('/api/v1/me', me)
  app.route('/api/v1/apps', apps)
  app.route('/api/v1/apps', sdkBundles) // POST /apps/:appId/bundles/check, /bundles/confirm
  app.route('/api/v1/apps', deployments) // POST/GET /apps/:appId/deployments
  app.route('/api/v1/apps', installations)
  app.route('/api/v1/bundles', bundleAssets) // GET /bundles/:appId/:type/:sha.js (stable CDN URLs)
  // Organization-scoped routes, including `/:handle/records/*`
  // (plans/apps/outbound/01-records-api.md §2) — its callback-token principal
  // is resolved by a middleware inside `routes/organizations/index.ts` itself,
  // ahead of the blanket `authMiddleware`.
  app.route('/api/v1/organizations', organizations)
  app.route('/api/v1/app-runtime', appRuntime) // Platform runtime files (shared by all extensions)
  app.route('/api/v1/sdk/webhooks', webhookHandlers) // SDK callback: Lambda → API
  app.route('/api/v1/sdk/settings', settings) // SDK callback: Lambda → API
  app.route('/api/v1/sdk/storage', storage) // SDK callback: Lambda → API (app KV)
  app.route('/api/v1/sdk/entities', entitiesFindByIntegrationId) // SDK callback: Lambda → API (AI tools)
  app.route('/api/v1/sdk/entities', entitiesFindContactByEmail) // SDK callback: Lambda → API (AI tools, slack)
  app.route('/api/v1/sdk/entities', entitiesFindContactByPhone) // SDK callback: Lambda → API (AI tools, whatsapp)
  app.route('/api/v1/sdk/entities', entitiesGetValues) // SDK callback: read app-owned field values
  app.route('/api/v1/sdk/entities', entitiesSetValues) // SDK callback: write app-owned field values
  app.route('/api/v1/sdk/entities', entitiesFindByValue) // SDK callback: reverse value lookup
  app.route('/api/v1/workflows', workflows) // Workflow execution routes
  app.route('/api/chat', chat) // Visitor-facing chat widget routes (passport-gated)
  app.route('/api/kb', kb) // Visitor-facing KB browse/read routes (passport-gated)
  app.route('/api/v1/public/free-tool-leads', freeToolLeads) // Public lead capture from /free-tools/*
  app.route('/webhooks/recording', recordingWebhooks) // Recording bot provider webhooks (before generic /webhooks to avoid param collision)
  app.route('/webhooks/email-events', emailEvents) // SES config-set → SNS delivery target (before generic /webhooks)
  app.route('/webhooks', webhooks) // Public webhook receiver (no /api/v1 prefix)
  app.route('/u', unsubscribe) // Public List-Unsubscribe landing (GET confirm / RFC 8058 one-click POST)
  app.route('/t', tracking) // Public email open-pixel / click-redirect tracking (no auth — signed token)

  // 404 handler
  app.notFound((c) => {
    return c.json(
      {
        success: false,
        error: {
          code: 'NOT_FOUND',
          message: 'Route not found',
        },
      },
      404
    )
  })

  // Start server
  log.info(`Starting Auxx API server on port ${PORT}`)
  log.info(`Environment: ${NODE_ENV}`)
  log.info(`Allowed origins: ${[...allowedOrigins].join(', ')}`)

  const server = serve(
    {
      fetch: app.fetch,
      port: PORT,
      hostname: '0.0.0.0',
    },
    (info) => {
      log.info(`✓ Auxx API server running at http://${info.address}:${info.port}`)
    }
  )

  server.on('error', (err: NodeJS.ErrnoException) => {
    if (err.code === 'EADDRINUSE') {
      log.error(
        `Port ${PORT} is already in use. Check if another service is running on this port. ` +
          `Set API_PORT in your environment to use a different port.`
      )
    } else {
      log.error('Server error:', err)
    }
    process.exit(1)
  })
}

main().catch((error) => {
  log.error('Failed to start API server:', error)
  process.exit(1)
})
