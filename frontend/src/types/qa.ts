export type TestStatus = 'PASSED' | 'FAILED' | 'BLOCKED' | 'INCONCLUSIVE';
export type TestRunStatus = 'QUEUED' | 'RUNNING' | 'COMPLETED' | 'FAILED' | 'ABORTED';
export type TestPriority = 'HIGH' | 'MEDIUM' | 'LOW';
export type BugSeverity = 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';

export type AllowedAction =
  | 'navigate'
  | 'click'
  | 'fill'
  | 'select'
  | 'scroll'
  | 'assertVisible'
  | 'assertText'
  | 'assertUrl'
  | 'waitForElement';

export interface TestStep {
  action: AllowedAction;
  target: string;
  value?: string;
  locatorHint?: 'role' | 'label' | 'text' | 'placeholder' | 'testid' | 'auto';
}

export interface Project {
  id: string;
  name: string;
  websiteUrl: string;
  description: string;
  expectedFunctionality: string;
  testingInstructions: string | null;
  ownershipConfirmed: boolean;
  createdAt: string;
  updatedAt: string;
  _count?: {
    explorations: number;
    testCases: number;
    testRuns: number;
  };
  testRuns?: TestRun[];
  explorations?: ExplorationRun[];
}

export interface DiscoveredElement {
  kind: 'button' | 'link' | 'input' | 'select' | 'textarea' | 'heading' | 'form';
  role?: string;
  name?: string;
  label?: string;
  placeholder?: string;
  inputType?: string;
  href?: string;
  text?: string;
  locatorStrategy: string;
  locatorValue: string;
}

export interface DiscoveredPage {
  url: string;
  path: string;
  title: string;
  statusCode: number | null;
  headings: string[];
  textSnippet: string;
  buttons: DiscoveredElement[];
  links: DiscoveredElement[];
  inputs: DiscoveredElement[];
  formsCount: number;
  interactiveCount: number;
}

export interface ExplorationRun {
  id: string;
  projectId: string;
  status: string;
  rootUrl: string;
  pages: DiscoveredPage[];
  summary: {
    pagesVisited: number;
    totalButtons: number;
    totalLinks: number;
    totalInputs: number;
    totalForms: number;
  };
  errorMessage: string | null;
  createdAt: string;
}

export interface TestCase {
  id: string;
  externalId: string;
  projectId: string;
  title: string;
  description: string;
  pageUrl: string;
  category: string;
  priority: TestPriority;
  steps: TestStep[];
  expectedResult: string;
  source: 'AI' | 'MANUAL';
  approved: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ExecutedStepRecord {
  index: number;
  action: AllowedAction;
  target: string;
  value?: string;
  status: 'PASSED' | 'FAILED' | 'SKIPPED';
  locatorUsed?: string;
  durationMs: number;
  detail?: string;
}

export interface NetworkErrorRecord {
  url: string;
  method: string;
  status?: number;
  failureText?: string;
}

export interface TestResult {
  id: string;
  testRunId: string;
  testCaseId: string;
  status: TestStatus;
  actualResult: string;
  failureReason: string | null;
  executionDuration: number;
  screenshotPath: string | null;
  screenshotUrl?: string | null;
  executedSteps: ExecutedStepRecord[] | null;
  consoleErrors: string[] | null;
  networkErrors: NetworkErrorRecord[] | null;
  executedAt: string;
  testCase?: TestCase;
  bugReport?: BugReport | null;
}

export interface TestRun {
  id: string;
  projectId: string;
  status: TestRunStatus;
  totalTests: number;
  passedTests: number;
  failedTests: number;
  blockedTests: number;
  inconclusiveTests: number;
  startedAt: string;
  completedAt: string | null;
  project?: {
    id: string;
    name: string;
    websiteUrl: string;
  };
  testResults?: TestResult[];
}

export interface BugReport {
  id: string;
  bugKey: string;
  testResultId: string;
  title: string;
  description: string;
  severity: BugSeverity;
  affectedPage: string;
  reproductionSteps: string[];
  expectedBehaviour: string;
  actualBehaviour: string;
  aiGenerated: boolean;
  createdAt: string;
  screenshotUrl?: string | null;
  testResult?: TestResult & {
    testRun?: {
      id: string;
      projectId: string;
      startedAt: string;
      project?: { id: string; name: string; websiteUrl: string };
    };
  };
}

export interface DashboardStatsResponse {
  summary: {
    totalProjects: number;
    totalTestRuns: number;
    totalTestCasesExecuted: number;
    passedTests: number;
    failedTests: number;
    blockedTests: number;
    inconclusiveTests: number;
  };
  recentRuns: TestRun[];
  recentBugReports: Array<
    BugReport & {
      screenshotUrl: string | null;
      testResult: {
        id: string;
        testRunId: string;
        screenshotPath: string | null;
        executedAt: string;
        testCase: {
          id: string;
          externalId: string;
          title: string;
          projectId: string;
        };
      };
    }
  >;
}

export interface SettingsResponse {
  geminiConfigured: boolean;
  geminiModel: string;
  playwrightHeadless: boolean;
  explorationMaxPages: number;
  explorationTimeoutMs: number;
  actionTimeoutMs: number;
  maxActionsPerTest: number;
  testRunTimeoutMs: number;
  allowLocalDemoTesting: boolean;
  allowedLocalOrigins: string[];
  artifactStorageMode: string;
}
