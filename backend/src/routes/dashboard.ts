import type { FastifyInstance } from 'fastify';
import { getDashboardStats } from '../services/dashboardService.js';

export async function dashboardRoutes(app: FastifyInstance) {
  app.get('/api/dashboard/stats', async (_request, reply) => {
    const stats = await getDashboardStats();
    return reply.send(stats);
  });
}
