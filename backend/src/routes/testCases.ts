import type { FastifyInstance } from 'fastify';
import { prisma } from '../db/prisma.js';
import {
  GeminiConfigError,
  GeminiOutputError,
  generateTestCasesWithGemini,
} from '../services/geminiService.js';
import {
  createManualTestCaseSchema,
  updateTestCaseSchema,
} from '../services/schemas.js';

export async function testCaseRoutes(app: FastifyInstance) {
  app.post<{ Params: { id: string } }>(
    '/api/projects/:id/generate-tests',
    async (request, reply) => {
      const project = await prisma.project.findUnique({
        where: { id: request.params.id },
        select: { id: true },
      });
      if (!project) {
        return reply.status(404).send({ error: 'Project not found' });
      }

      try {
        const result = await generateTestCasesWithGemini(project.id);
        return reply.status(201).send(result);
      } catch (err) {
        if (err instanceof GeminiConfigError) {
          return reply.status(err.statusCode).send({ error: err.message });
        }
        if (err instanceof GeminiOutputError) {
          return reply.status(err.statusCode).send({
            error: err.message,
            details: err.details,
          });
        }
        const message = err instanceof Error ? err.message : 'Test generation failed';
        return reply.status(502).send({ error: message });
      }
    }
  );

  app.get<{ Params: { id: string } }>(
    '/api/projects/:id/test-cases',
    async (request, reply) => {
      const project = await prisma.project.findUnique({
        where: { id: request.params.id },
        select: { id: true },
      });
      if (!project) {
        return reply.status(404).send({ error: 'Project not found' });
      }

      const testCases = await prisma.testCase.findMany({
        where: { projectId: project.id },
        orderBy: [{ externalId: 'asc' }, { createdAt: 'desc' }],
      });

      return reply.send({ testCases });
    }
  );

  app.post<{ Params: { id: string } }>(
    '/api/projects/:id/test-cases',
    async (request, reply) => {
      const project = await prisma.project.findUnique({
        where: { id: request.params.id },
        select: { id: true },
      });
      if (!project) {
        return reply.status(404).send({ error: 'Project not found' });
      }

      const parsed = createManualTestCaseSchema.safeParse(request.body);
      if (!parsed.success) {
        return reply.status(400).send({
          error: 'Invalid test case payload',
          details: parsed.error.flatten().fieldErrors,
        });
      }

      const count = await prisma.testCase.count({ where: { projectId: project.id } });
      const externalId =
        parsed.data.externalId || `TC${String(count + 1).padStart(3, '0')}`;

      const testCase = await prisma.testCase.create({
        data: {
          externalId,
          projectId: project.id,
          title: parsed.data.title,
          description: parsed.data.description,
          pageUrl: parsed.data.pageUrl,
          category: parsed.data.category,
          priority: parsed.data.priority,
          steps: parsed.data.steps as unknown as object,
          expectedResult: parsed.data.expectedResult,
          source: 'MANUAL',
          approved: parsed.data.approved,
        },
      });

      return reply.status(201).send({ testCase });
    }
  );

  app.patch<{ Params: { id: string } }>(
    '/api/test-cases/:id',
    async (request, reply) => {
      const existing = await prisma.testCase.findUnique({
        where: { id: request.params.id },
      });
      if (!existing) {
        return reply.status(404).send({ error: 'Test case not found' });
      }

      const parsed = updateTestCaseSchema.safeParse(request.body);
      if (!parsed.success) {
        return reply.status(400).send({
          error: 'Invalid update payload',
          details: parsed.error.flatten().fieldErrors,
        });
      }

      const testCase = await prisma.testCase.update({
        where: { id: existing.id },
        data: {
          ...parsed.data,
          steps: parsed.data.steps ? (parsed.data.steps as unknown as object) : undefined,
        },
      });

      return reply.send({ testCase });
    }
  );

  app.delete<{ Params: { id: string } }>(
    '/api/test-cases/:id',
    async (request, reply) => {
      const existing = await prisma.testCase.findUnique({
        where: { id: request.params.id },
        select: { id: true },
      });
      if (!existing) {
        return reply.status(404).send({ error: 'Test case not found' });
      }
      await prisma.testCase.delete({ where: { id: existing.id } });
      return reply.send({ deleted: true });
    }
  );
}
