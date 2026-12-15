import { prisma } from '../db/prisma.js';
import { artifactStorage } from '../storage/artifactStorage.js';

export async function getDashboardStats() {
  const [
    totalProjects,
    totalTestRuns,
    totalTestCasesExecuted,
    statusGroups,
    recentRuns,
    recentBugReports,
  ] = await Promise.all([
    prisma.project.count(),
    prisma.testRun.count(),
    prisma.testResult.count(),
    prisma.testResult.groupBy({
      by: ['status'],
      _count: { _all: true },
    }),
    prisma.testRun.findMany({
      orderBy: { startedAt: 'desc' },
      take: 8,
      include: {
        project: {
          select: { id: true, name: true, websiteUrl: true },
        },
      },
    }),
    prisma.bugReport.findMany({
      orderBy: { createdAt: 'desc' },
      take: 6,
      include: {
        testResult: {
          select: {
            id: true,
            testRunId: true,
            screenshotPath: true,
            executedAt: true,
            testCase: {
              select: {
                id: true,
                externalId: true,
                title: true,
                projectId: true,
              },
            },
          },
        },
      },
    }),
  ]);

  const counts = {
    PASSED: 0,
    FAILED: 0,
    BLOCKED: 0,
    INCONCLUSIVE: 0,
  };

  for (const group of statusGroups) {
    counts[group.status] = group._count._all;
  }

  return {
    summary: {
      totalProjects,
      totalTestRuns,
      totalTestCasesExecuted,
      passedTests: counts.PASSED,
      failedTests: counts.FAILED,
      blockedTests: counts.BLOCKED,
      inconclusiveTests: counts.INCONCLUSIVE,
    },
    recentRuns,
    recentBugReports: recentBugReports.map((bug) => ({
      ...bug,
      screenshotUrl: bug.testResult.screenshotPath
        ? artifactStorage.getPublicUrl(bug.testResult.screenshotPath)
        : null,
    })),
  };
}
