import { GoogleGenAI, Type, type Schema } from '@google/genai';
import { env, isGeminiConfigured } from '../config/env.js';
import { prisma } from '../db/prisma.js';
import {
  geminiBugReportSchema,
  geminiTestGenerationResponseSchema,
  type GeneratedTestCaseInput,
} from './schemas.js';
import type { DiscoveredPage } from './explorationService.js';

export class GeminiConfigError extends Error {
  public readonly statusCode = 503;
  constructor(message: string) {
    super(message);
    this.name = 'GeminiConfigError';
  }
}

export class GeminiOutputError extends Error {
  public readonly statusCode = 502;
  public readonly details?: unknown;
  constructor(message: string, details?: unknown) {
    super(message);
    this.name = 'GeminiOutputError';
    this.details = details;
  }
}

const testGenerationResponseSchema: Schema = {
  type: Type.OBJECT,
  properties: {
    testCases: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          id: { type: Type.STRING },
          title: { type: Type.STRING },
          description: { type: Type.STRING },
          pageUrl: { type: Type.STRING },
          category: { type: Type.STRING },
          priority: { type: Type.STRING, enum: ['HIGH', 'MEDIUM', 'LOW'] },
          expectedResult: { type: Type.STRING },
          steps: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                action: {
                  type: Type.STRING,
                  enum: [
                    'navigate',
                    'click',
                    'fill',
                    'select',
                    'scroll',
                    'assertVisible',
                    'assertText',
                    'assertUrl',
                    'waitForElement',
                  ],
                },
                target: { type: Type.STRING },
                value: { type: Type.STRING },
                locatorHint: {
                  type: Type.STRING,
                  enum: ['role', 'label', 'text', 'placeholder', 'testid', 'auto'],
                },
              },
              required: ['action', 'target'],
            },
          },
        },
        required: [
          'id',
          'title',
          'description',
          'pageUrl',
          'category',
          'priority',
          'steps',
          'expectedResult',
        ],
      },
    },
  },
  required: ['testCases'],
};

const bugReportResponseSchema: Schema = {
  type: Type.OBJECT,
  properties: {
    title: { type: Type.STRING },
    description: { type: Type.STRING },
    severity: { type: Type.STRING, enum: ['CRITICAL', 'HIGH', 'MEDIUM', 'LOW'] },
    reproductionSteps: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
    },
    expectedBehaviour: { type: Type.STRING },
    actualBehaviour: { type: Type.STRING },
  },
  required: [
    'title',
    'description',
    'severity',
    'reproductionSteps',
    'expectedBehaviour',
    'actualBehaviour',
  ],
};

/**
 * Parses and validates raw JSON text returned by Gemini into structured test cases.
 * Also filters/normalizes pageUrl values to stay within the target website origin.
 */
