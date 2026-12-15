import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { buildApp } from '../src/app.js';
import { prisma } from '../src/db/prisma.js';

describe('Phase 2 Playwright Website Exploration', () => {
  let app: Awaited<ReturnType<typeof buildApp>>;
  let testServer: http.Server;
  let projectId: string;

  before(async () => {
    testServer = http.createServer((req, res) => {
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      if (req.url === '/login') {
        res.end(`<!doctype html><html><head><title>Demo Login</title></head><body>
          <h1>Sign In</h1>
          <form>
            <label for="email">Email Address</label>
            <input id="email" type="email" name="email" placeholder="you@example.com" />
            <label for="pwd">Password</label>
            <input id="pwd" type="password" name="password" />
            <button type="submit">Login</button>
          </form>
          <a href="/">Back Home</a>
        </body></html>`);
        return;
      }
      res.end(`<!doctype html><html><head><title>Demo Home</title></head><body>
        <h1>Attendance Portal</h1>
        <p>Welcome to the portal</p>
        <a href="/login">Go to Login</a>
        <button type="button">Quick Check</button>
      </body></html>`);
    });

    await new Promise<void>((resolve) => testServer.listen(4100, '127.0.0.1', resolve));
    app = await buildApp();
  });

  after(async () => {
    if (projectId) {
      await prisma.project.deleteMany({ where: { id: projectId } });
    }
    await app.close();
    testServer.closeAllConnections?.();
    await new Promise<void>((resolve) => testServer.close(() => resolve()));
    await prisma.$disconnect();
  });

  it('explores target URL and same-origin pages using Playwright Chromium', async () => {
    const createRes = await app.inject({
      method: 'POST',
      url: '/api/projects',
      payload: {
        name: 'Phase 2 Exploration Test',
        websiteUrl: 'http://127.0.0.1:4100',
        description: 'Local test site for exploration verification',
        expectedFunctionality: 'Home and login page navigation',
        ownershipConfirmed: true,
      },
    });
    assert.equal(createRes.statusCode, 201);
    projectId = createRes.json().id;

    const exploreRes = await app.inject({
      method: 'POST',
      url: `/api/projects/${projectId}/explore`,
    });
    assert.equal(exploreRes.statusCode, 201, JSON.stringify(exploreRes.json()));

    const { exploration } = exploreRes.json();
    assert.equal(exploration.status, 'COMPLETED');
    assert.equal(exploration.summary.pagesVisited, 2);
    assert.ok(exploration.summary.totalButtons >= 2);
    assert.ok(exploration.summary.totalInputs >= 2);

    const getRes = await app.inject({
      method: 'GET',
      url: `/api/projects/${projectId}/exploration`,
    });
    assert.equal(getRes.statusCode, 200);
    const saved = getRes.json().exploration;
    assert.equal(saved.id, exploration.id);
    const loginPage = saved.pages.find((p: { path: string }) => p.path === '/login');
    assert.ok(loginPage);
    assert.equal(loginPage.title, 'Demo Login');
    assert.ok(loginPage.inputs.some((i: { label?: string }) => i.label === 'Email Address'));
  });
});
