import type { FastifyInstance } from 'fastify';
import { prisma } from '../db/prisma.js';
import { executeProjectTestRun } from '../services/executionEngine.js';
import { runTestsRequestSchema } from '../services/schemas.js';
import { artifactStorage } from '../storage/artifactStorage.js';
import { UrlValidationError } from '../security/urlGuard.js';

export async function executionRoutes(app: FastifyInstance) {
  app.post<{ Params: { id: string } }>(
    '/api/projects/:id/run-tests',
    async (request, reply) => {
      const project = await prisma.project.findUnique({
        where: { id: request.params.id },
        select: { id: true },
      });
      if (!project) {
        return reply.status(404).send({ error: 'Project not found' });
      }

      const parsed = runTestsRequestSchema.safeParse(request.body ?? {});
      if (!parsed.success) {
        return reply.status(400).send({ error: 'Invalid execution options' });
      }

      try {
        const testRun = await executeProjectTestRun(project.id, parsed.data);
        return reply.status(201).send({ testRun });
      } catch (err) {
        if (err instanceof UrlValidationError) {
          return reply.status(err.statusCode).send({ error: err.message });
        }
        const message = err instanceof Error ? err.message : 'Test execution failed';
        return reply.status(400).send({ error: message });
      }
    }
  );

  app.get<{ Params: { id: string } }>('/api/test-runs/:id', async (request, reply) => {
    const testRun = await prisma.testRun.findUnique({
      where: { id: request.params.id },
      include: {
        project: { select: { id: true, name: true, websiteUrl: true } },
      },
    });
    if (!testRun) {
      return reply.status(404).send({ error: 'Test run not found' });
    }
    return reply.send({ testRun });
  });

  app.get<{ Params: { id: string } }>(
    '/api/test-runs/:id/results',
    async (request, reply) => {
      const testRun = await prisma.testRun.findUnique({
        where: { id: request.params.id },
        include: {
          project: { select: { id: true, name: true, websiteUrl: true } },
        },
      });
      if (!testRun) {
        return reply.status(404).send({ error: 'Test run not found' });
      }

      const results = await prisma.testResult.findMany({
        where: { testRunId: testRun.id },
        orderBy: { executedAt: 'asc' },
        include: {
          testCase: true,
          bugReport: true,
        },
      });

      return reply.send({
        testRun,
        results: results.map((r) => ({
          ...r,
          screenshotUrl: r.screenshotPath
            ? artifactStorage.getPublicUrl(r.screenshotPath)
            : null,
        })),
      });
    }
  );

  app.get<{ Params: { id: string } }>(
    '/api/projects/:id/history',
    async (request, reply) => {
      const project = await prisma.project.findUnique({
        where: { id: request.params.id },
      });
      if (!project) {
        return reply.status(404).send({ error: 'Project not found' });
      }

      const runs = await prisma.testRun.findMany({
        where: { projectId: project.id },
        orderBy: { startedAt: 'desc' },
        include: {
          project: { select: { id: true, name: true, websiteUrl: true } },
        },
      });

      return reply.send({ project, runs });
    }
  );
}
