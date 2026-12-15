import type { FastifyInstance } from 'fastify';
import { prisma } from '../db/prisma.js';
import {
  exploreProjectWebsite,
  getLatestExploration,
} from '../services/explorationService.js';
import { UrlValidationError } from '../security/urlGuard.js';

export async function explorationRoutes(app: FastifyInstance) {
  app.post<{ Params: { id: string } }>(
    '/api/projects/:id/explore',
    async (request, reply) => {
      const project = await prisma.project.findUnique({
        where: { id: request.params.id },
        select: { id: true },
      });
      if (!project) {
        return reply.status(404).send({ error: 'Project not found' });
      }

      try {
        const exploration = await exploreProjectWebsite(project.id);
        return reply.status(201).send({ exploration });
      } catch (err) {
        if (err instanceof UrlValidationError) {
          return reply.status(err.statusCode).send({ error: err.message });
        }
        const message = err instanceof Error ? err.message : 'Exploration failed';
        return reply.status(502).send({ error: message });
      }
    }
  );

  app.get<{ Params: { id: string } }>(
    '/api/projects/:id/exploration',
    async (request, reply) => {
      const project = await prisma.project.findUnique({
        where: { id: request.params.id },
        select: { id: true },
      });
      if (!project) {
        return reply.status(404).send({ error: 'Project not found' });
      }

      const exploration = await getLatestExploration(project.id);
      return reply.send({ exploration });
    }
  );
}