export function parseAndValidateTestCasesJson(
  rawText: string,
  targetOrigin: string,
  discoveredPages: DiscoveredPage[]
): GeneratedTestCaseInput[] {
  let json: unknown;
  try {
    const cleaned = rawText
      .trim()
      .replace(/^```json\s*/i, '')
      .replace(/^```\s*/i, '')
      .replace(/\s*```$/i, '');
    json = JSON.parse(cleaned);
  } catch {
    throw new GeminiOutputError(
      'Gemini returned malformed JSON that could not be parsed.',
      { rawPreview: rawText.slice(0, 300) }
    );
  }

  const parsed = geminiTestGenerationResponseSchema.safeParse(json);
  if (!parsed.success) {
    throw new GeminiOutputError(
      'Gemini returned JSON that failed schema validation.',
      parsed.error.flatten()
    );
  }

  const knownPaths = new Set(discoveredPages.map((p) => p.path));

  return parsed.data.testCases.map((tc, index) => {
    let resolvedPageUrl = '/';
    try {
      const candidate = new URL(tc.pageUrl, targetOrigin);
      if (candidate.origin === targetOrigin) {
        resolvedPageUrl = candidate.pathname + candidate.search;
      }
    } catch {
      resolvedPageUrl = '/';
    }

    // Keep discovered path when exact match exists; otherwise normalize cleanly
    if (!knownPaths.has(resolvedPageUrl) && discoveredPages.length > 0 && resolvedPageUrl === '/') {
      resolvedPageUrl = discoveredPages[0].path;
    }

    return {
      ...tc,
      id: tc.id || `TC${String(index + 1).padStart(3, '0')}`,
      pageUrl: resolvedPageUrl,
    };
  });
}

export function buildTestGenerationPrompt(params: {
  websiteUrl: string;
  description: string;
  expectedFunctionality: string;
  testingInstructions: string | null;
  discoveredPages: DiscoveredPage[];
}): string {
  const compactPages = params.discoveredPages.map((page) => ({
    path: page.path,
    title: page.title,
    headings: page.headings.slice(0, 8),
    buttons: page.buttons.map((b) => b.name).slice(0, 20),
    links: page.links.map((l) => ({ text: l.text, href: l.href })).slice(0, 20),
    inputs: page.inputs
      .map((i) => ({
        type: i.inputType,
        label: i.label || i.placeholder || i.name || i.inputType,
        placeholder: i.placeholder,
      }))
      .slice(0, 20),
    textSnippet: page.textSnippet.slice(0, 500),
  }));

  return `You are a Senior QA Automation Engineer designing structured Playwright functional tests.

Target Website URL: ${params.websiteUrl}
Website Description: ${params.description}
Expected Functionality:
${params.expectedFunctionality}

Optional Testing Instructions:
${params.testingInstructions || 'None provided'}

Discovered Website Structure (from Playwright Chromium exploration):
${JSON.stringify(compactPages, null, 2)}

Rules:
1. Generate 6 to 12 diverse, realistic test cases covering:
   - Navigation testing
   - Form validation
   - Button functionality
   - Input validation
   - Basic user workflows
   - Negative test cases
   - Boundary test cases where appropriate
2. ONLY reference interactive elements (buttons, links, inputs, labels, text) that exist in the discovered website structure above. Never invent hidden selectors or arbitrary JavaScript.
3. Each step MUST use only one of these exact actions:
   - navigate (target: relative path like "/login" or full same-origin URL)
   - click (target: accessible button/link name or visible text)
   - fill (target: input label, placeholder, or field name; value: text to type)
   - select (target: select label/name; value: option text or value)
   - scroll (target: "bottom" | "top" | visible text)
   - assertVisible (target: accessible element name or visible text)
   - assertText (target: expected visible text substring; value: optional container/element name)
   - assertUrl (target: expected path/URL substring)
   - waitForElement (target: accessible element name or visible text)
4. Do NOT include destructive actions, payment submissions, or security/CAPTCHA bypasses.
5. Return ONLY valid JSON matching the schema.`;
}

export async function generateTestCasesWithGemini(projectId: string) {
  if (!isGeminiConfigured()) {
    throw new GeminiConfigError(
      'GEMINI_API_KEY is not configured. Add your Google AI Studio key to backend/.env and restart the backend to generate AI test cases.'
    );
  }

  const project = await prisma.project.findUnique({ where: { id: projectId } });
  if (!project) {
    throw new Error('Project not found');
  }

  const latestExploration = await prisma.explorationRun.findFirst({
    where: { projectId, status: 'COMPLETED' },
    orderBy: { createdAt: 'desc' },
  });

  if (!latestExploration) {
    throw new GeminiOutputError(
      'Run Playwright Website Exploration first so Gemini has real discovered page elements to base tests on.'
    );
  }

  const discoveredPages = (latestExploration.pages as unknown as DiscoveredPage[]) || [];
  const prompt = buildTestGenerationPrompt({
    websiteUrl: project.websiteUrl,
    description: project.description,
    expectedFunctionality: project.expectedFunctionality,
    testingInstructions: project.testingInstructions,
    discoveredPages,
  });

  const ai = new GoogleGenAI({ apiKey: env.GEMINI_API_KEY });
  const response = await ai.models.generateContent({
    model: env.GEMINI_MODEL,
    contents: prompt,
    config: {
      responseMimeType: 'application/json',
      responseSchema: testGenerationResponseSchema,
      temperature: 0.2,
    },
  });

  const rawText = response.text;
  if (!rawText) {
    throw new GeminiOutputError('Gemini returned an empty response.');
  }

  const origin = new URL(project.websiteUrl).origin;
  const validatedCases = parseAndValidateTestCasesJson(rawText, origin, discoveredPages);

  // Store generated test cases for user review prior to execution
  const created = await prisma.$transaction(
    validatedCases.map((tc) =>
      prisma.testCase.create({
        data: {
          externalId: tc.id,
          projectId: project.id,
          title: tc.title,
          description: tc.description,
          pageUrl: tc.pageUrl,
          category: tc.category,
          priority: tc.priority,
          steps: tc.steps as unknown as object,
          expectedResult: tc.expectedResult,
          source: 'AI',
          approved: true,
        },
      })
    )
  );

  return {
    testCases: created,
    modelUsed: env.GEMINI_MODEL,
  };
}

export async function generateBugReportCopyWithGemini(evidence: {
  testCaseTitle: string;
  affectedPage: string;
  expectedResult: string;
  actualResult: string;
  failureReason: string;
  executedSteps: Array<{ index: number; action: string; target: string; status: string; detail?: string }>;
  consoleErrors: string[];
  networkErrors: Array<{ url: string; method: string; status?: number; failureText?: string }>;
}) {
  if (!isGeminiConfigured()) {
    return null;
  }

  try {
    const ai = new GoogleGenAI({ apiKey: env.GEMINI_API_KEY });
    const prompt = `You are a QA Engineer writing an evidence-backed bug report.
STRICT RULE: Use ONLY the execution evidence below. Never invent errors, steps, or symptoms that did not occur.

Execution Evidence:
${JSON.stringify(evidence, null, 2)}

Write a clear, concise bug report matching the JSON schema.`;

    const response = await ai.models.generateContent({
      model: env.GEMINI_MODEL,
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
        responseSchema: bugReportResponseSchema,
        temperature: 0.1,
      },
    });

    if (!response.text) return null;
    const parsedJson = JSON.parse(response.text);
    const validated = geminiBugReportSchema.safeParse(parsedJson);
    return validated.success ? validated.data : null;
  } catch {
    return null;
  }
}
