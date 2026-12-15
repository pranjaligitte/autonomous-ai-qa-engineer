import { prisma } from '../db/prisma.js';
import { generateBugReportCopyWithGemini } from './geminiService.js';
import type { BugSeverity, TestPriority } from '@prisma/client';

interface EvidencePayload {
  testResultId: string;
  testCaseTitle: string;
  testCasePriority: TestPriority;
  affectedPage: string;
  expectedResult: string;
  actualResult: string;
  failureReason: string;
  executedSteps: Array<{
    index: number;
    action: string;
    target: string;
    value?: string;
    status: string;
    detail?: string;
  }>;
  consoleErrors: string[];
  networkErrors: Array<{
    url: string;
    method: string;
    status?: number;
    failureText?: string;
  }>;
}

function inferSeverity(
  priority: TestPriority,
  consoleErrors: string[],
  networkErrors: Array<{ status?: number }>
): BugSeverity {
  const hasServerError = networkErrors.some((n) => (n.status ?? 0) >= 500);
  if (hasServerError || (priority === 'HIGH' && consoleErrors.length > 0)) {
    return 'CRITICAL';
  }
  if (priority === 'HIGH') return 'HIGH';
  if (priority === 'LOW') return 'LOW';
  return 'MEDIUM';
}

export async function createEvidenceBackedBugReport(evidence: EvidencePayload) {
  const totalExisting = await prisma.bugReport.count();
  const bugKey = `BUG-${String(totalExisting + 1).padStart(3, '0')}`;

  const reproSteps = evidence.executedSteps.map((s) => {
    const valPart = s.value ? ` with "${s.value}"` : '';
    return `${s.index + 1}. [${s.status}] ${s.action} "${s.target}"${valPart}${s.detail ? ` — ${s.detail}` : ''}`;
  });

  const defaultSeverity = inferSeverity(
    evidence.testCasePriority,
    evidence.consoleErrors,
    evidence.networkErrors
  );

  const errorParts: string[] = [evidence.failureReason];
  if (evidence.consoleErrors.length > 0) {
    errorParts.push(`Console errors (${evidence.consoleErrors.length}): ${evidence.consoleErrors[0]}`);
  }
  if (evidence.networkErrors.length > 0) {
    const firstNet = evidence.networkErrors[0];
    errorParts.push(
      `Network failure: ${firstNet.method} ${firstNet.url} (${firstNet.status ?? firstNet.failureText ?? 'failed'})`
    );
  }

  const aiReport = await generateBugReportCopyWithGemini({
    testCaseTitle: evidence.testCaseTitle,
    affectedPage: evidence.affectedPage,
    expectedResult: evidence.expectedResult,
    actualResult: evidence.actualResult,
    failureReason: evidence.failureReason,
    executedSteps: evidence.executedSteps,
    consoleErrors: evidence.consoleErrors,
    networkErrors: evidence.networkErrors,
  });

  return prisma.bugReport.create({
    data: {
      bugKey,
      testResultId: evidence.testResultId,
      title: aiReport?.title ?? `${evidence.testCaseTitle} — Verification Failure`,
      description:
        aiReport?.description ??
        `Automated Playwright test "${evidence.testCaseTitle}" failed on ${evidence.affectedPage}. ${errorParts.join(' | ')}`,
      severity: aiReport?.severity ?? defaultSeverity,
      affectedPage: evidence.affectedPage,
      reproductionSteps: (aiReport?.reproductionSteps ?? reproSteps) as unknown as object,
      expectedBehaviour: aiReport?.expectedBehaviour ?? evidence.expectedResult,
      actualBehaviour: aiReport?.actualBehaviour ?? errorParts.join(' | '),
      aiGenerated: Boolean(aiReport),
    },
  });
}
