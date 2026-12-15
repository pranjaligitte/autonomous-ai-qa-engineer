import type { FastifyInstance } from 'fastify';
import { env, isGeminiConfigured } from '../config/env.js';

export async function settingsRoutes(app: FastifyInstance) {
  app.get('/api/settings', async (_request, reply) => {
    return reply.send({
      geminiConfigured: isGeminiConfigured(),
      geminiModel: env.GEMINI_MODEL,
      playwrightHeadless: env.PLAYWRIGHT_HEADLESS,
      explorationMaxPages: env.EXPLORATION_MAX_PAGES,
      explorationTimeoutMs: env.EXPLORATION_TIMEOUT_MS,
      actionTimeoutMs: env.ACTION_TIMEOUT_MS,
      maxActionsPerTest: env.MAX_ACTIONS_PER_TEST,
      testRunTimeoutMs: env.TEST_RUN_TIMEOUT_MS,
      allowLocalDemoTesting: env.ALLOW_LOCAL_DEMO_TESTING,
      allowedLocalOrigins: env.ALLOWED_LOCAL_ORIGINS_LIST,
      artifactStorageMode: 'local',
    });
  });
}
