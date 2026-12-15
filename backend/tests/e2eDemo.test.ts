import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { spawn, type ChildProcess } from 'node:child_process';
import path from 'node:path';
import { buildApp } from '../src/app.js';
import { prisma } from '../src/db/prisma.js';

async function waitForDemoReady(url: string, timeoutMs = 8000): Promise<void> {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 150));
  }
  throw new Error(`Demo app did not become ready at ${url}`);
}

describe('Phase 6 End-to-End Verification Against Local Demo Website', () => {
  let demoProc: ChildProcess | undefined;
  let app: Awaited<ReturnType<typeof buildApp>> | undefined;
  let projectId: string | undefined;

  before(async () => {
    const demoEntry = path.resolve(process.cwd(), '../demo-app/dist/server.js');
    demoProc = spawn('node', [demoEntry], {
      env: { ...process.env, PORT: '4100', DEMO_PORT: '4100' },
      stdio: 'ignore',
    });
    try {
      await waitForDemoReady('http://127.0.0.1:4100/health');
      app = await buildApp();
    } catch (err) {
      if (demoProc.exitCode === null && !demoProc.killed) {
        demoProc.kill('SIGTERM');
      }
      throw err;
    }
  });

  after(async () => {
    try {
      if (projectId) {
        await prisma.project.deleteMany({ where: { id: projectId } });
      }
    } finally {
      try {
        if (app) {
          await app.close();
        }
      } finally {
        try {
          if (demoProc && demoProc.exitCode === null && !demoProc.killed) {
            demoProc.kill('SIGTERM');
          }
        } finally {
          await prisma.$disconnect();
        }
      }
    }
  });

  it('explores demo-app, runs workflows, catches intentionally broken export, captures screenshot, and updates dashboard', async () => {
    // 1. Create project pointing to demo-app
    const projRes = await app.inject({
      method: 'POST',
      url: '/api/projects',
      payload: {
        name: 'Student Attendance Portal (E2E Demo)',
        websiteUrl: 'http://localhost:4100',
        description: 'Demo student attendance portal',
        expectedFunctionality: 'Login, register, profile validation, and export attendance report',
        ownershipConfirmed: true,
      },
    });
    assert.equal(projRes.statusCode, 201);
    projectId = projRes.json().id;

    // 2. Explore demo-app (EXPLORATION_MAX_PAGES=5 covers /, /login, /register, /dashboard, /profile)
    const expRes = await app.inject({
      method: 'POST',
      url: `/api/projects/${projectId}/explore`,
    });
    assert.equal(expRes.statusCode, 201);
    const { exploration } = expRes.json();
    assert.equal(exploration.status, 'COMPLETED');
    assert.equal(exploration.summary.pagesVisited, 5);

    // 3. Create realistic test cases (valid login, invalid profile validation, and broken export)
    const cases = [
      {
        externalId: 'TC-DEMO-001',
        title: 'Valid student login redirects to dashboard',
        description: 'Log in with demo student credentials',
        pageUrl: '/login',
        category: 'Basic User Workflow',
        priority: 'HIGH',
        steps: [
          { action: 'navigate', target: '/login' },
          { action: 'fill', target: 'Email', value: 'student@campus.edu' },
          { action: 'fill', target: 'Password', value: 'Password123!' },
          { action: 'click', target: 'Login' },
          { action: 'assertUrl', target: '/dashboard' },
          { action: 'assertText', target: 'Attendance Dashboard' },
        ],
        expectedResult: 'User is redirected to /dashboard and sees Attendance Dashboard',
      },
      {
        externalId: 'TC-DEMO-002',
        title: 'Profile form rejects invalid Student ID format',
        description: 'Submit invalid student ID and verify validation message',
        pageUrl: '/profile',
        category: 'Form Validation',
        priority: 'MEDIUM',
        steps: [
          { action: 'navigate', target: '/profile' },
          { action: 'fill', target: 'Display Name', value: 'Alex Morgan' },
          { action: 'fill', target: 'Student ID', value: 'INVALID' },
          { action: 'select', target: 'Department', value: 'CS' },
          { action: 'click', target: 'Save Profile' },
          { action: 'assertText', target: 'STU-XXXX' },
        ],
        expectedResult: 'Validation error indicates Student ID (STU-XXXX) is required',
      },
      {
        externalId: 'TC-DEMO-003',
        title: 'Download Attendance Report displays confirmation',
        description: 'Click Download Attendance Report on /dashboard',
        pageUrl: '/dashboard',
        category: 'Button Functionality',
        priority: 'HIGH',
        steps: [
          { action: 'navigate', target: '/dashboard' },
          { action: 'click', target: 'Download Attendance Report' },
          { action: 'assertText', target: 'Report downloaded successfully' },
        ],
        expectedResult: 'Report downloaded successfully confirmation appears',
      },
    ];

    for (const tc of cases) {
      const res = await app.inject({
        method: 'POST',
        url: `/api/projects/${projectId}/test-cases`,
        payload: tc,
      });
      assert.equal(res.statusCode, 201);
    }

    // 4. Execute tests
    const runRes = await app.inject({
      method: 'POST',
      url: `/api/projects/${projectId}/run-tests`,
      payload: { onlyApproved: true },
    });
    assert.equal(runRes.statusCode, 201);
    const { testRun } = runRes.json();
    assert.equal(testRun.passedTests, 2);
    assert.equal(testRun.failedTests, 1);

    // 5. Verify bug report & screenshot for broken interaction
    const resultsRes = await app.inject({
      method: 'GET',
      url: `/api/test-runs/${testRun.id}/results`,
    });
    assert.equal(resultsRes.statusCode, 200);
    const failedResult = resultsRes
      .json()
      .results.find((r: { status: string }) => r.status === 'FAILED');
    assert.ok(failedResult);
    assert.ok(failedResult.screenshotUrl);
    assert.ok(failedResult.networkErrors.some((n: { status?: number }) => n.status === 500));
    assert.ok(failedResult.bugReport);

    // 6. Verify dashboard stats reflect this project, run, and bug report
    const dashRes = await app.inject({ method: 'GET', url: '/api/dashboard/stats' });
    assert.equal(dashRes.statusCode, 200);
    const dash = dashRes.json();
    assert.ok(dash.summary.totalProjects >= 1);
    assert.ok(dash.summary.totalTestRuns >= 1);
    assert.ok(dash.summary.passedTests >= 2);
    assert.ok(dash.summary.failedTests >= 1);
    assert.ok(dash.recentBugReports.some((b: { id: string }) => b.id === failedResult.bugReport.id));
  });
});
