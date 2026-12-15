import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  GeminiOutputError,
  buildTestGenerationPrompt,
  parseAndValidateTestCasesJson,
} from '../src/services/geminiService.js';

describe('Phase 3 Gemini JSON Validation & Error Handling', () => {
  const samplePages = [
    {
      url: 'http://localhost:4100/login',
      path: '/login',
      title: 'Login',
      statusCode: 200,
      headings: ['Sign In'],
      textSnippet: 'Sign in to your account',
      buttons: [
        {
          kind: 'button' as const,
          role: 'button',
          name: 'Login',
          locatorStrategy: 'getByRole',
          locatorValue: 'button[name="Login"]',
        },
      ],
      links: [],
      inputs: [
        {
          kind: 'input' as const,
          label: 'Email',
          inputType: 'email',
          locatorStrategy: 'getByLabel',
          locatorValue: 'Email',
        },
      ],
      formsCount: 1,
      interactiveCount: 2,
    },
  ];

  it('rejects malformed non-JSON AI responses', () => {
    assert.throws(
      () => parseAndValidateTestCasesJson('Sorry, I cannot help with that.', 'http://localhost:4100', samplePages),
      GeminiOutputError
    );
  });

  it('rejects incomplete AI responses missing required fields or unsupported actions', () => {
    const unsupportedAction = JSON.stringify({
      testCases: [
        {
          id: 'TC001',
          title: 'Run arbitrary script',
          description: 'Invalid action test',
          pageUrl: '/login',
          category: 'Security',
          priority: 'HIGH',
          steps: [{ action: 'executeJs', target: 'window.alert(1)' }],
          expectedResult: 'Should fail validation',
        },
      ],
    });
    assert.throws(
      () => parseAndValidateTestCasesJson(unsupportedAction, 'http://localhost:4100', samplePages),
      GeminiOutputError
    );

    const incompletePayload = JSON.stringify({ testCases: [] });
    assert.throws(
      () => parseAndValidateTestCasesJson(incompletePayload, 'http://localhost:4100', samplePages),
      GeminiOutputError
    );
  });

  it('accepts valid structured JSON and normalizes cross-origin pageUrl safely', () => {
    const valid = JSON.stringify({
      testCases: [
        {
          id: 'TC001',
          title: 'Empty login form validation',
          description: 'Submit login form without entering credentials',
          pageUrl: 'http://localhost:4100/login',
          category: 'Form Validation',
          priority: 'High',
          steps: [
            { action: 'navigate', target: '/login' },
            { action: 'click', target: 'Login' },
            { action: 'assertText', target: 'required' },
          ],
          expectedResult: 'Required field validation should appear',
        },
      ],
    });

    const parsed = parseAndValidateTestCasesJson(valid, 'http://localhost:4100', samplePages);
    assert.equal(parsed.length, 1);
    assert.equal(parsed[0].priority, 'HIGH');
    assert.equal(parsed[0].pageUrl, '/login');
    assert.equal(parsed[0].steps.length, 3);
  });

  it('builds prompt with discovered elements and instructions', () => {
    const prompt = buildTestGenerationPrompt({
      websiteUrl: 'http://localhost:4100',
      description: 'Demo portal',
      expectedFunctionality: 'Login works',
      testingInstructions: 'Test negative inputs',
      discoveredPages: samplePages,
    });
    assert.ok(prompt.includes('Test negative inputs'));
    assert.ok(prompt.includes('Email'));
    assert.ok(prompt.includes('Login'));
  });
});
