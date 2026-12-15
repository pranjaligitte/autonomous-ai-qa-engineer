import type { FastifyInstance } from 'fastify';
import { createProjectSchema } from '../services/schemas.js';
import {
  createProject,
  deleteProject,
  getProjectById,
  listProjects,
} from '../services/projectService.js';
import { UrlValidationError } from '../security/urlGuard.js';

export async function projectRoutes(app: FastifyInstance) {
  app.post('/api/projects', async (request, reply) => {
    const parsed = createProjectSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(400).send({
        error: 'Validation failed',
        details: parsed.error.flatten().fieldErrors,
      });
    }

    try {
      const project = await createProject(parsed.data);
      return reply.status(201).send(project);
    } catch (err) {
      if (err instanceof UrlValidationError) {
        return reply.status(err.statusCode).send({ error: err.message });
      }
      throw err;
    }
  });

  app.get('/api/projects', async (_request, reply) => {
    const projects = await listProjects();
    return reply.send({ projects });
  });

  app.get<{ Params: { id: string } }>('/api/projects/:id', async (request, reply) => {
    const project = await getProjectById(request.params.id);
    if (!project) {
      return reply.status(404).send({ error: 'Project not found' });
    }
    return reply.send(project);
  });

  app.delete<{ Params: { id: string } }>('/api/projects/:id', async (request, reply) => {
    const deleted = await deleteProject(request.params.id);
    if (!deleted) {
      return reply.status(404).send({ error: 'Project not found' });
    }
    return reply.send({ deleted: true, id: deleted.id });
  });
}
