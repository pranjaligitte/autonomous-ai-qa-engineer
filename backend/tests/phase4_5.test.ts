import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import { buildApp } from '../src/app.js';
import { prisma } from '../src/db/prisma.js';
import { env } from '../src/config/env.js';

describe('Phase 4 & 5 Playwright Execution Engine, Screenshots & Bug Reports', () => {
  let app: Awaited<ReturnType<typeof buildApp>>;
  let targetServer: http.Server;
  let projectId: string;

  before(async () => {
    targetServer = http.createServer((req, res) => {
      if (req.url === '/api/broken-export') {
        res.statusCode = 500;
        res.setHeader('Content-Type', 'application/json');
        res.end(JSON.stringify({ error: 'Internal export failure' }));
        return;
      }

      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.end(`<!doctype html><html><head><title>QA Test App</title></head><body>
        <h1>Test App</h1>
        <form id="login-form">
          <label for="u">Username</label>
          <input id="u" type="text" />
          <label for="p">Password</label>
          <input id="p" type="password" />
          <button type="submit">Sign In</button>
        </form>
        <p id="status-msg"></p>
        <button id="broken-btn" type="button">Broken Export</button>
        <script>
          document.getElementById('login-form').addEventListener('submit', (e) => {
            e.preventDefault();
            const val = document.getElementById('u').value;
            document.getElementById('status-msg').textContent = val ? 'Welcome ' + val : 'Username required';
          });
          document.getElementById('broken-btn').addEventListener('click', () => {
            fetch('/api/broken-export');
            throw new Error('Export handler crashed unexpectedly');
          });
        </script>
      </body></html>`);
    });

    await new Promise<void>((resolve) => targetServer.listen(4100, '127.0.0.1', resolve));
    app = await buildApp();
  });

  after(async () => {
    if (projectId) {
      await prisma.project.deleteMany({ where: { id: projectId } });
    }
    await app.close();
    targetServer.closeAllConnections?.();
    await new Promise<void>((resolve) => targetServer.close(() => resolve()));
    await prisma.$disconnect();
  });

  it('executes PASSED, FAILED (with screenshot & bug report), and INCONCLUSIVE tests', async () => {
    const createProj = await app.inject({
      method: 'POST',
      url: '/api/projects',
      payload: {
        name: 'Phase 4/5 Execution Project',
        websiteUrl: 'http://127.0.0.1:4100',
        description: 'Execution engine test app',
        expectedFunctionality: 'Sign in works and export does not crash',
        ownershipConfirmed: true,
      },
    });
    assert.equal(createProj.statusCode, 201);
    projectId = createProj.json().id;

    // 1. Passing test case
    const tcPass = await app.inject({
      method: 'POST',
      url: `/api/projects/${projectId}/test-cases`,
      payload: {
        externalId: 'TC001',
        title: 'Valid login updates welcome status',
        description: 'Enter username and submit form',
        pageUrl: '/',
        category: 'Basic User Workflow',
        priority: 'HIGH',
        steps: [
          { action: 'navigate', target: '/' },
          { action: 'fill', target: 'Username', value: 'alice' },
          { action: 'fill', target: 'Password', value: 'supersecret123' },
          { action: 'click', target: 'Sign In' },
          { action: 'assertText', target: 'Welcome alice' },
        ],
        expectedResult: 'Welcome alice appears on page',
      },
    });
    assert.equal(tcPass.statusCode, 201);

    // 2. Failing test case (triggers broken button + missing expected text)
    const tcFail = await app.inject({
      method: 'POST',
      url: `/api/projects/${projectId}/test-cases`,
      payload: {
        externalId: 'TC002',
        title: 'Broken export button crashes instead of exporting',
        description: 'Click Broken Export and expect Export Ready',
        pageUrl: '/',
        category: 'Button Functionality',
        priority: 'HIGH',
        steps: [
          { action: 'navigate', target: '/' },
          { action: 'click', target: 'Broken Export' },
          { action: 'assertText', target: 'Export Ready' },
        ],
        expectedResult: 'Export Ready confirmation should appear without errors',
      },
    });
    assert.equal(tcFail.statusCode, 201);

    // 3. Inconclusive test case (no assertion step)
    const tcInconclusive = await app.inject({
      method: 'POST',
      url: `/api/projects/${projectId}/test-cases`,
      payload: {
        externalId: 'TC003',
        title: 'Test without assertion step',
        description: 'Only navigates without verifying an assertion',
        pageUrl: '/',
        category: 'Navigation Testing',
        priority: 'LOW',
        steps: [{ action: 'navigate', target: '/' }],
        expectedResult: 'Should not silently pass without assertion',
      },
    });
    assert.equal(tcInconclusive.statusCode, 201);

    const runRes = await app.inject({
      method: 'POST',
      url: `/api/projects/${projectId}/run-tests`,
      payload: { onlyApproved: true },
    });
    assert.equal(runRes.statusCode, 201, JSON.stringify(runRes.json()));
    const { testRun } = runRes.json();

    assert.equal(testRun.status, 'COMPLETED');
    assert.equal(testRun.totalTests, 3);
    assert.equal(testRun.passedTests, 1);
    assert.equal(testRun.failedTests, 1);
    assert.equal(testRun.inconclusiveTests, 1);

    const resultsRes = await app.inject({
      method: 'GET',
      url: `/api/test-runs/${testRun.id}/results`,
    });
    assert.equal(resultsRes.statusCode, 200);
    const { results } = resultsRes.json();

    const passRes = results.find((r: { testCase: { externalId: string } }) => r.testCase.externalId === 'TC001');
    assert.equal(passRes.status, 'PASSED');
    // Verify password input was redacted in executedSteps log
    const pwdStep = passRes.executedSteps.find((s: { target: string }) => s.target === 'Password');
    assert.equal(pwdStep.value, '[REDACTED]');

    const failRes = results.find((r: { testCase: { externalId: string } }) => r.testCase.externalId === 'TC002');
    assert.equal(failRes.status, 'FAILED');
    assert.ok(failRes.screenshotPath);
    assert.ok(failRes.screenshotUrl);
    assert.ok(failRes.consoleErrors.some((e: string) => e.includes('Export handler crashed unexpectedly')));
    assert.ok(failRes.networkErrors.some((n: { status?: number }) => n.status === 500));
    assert.ok(failRes.bugReport);

    // Verify screenshot file exists on disk and is served by Fastify static route
    const absShot = path.join(env.ARTIFACT_STORAGE_ABS_DIR, failRes.screenshotPath);
    const stat = await fs.stat(absShot);
    assert.ok(stat.size > 0);

    const staticRes = await app.inject({ method: 'GET', url: failRes.screenshotUrl });
    assert.equal(staticRes.statusCode, 200);

    const incRes = results.find((r: { testCase: { externalId: string } }) => r.testCase.externalId === 'TC003');
    assert.equal(incRes.status, 'INCONCLUSIVE');

    // Verify history & bug report endpoints
    const histRes = await app.inject({ method: 'GET', url: `/api/projects/${projectId}/history` });
    assert.equal(histRes.statusCode, 200);
    assert.equal(histRes.json().runs.length, 1);

    const bugRes = await app.inject({ method: 'GET', url: `/api/bug-reports/${failRes.bugReport.id}` });
    assert.equal(bugRes.statusCode, 200);
    assert.equal(bugRes.json().bugReport.screenshotUrl, failRes.screenshotUrl);
  });
});
