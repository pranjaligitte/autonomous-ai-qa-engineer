import type { FastifyInstance } from 'fastify';
import { prisma } from '../db/prisma.js';
import { artifactStorage } from '../storage/artifactStorage.js';

export async function bugReportRoutes(app: FastifyInstance) {
  app.get('/api/bug-reports', async (_request, reply) => {
    const bugReports = await prisma.bugReport.findMany({
      orderBy: { createdAt: 'desc' },
      include: {
        testResult: {
          include: {
            testCase: true,
            testRun: {
              select: {
                id: true,
                projectId: true,
                startedAt: true,
                project: { select: { id: true, name: true, websiteUrl: true } },
              },
            },
          },
        },
      },
    });

    return reply.send({
      bugReports: bugReports.map((bug) => ({
        ...bug,
        screenshotUrl: bug.testResult.screenshotPath
          ? artifactStorage.getPublicUrl(bug.testResult.screenshotPath)
          : null,
      })),
    });
  });

  app.get<{ Params: { id: string } }>('/api/bug-reports/:id', async (request, reply) => {
    const bugReport = await prisma.bugReport.findUnique({
      where: { id: request.params.id },
      include: {
        testResult: {
          include: {
            testCase: true,
            testRun: {
              select: {
                id: true,
                projectId: true,
                startedAt: true,
                project: { select: { id: true, name: true, websiteUrl: true } },
              },
            },
          },
        },
      },
    });

    if (!bugReport) {
      return reply.status(404).send({ error: 'Bug report not found' });
    }

    return reply.send({
      bugReport: {
        ...bugReport,
        screenshotUrl: bugReport.testResult.screenshotPath
          ? artifactStorage.getPublicUrl(bugReport.testResult.screenshotPath)
          : null,
      },
    });
  });
}
