import { prisma } from '../db/prisma.js';
import { validateTargetUrl } from '../security/urlGuard.js';
import type { CreateProjectInput } from './schemas.js';

export async function createProject(input: CreateProjectInput) {
  const validatedUrl = await validateTargetUrl(input.websiteUrl);

  return prisma.project.create({
    data: {
      name: input.name,
      websiteUrl: validatedUrl.toString(),
      description: input.description,
      expectedFunctionality: input.expectedFunctionality,
      testingInstructions: input.testingInstructions || null,
      ownershipConfirmed: input.ownershipConfirmed,
    },
  });
}

export async function listProjects() {
  return prisma.project.findMany({
    orderBy: { createdAt: 'desc' },
    include: {
      _count: {
        select: {
          explorations: true,
          testCases: true,
          testRuns: true,
        },
      },
      testRuns: {
        orderBy: { startedAt: 'desc' },
        take: 1,
        select: {
          id: true,
          status: true,
          totalTests: true,
          passedTests: true,
          failedTests: true,
          blockedTests: true,
          inconclusiveTests: true,
          startedAt: true,
          completedAt: true,
        },
      },
    },
  });
}

export async function getProjectById(id: string) {
  return prisma.project.findUnique({
    where: { id },
    include: {
      _count: {
        select: {
          explorations: true,
          testCases: true,
          testRuns: true,
        },
      },
      explorations: {
        orderBy: { createdAt: 'desc' },
        take: 1,
      },
      testRuns: {
        orderBy: { startedAt: 'desc' },
        take: 5,
      },
    },
  });
}

export async function deleteProject(id: string) {
  const existing = await prisma.project.findUnique({ where: { id }, select: { id: true } });
  if (!existing) return null;
  await prisma.project.delete({ where: { id } });
  return existing;
}
