import type {
  BugReport,
  DashboardStatsResponse,
  ExplorationRun,
  Project,
  SettingsResponse,
  TestCase,
  TestResult,
  TestRun,
  TestStep,
} from '../types/qa';

export class ApiError extends Error {
  public readonly status: number;
  public readonly details?: unknown;

  constructor(message: string, status: number, details?: unknown) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.details = details;
  }
}

const API_BASE = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.replace(/\/+$/, '') ?? '';

export function resolveArtifactUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  if (/^https?:\/\//i.test(url)) return url;
  return `${API_BASE}${url}`;
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE}${path}`, {
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
    ...init,
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new ApiError(
      data?.error || `Request failed with status ${response.status}`,
      response.status,
      data?.details
    );
  }
  return data as T;
}

export const api = {
  getHealth: () =>
    request<{ status: string; database: string; geminiConfigured: boolean; timestamp: string }>(
      '/api/health'
    ),

  getDashboardStats: () => request<DashboardStatsResponse>('/api/dashboard/stats'),

  getSettings: () => request<SettingsResponse>('/api/settings'),

  listProjects: () => request<{ projects: Project[] }>('/api/projects'),

  getProject: (id: string) => request<Project>(`/api/projects/${id}`),

  createProject: (payload: {
    name: string;
    websiteUrl: string;
    description: string;
    expectedFunctionality: string;
    testingInstructions?: string;
    ownershipConfirmed: boolean;
  }) =>
    request<Project>('/api/projects', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  deleteProject: (id: string) =>
    request<{ deleted: boolean; id: string }>(`/api/projects/${id}`, {
      method: 'DELETE',
    }),

  exploreProject: (id: string) =>
    request<{ exploration: ExplorationRun }>(`/api/projects/${id}/explore`, {
      method: 'POST',
      body: JSON.stringify({}),
    }),

  getExploration: (id: string) =>
    request<{ exploration: ExplorationRun | null }>(`/api/projects/${id}/exploration`),

  generateTests: (id: string) =>
    request<{ testCases: TestCase[]; modelUsed: string }>(
      `/api/projects/${id}/generate-tests`,
      {
        method: 'POST',
        body: JSON.stringify({}),
      }
    ),

  listTestCases: (id: string) =>
    request<{ testCases: TestCase[] }>(`/api/projects/${id}/test-cases`),

  createManualTestCase: (
    projectId: string,
    payload: {
      externalId?: string;
      title: string;
      description: string;
      pageUrl: string;
      category: string;
      priority: 'HIGH' | 'MEDIUM' | 'LOW';
      steps: TestStep[];
      expectedResult: string;
    }
  ) =>
    request<{ testCase: TestCase }>(`/api/projects/${projectId}/test-cases`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateTestCase: (
    testCaseId: string,
    payload: Partial<{
      title: string;
      description: string;
      pageUrl: string;
      category: string;
      priority: 'HIGH' | 'MEDIUM' | 'LOW';
      steps: TestStep[];
      expectedResult: string;
      approved: boolean;
    }>
  ) =>
    request<{ testCase: TestCase }>(`/api/test-cases/${testCaseId}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  deleteTestCase: (testCaseId: string) =>
    request<{ deleted: boolean }>(`/api/test-cases/${testCaseId}`, {
      method: 'DELETE',
    }),

  runTests: (
    projectId: string,
    payload?: { testCaseIds?: string[]; onlyApproved?: boolean }
  ) =>
    request<{ testRun: TestRun }>(`/api/projects/${projectId}/run-tests`, {
      method: 'POST',
      body: JSON.stringify(payload ?? { onlyApproved: true }),
    }),

  getTestRun: (runId: string) => request<{ testRun: TestRun }>(`/api/test-runs/${runId}`),

  getTestRunResults: (runId: string) =>
    request<{ testRun: TestRun; results: TestResult[] }>(`/api/test-runs/${runId}/results`),

  getProjectHistory: (projectId: string) =>
    request<{ project: Project; runs: TestRun[] }>(`/api/projects/${projectId}/history`),

  listBugReports: () => request<{ bugReports: BugReport[] }>('/api/bug-reports'),

  getBugReport: (id: string) => request<{ bugReport: BugReport }>(`/api/bug-reports/${id}`),
};
