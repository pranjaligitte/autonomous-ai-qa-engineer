import type { FastifyInstance } from 'fastify';
import { prisma } from '../db/prisma.js';
import { isGeminiConfigured } from '../config/env.js';

export async function healthRoutes(app: FastifyInstance) {
  app.get('/api/health', async (_request, reply) => {
    try {
      await prisma.$queryRaw`SELECT 1`;
      return reply.send({
        status: 'ok',
        database: 'connected',
        geminiConfigured: isGeminiConfigured(),
        timestamp: new Date().toISOString(),
      });
    } catch (err) {
      app.log.error(err, 'Health check failed');
      return reply.status(503).send({
        status: 'error',
        database: 'disconnected',
        geminiConfigured: isGeminiConfigured(),
        timestamp: new Date().toISOString(),
      });
    }
  });
}
