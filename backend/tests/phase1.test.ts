import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { buildApp } from '../src/app.js';
import { prisma } from '../src/db/prisma.js';

describe('Phase 1 API & Database Integration', () => {
  let app: Awaited<ReturnType<typeof buildApp>>;
  let createdProjectId: string | undefined;

  before(async () => {
    app = await buildApp();
  });

  after(async () => {
    if (createdProjectId) {
      await prisma.project.deleteMany({ where: { id: createdProjectId } });
    }
    await app.close();
    await prisma.$disconnect();
  });

  it('GET /api/health reports database connected', async () => {
    const res = await app.inject({ method: 'GET', url: '/api/health' });
    assert.equal(res.statusCode, 200);
    const body = res.json();
    assert.equal(body.status, 'ok');
    assert.equal(body.database, 'connected');
  });

  it('POST /api/projects rejects SSRF target and missing ownership confirmation', async () => {
    const noOwner = await app.inject({
      method: 'POST',
      url: '/api/projects',
      payload: {
        name: 'Test Portal',
        websiteUrl: 'http://localhost:4100',
        description: 'Portal description',
        expectedFunctionality: 'Users can sign in',
        ownershipConfirmed: false,
      },
    });
    assert.equal(noOwner.statusCode, 400);

    const ssrfAttempt = await app.inject({
      method: 'POST',
      url: '/api/projects',
      payload: {
        name: 'Metadata Attack',
        websiteUrl: 'http://169.254.169.254/latest/meta-data/',
        description: 'Metadata description',
        expectedFunctionality: 'Should be blocked',
        ownershipConfirmed: true,
      },
    });
    assert.equal(ssrfAttempt.statusCode, 400);
  });

  it('creates, fetches, lists on dashboard, and deletes a project in PostgreSQL', async () => {
    const createRes = await app.inject({
      method: 'POST',
      url: '/api/projects',
      payload: {
        name: 'Phase 1 Verification Project',
        websiteUrl: 'http://localhost:4100',
        description: 'Local demo app test project',
        expectedFunctionality: 'Login and dashboard workflows',
        testingInstructions: 'Check empty validation',
        ownershipConfirmed: true,
      },
    });
    assert.equal(createRes.statusCode, 201);
    const project = createRes.json();
    createdProjectId = project.id;
    assert.equal(project.name, 'Phase 1 Verification Project');

    const getRes = await app.inject({
      method: 'GET',
      url: `/api/projects/${project.id}`,
    });
    assert.equal(getRes.statusCode, 200);

    const dashRes = await app.inject({
      method: 'GET',
      url: '/api/dashboard/stats',
    });
    assert.equal(dashRes.statusCode, 200);
    const dashBody = dashRes.json();
    assert.ok(dashBody.summary.totalProjects >= 1);

    const delRes = await app.inject({
      method: 'DELETE',
      url: `/api/projects/${project.id}`,
    });
    assert.equal(delRes.statusCode, 200);
    createdProjectId = undefined;
  });
});
