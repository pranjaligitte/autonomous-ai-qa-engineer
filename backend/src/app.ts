import fs from 'node:fs';
import path from 'node:path';
import Fastify from 'fastify';
import cors from '@fastify/cors';
import fastifyStatic from '@fastify/static';
import { env } from './config/env.js';
import { artifactStorage } from './storage/artifactStorage.js';
import { healthRoutes } from './routes/health.js';
import { dashboardRoutes } from './routes/dashboard.js';
import { projectRoutes } from './routes/projects.js';
import { settingsRoutes } from './routes/settings.js';
import { explorationRoutes } from './routes/exploration.js';
import { testCaseRoutes } from './routes/testCases.js';
import { executionRoutes } from './routes/execution.js';
import { bugReportRoutes } from './routes/bugReports.js';

export async function buildApp() {
  await artifactStorage.ensureBaseDir();

  const app = Fastify({
    logger: {
      level: env.NODE_ENV === 'test' ? 'silent' : 'info',
    },
  });

  const corsOrigin =
    env.CORS_ORIGIN.trim() === '*'
      ? true
      : env.CORS_ORIGIN.split(',').map((o) => o.trim());

  await app.register(cors, {
    origin: corsOrigin,
    methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS'],
  });

  await app.register(fastifyStatic, {
    root: env.ARTIFACT_STORAGE_ABS_DIR,
    prefix: '/artifacts/',
    decorateReply: false,
  });

  app.setErrorHandler((error, _request, reply) => {
    app.log.error(error);
    const errObj = error as { statusCode?: number; message?: string };
    const statusCode = errObj.statusCode ?? 500;
    reply.status(statusCode).send({
      error: statusCode >= 500 ? 'Internal server error' : errObj.message ?? 'Request error',
    });
  });

  await app.register(healthRoutes);
  await app.register(dashboardRoutes);
  await app.register(projectRoutes);
  await app.register(settingsRoutes);
  await app.register(explorationRoutes);
  await app.register(testCaseRoutes);
  await app.register(executionRoutes);
  await app.register(bugReportRoutes);

  // Serve built React SPA in production single-container deployments
  const frontendIndex = path.join(env.FRONTEND_DIST_DIR, 'index.html');
  if (env.SERVE_FRONTEND_ENABLED && fs.existsSync(frontendIndex)) {
    await app.register(fastifyStatic, {
      root: env.FRONTEND_DIST_DIR,
      prefix: '/',
      decorateReply: true,
      wildcard: false,
    });

    app.setNotFoundHandler((request, reply) => {
      if (
        request.method === 'GET' &&
        !request.url.startsWith('/api/') &&
        !request.url.startsWith('/artifacts/')
      ) {
        return reply.sendFile('index.html');
      }
      return reply.status(404).send({ error: 'Not found' });
    });
  }

  return app;
}
