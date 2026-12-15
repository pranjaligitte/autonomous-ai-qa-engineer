import { chromium, type Browser, type Locator, type Page } from 'playwright';
import { prisma } from '../db/prisma.js';
import { env } from '../config/env.js';
import { assertSafeSameOriginUrl, UrlValidationError, validateTargetUrl } from '../security/urlGuard.js';
import { redactSensitiveText, sanitizeStepValue } from '../security/sanitizer.js';
import { artifactStorage } from '../storage/artifactStorage.js';
import { createEvidenceBackedBugReport } from './bugReportService.js';
import type { TestStepInput } from './schemas.js';
import type { TestStatus } from '@prisma/client';

export interface ExecutedStepRecord {
  index: number;
  action: TestStepInput['action'];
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

const CAPTCHA_PATTERN = /(recaptcha|hcaptcha|cf-turnstile|verify you are human|g-recaptcha)/i;

async function resolveTargetLocator(
  page: Page,
  target: string,
  hint?: TestStepInput['locatorHint'],
  action?: TestStepInput['action']
): Promise<{ locator: Locator; strategy: string } | null> {
  const trimmed = target.trim();
  const candidates: Array<{ strategy: string; build: () => Locator }> = [];

  if (hint === 'testid') {
    candidates.push({ strategy: `getByTestId("${trimmed}")`, build: () => page.getByTestId(trimmed) });
  } else if (hint === 'label') {
    candidates.push({ strategy: `getByLabel("${trimmed}")`, build: () => page.getByLabel(trimmed) });
  } else if (hint === 'placeholder') {
    candidates.push({
      strategy: `getByPlaceholder("${trimmed}")`,
      build: () => page.getByPlaceholder(trimmed),
    });
  } else if (hint === 'text') {
    candidates.push({
      strategy: `getByText("${trimmed}")`,
      build: () => page.getByText(trimmed, { exact: false }),
    });
  }

  if (action === 'fill' || action === 'select') {
    candidates.push(
      { strategy: `getByLabel("${trimmed}")`, build: () => page.getByLabel(trimmed) },
      { strategy: `getByPlaceholder("${trimmed}")`, build: () => page.getByPlaceholder(trimmed) },
      {
        strategy: `getByRole("textbox", { name: "${trimmed}" })`,
        build: () => page.getByRole('textbox', { name: trimmed }),
      },
      {
        strategy: `getByRole("combobox", { name: "${trimmed}" })`,
        build: () => page.getByRole('combobox', { name: trimmed }),
      },
      { strategy: `locator('[name="${trimmed}"]')`, build: () => page.locator(`[name="${trimmed}"]`) }
    );
  } else if (action === 'click') {
    candidates.push(
      {
        strategy: `getByRole("button", { name: "${trimmed}" })`,
        build: () => page.getByRole('button', { name: trimmed }),
      },
      {
        strategy: `getByRole("link", { name: "${trimmed}" })`,
        build: () => page.getByRole('link', { name: trimmed }),
      },
      { strategy: `getByLabel("${trimmed}")`, build: () => page.getByLabel(trimmed) },
      { strategy: `getByText("${trimmed}")`, build: () => page.getByText(trimmed, { exact: false }) },
      { strategy: `getByTestId("${trimmed}")`, build: () => page.getByTestId(trimmed) }
    );
  } else {
    candidates.push(
      { strategy: `getByText("${trimmed}")`, build: () => page.getByText(trimmed, { exact: false }) },
      {
        strategy: `getByRole("heading", { name: "${trimmed}" })`,
        build: () => page.getByRole('heading', { name: trimmed }),
      },
      {
        strategy: `getByRole("button", { name: "${trimmed}" })`,
        build: () => page.getByRole('button', { name: trimmed }),
      },
      {
        strategy: `getByRole("link", { name: "${trimmed}" })`,
        build: () => page.getByRole('link', { name: trimmed }),
      },
      { strategy: `getByLabel("${trimmed}")`, build: () => page.getByLabel(trimmed) },
      { strategy: `getByPlaceholder("${trimmed}")`, build: () => page.getByPlaceholder(trimmed) },
      { strategy: `getByTestId("${trimmed}")`, build: () => page.getByTestId(trimmed) }
    );
  }

  for (const candidate of candidates) {
    try {
      const loc = candidate.build().first();
      const count = await loc.count();
      if (count > 0) {
        return { locator: loc, strategy: candidate.strategy };
      }
    } catch {
      // Ignore invalid selector/matcher and try next candidate
    }
  }

  return null;
}

async function hasCaptchaGate(page: Page): Promise<boolean> {
  try {
    const html = await page.content();
    return CAPTCHA_PATTERN.test(html);
  } catch {
    return false;
  }
}

export async function executeProjectTestRun(
  projectId: string,
  options?: { testCaseIds?: string[]; onlyApproved?: boolean }
) {
  const project = await prisma.project.findUnique({ where: { id: projectId } });
  if (!project) {
    throw new Error('Project not found');
  }

  const rootUrl = await validateTargetUrl(project.websiteUrl);
  const authorisedOrigin = rootUrl.origin;

  const whereClause: {
    projectId: string;
    id?: { in: string[] };
    approved?: boolean;
  } = { projectId: project.id };

  if (options?.testCaseIds && options.testCaseIds.length > 0) {
    whereClause.id = { in: options.testCaseIds };
  } else if (options?.onlyApproved !== false) {
    whereClause.approved = true;
  }

  const testCases = await prisma.testCase.findMany({
    where: whereClause,
    orderBy: [{ externalId: 'asc' }, { createdAt: 'asc' }],
  });

  if (testCases.length === 0) {
    throw new Error('No approved test cases available to execute.');
  }

  const testRun = await prisma.testRun.create({
    data: {
      projectId: project.id,
      status: 'RUNNING',
      totalTests: testCases.length,
    },
  });

  let browser: Browser | null = null;
  let passedTests = 0;
  let failedTests = 0;
  let blockedTests = 0;
  let inconclusiveTests = 0;

  try {
    browser = await chromium.launch({ headless: env.PLAYWRIGHT_HEADLESS });
    const runStartTime = Date.now();

    for (const tc of testCases) {
      if (Date.now() - runStartTime > env.TEST_RUN_TIMEOUT_MS) {
        blockedTests += 1;
        await prisma.testResult.create({
          data: {
            testRunId: testRun.id,
            testCaseId: tc.id,
            status: 'BLOCKED',
            actualResult: 'Test run timeout exceeded before this test started.',
            failureReason: `Test run exceeded ${env.TEST_RUN_TIMEOUT_MS}ms total timeout.`,
            executionDuration: 0,
            executedSteps: [],
            consoleErrors: [],
            networkErrors: [],
          },
        });
        continue;
      }

      const tcStart = Date.now();
      const steps = (tc.steps as unknown as TestStepInput[]) || [];
      const executedSteps: ExecutedStepRecord[] = [];
      const consoleErrors: string[] = [];
      const networkErrors: NetworkErrorRecord[] = [];

      let finalStatus: TestStatus = 'INCONCLUSIVE';
      let actualResult = '';
      let failureReason: string | null = null;
      let screenshotPath: string | null = null;
      let hasVerifiedAssertion = false;

      const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });

      try {
        await context.route('**/*', async (route) => {
          const reqUrl = route.request().url();
          if (reqUrl.startsWith('data:') || reqUrl.startsWith('blob:')) {
            return route.continue();
          }
          try {
            const parsed = new URL(reqUrl);
            if (parsed.origin === authorisedOrigin) {
              return route.continue();
            }
            if (route.request().isNavigationRequest()) {
              return route.abort('blockedbyclient');
            }
            await validateTargetUrl(reqUrl);
            return route.continue();
          } catch {
            return route.abort('blockedbyclient');
          }
        });

        const page = await context.newPage();
        page.setDefaultTimeout(env.ACTION_TIMEOUT_MS);

        page.on('console', (msg) => {
          if (msg.type() === 'error') {
            consoleErrors.push(redactSensitiveText(msg.text()));
          }
        });

        page.on('pageerror', (err) => {
          consoleErrors.push(`Uncaught pageerror: ${redactSensitiveText(err.message)}`);
        });

        page.on('requestfailed', (req) => {
          networkErrors.push({
            url: req.url(),
            method: req.method(),
            failureText: req.failure()?.errorText || 'Request failed',
          });
        });

        page.on('response', (res) => {
          if (res.status() >= 400 && !res.url().endsWith('/favicon.ico')) {
            networkErrors.push({
              url: res.url(),
              method: res.request().method(),
              status: res.status(),
            });
          }
        });

        // Open initial pageUrl if first step isn't already navigate
        const firstStep = steps[0];
        if (!firstStep || firstStep.action !== 'navigate') {
          const initialUrl = new URL(tc.pageUrl || '/', authorisedOrigin).toString();
          await assertSafeSameOriginUrl(initialUrl, authorisedOrigin);
          await page.goto(initialUrl, { waitUntil: 'domcontentloaded', timeout: env.ACTION_TIMEOUT_MS });
          await assertSafeSameOriginUrl(page.url(), authorisedOrigin);
        }

        if (steps.length > env.MAX_ACTIONS_PER_TEST) {
          throw new Error(`Test case exceeds maximum allowed actions (${env.MAX_ACTIONS_PER_TEST}).`);
        }

        for (let i = 0; i < steps.length; i++) {
          const step = steps[i];
          const stepStart = Date.now();
          const loggedValue = sanitizeStepValue(step.action, step.target, step.value);

          try {
            if (step.action === 'navigate') {
              const targetUrl = new URL(step.target, authorisedOrigin).toString();
              await assertSafeSameOriginUrl(targetUrl, authorisedOrigin);
              await page.goto(targetUrl, {
                waitUntil: 'domcontentloaded',
                timeout: env.ACTION_TIMEOUT_MS,
              });
              await assertSafeSameOriginUrl(page.url(), authorisedOrigin);

              if (await hasCaptchaGate(page)) {
                finalStatus = 'BLOCKED';
                failureReason = 'Blocked by CAPTCHA or anti-bot verification gate.';
                executedSteps.push({
                  index: i,
                  action: step.action,
                  target: step.target,
                  status: 'FAILED',
                  durationMs: Date.now() - stepStart,
                  detail: failureReason,
                });
                break;
              }

              executedSteps.push({
                index: i,
                action: step.action,
                target: step.target,
                status: 'PASSED',
                durationMs: Date.now() - stepStart,
                detail: `Navigated to ${page.url()}`,
              });
              continue;
            }

            if (step.action === 'scroll') {
              if (step.target.toLowerCase() === 'bottom') {
                await page.evaluate('window.scrollTo(0, document.body.scrollHeight)');
              } else if (step.target.toLowerCase() === 'top') {
                await page.evaluate('window.scrollTo(0, 0)');
              } else {
                const resolved = await resolveTargetLocator(page, step.target, step.locatorHint, step.action);
                if (!resolved) {
                  throw new Error(`Scroll target "${step.target}" was not found.`);
                }
                await resolved.locator.scrollIntoViewIfNeeded();
              }
              executedSteps.push({
                index: i,
                action: step.action,
                target: step.target,
                status: 'PASSED',
                durationMs: Date.now() - stepStart,
              });
              continue;
            }

            if (step.action === 'assertUrl') {
              try {
                await page.waitForURL(
                  (u) => u.toString().includes(step.target),
                  { timeout: env.ACTION_TIMEOUT_MS }
                );
              } catch {
                const currentUrl = page.url();
                throw new Error(
                  `Expected URL to contain "${step.target}", but actual URL was "${currentUrl}".`
                );
              }
              const currentUrl = page.url();
              hasVerifiedAssertion = true;
              executedSteps.push({
                index: i,
                action: step.action,
                target: step.target,
                status: 'PASSED',
                durationMs: Date.now() - stepStart,
                detail: `Verified URL "${currentUrl}"`,
              });
              continue;
            }

            if (step.action === 'assertText') {
              const containerResolved = step.value
                ? await resolveTargetLocator(page, step.value, step.locatorHint, step.action)
                : null;
              const searchScope = containerResolved ? containerResolved.locator : page.locator('body');
              const deadline = Date.now() + Math.min(env.ACTION_TIMEOUT_MS, 3000);
              let matched = false;
              while (Date.now() < deadline) {
                const bodyText = (await searchScope.innerText({ timeout: 1000 }).catch(() => '')) || '';
                if (bodyText.toLowerCase().includes(step.target.toLowerCase())) {
                  matched = true;
                  break;
                }
                await page.waitForTimeout(150);
              }
              if (!matched) {
                throw new Error(
                  `Expected text "${step.target}" was not visible on the page (${page.url()}).`
                );
              }
              hasVerifiedAssertion = true;
              executedSteps.push({
                index: i,
                action: step.action,
                target: step.target,
                value: loggedValue,
                locatorUsed: containerResolved?.strategy ?? 'body.innerText',
                status: 'PASSED',
                durationMs: Date.now() - stepStart,
              });
              continue;
            }

            const resolved = await resolveTargetLocator(page, step.target, step.locatorHint, step.action);
            if (!resolved) {
              throw new Error(`Element "${step.target}" could not be located on ${page.url()}.`);
            }

            if (step.action === 'waitForElement' || step.action === 'assertVisible') {
              await resolved.locator.waitFor({ state: 'visible', timeout: env.ACTION_TIMEOUT_MS });
              if (step.action === 'assertVisible') {
                hasVerifiedAssertion = true;
              }
            } else if (step.action === 'click') {
              await resolved.locator.waitFor({ state: 'visible', timeout: env.ACTION_TIMEOUT_MS });
              await resolved.locator.click({ timeout: env.ACTION_TIMEOUT_MS });
              await page.waitForLoadState('domcontentloaded', { timeout: 2500 }).catch(() => {});
              await assertSafeSameOriginUrl(page.url(), authorisedOrigin);
            } else if (step.action === 'fill') {
              await resolved.locator.waitFor({ state: 'visible', timeout: env.ACTION_TIMEOUT_MS });
              await resolved.locator.fill(step.value ?? '', { timeout: env.ACTION_TIMEOUT_MS });
            } else if (step.action === 'select') {
              await resolved.locator.waitFor({ state: 'visible', timeout: env.ACTION_TIMEOUT_MS });
              await resolved.locator.selectOption(step.value ?? '', { timeout: env.ACTION_TIMEOUT_MS });
            }

            executedSteps.push({
              index: i,
              action: step.action,
              target: step.target,
              value: loggedValue,
              locatorUsed: resolved.strategy,
              status: 'PASSED',
              durationMs: Date.now() - stepStart,
            });
          } catch (stepErr) {
            const msg = stepErr instanceof Error ? stepErr.message : 'Step execution failed';
            if (stepErr instanceof UrlValidationError || /ERR_CONNECTION_REFUSED|net::ERR_/i.test(msg)) {
              finalStatus = 'BLOCKED';
            } else {
              finalStatus = 'FAILED';
            }
            failureReason = msg;
            executedSteps.push({
              index: i,
              action: step.action,
              target: step.target,
              value: loggedValue,
              status: 'FAILED',
              durationMs: Date.now() - stepStart,
              detail: msg,
            });
            break;
          }
        }

        // Determine final status if loop completed without an explicit break
        if (!failureReason) {
          const uncaughtError = consoleErrors.find((e) => e.startsWith('Uncaught pageerror:'));
          if (uncaughtError) {
            finalStatus = 'FAILED';
            failureReason = `Unhandled runtime error occurred during test execution: ${uncaughtError}`;
          } else if (hasVerifiedAssertion) {
            finalStatus = 'PASSED';
            actualResult = `All ${executedSteps.length} step(s) executed and expected assertions were verified.`;
          } else {
            finalStatus = 'INCONCLUSIVE';
            actualResult =
              'Steps completed without errors, but no explicit assertion step (assertVisible, assertText, assertUrl) was present to verify the outcome.';
            failureReason = 'Insufficient assertion evidence to confirm expected outcome.';
          }
        } else {
          actualResult = failureReason;
        }

        // Capture screenshot when test fails or is blocked with an open page
        if (finalStatus === 'FAILED' || finalStatus === 'BLOCKED') {
          try {
            const png = await page.screenshot({ fullPage: true });
            const relPath = `runs/${testRun.id}/${tc.externalId}-${Date.now()}.png`;
            screenshotPath = await artifactStorage.saveScreenshot(relPath, png);
          } catch {
            screenshotPath = null;
          }
        }
      } catch (outerErr) {
        const msg = outerErr instanceof Error ? outerErr.message : 'Execution blocked';
        finalStatus = 'BLOCKED';
        failureReason = msg;
        actualResult = msg;
      } finally {
        await context.close().catch(() => {});
      }

      if (finalStatus === 'PASSED') passedTests += 1;
      else if (finalStatus === 'FAILED') failedTests += 1;
      else if (finalStatus === 'BLOCKED') blockedTests += 1;
      else inconclusiveTests += 1;

      const savedResult = await prisma.testResult.create({
        data: {
          testRunId: testRun.id,
          testCaseId: tc.id,
          status: finalStatus,
          actualResult,
          failureReason,
          executionDuration: Date.now() - tcStart,
          screenshotPath,
          executedSteps: executedSteps as unknown as object,
          consoleErrors: consoleErrors as unknown as object,
          networkErrors: networkErrors as unknown as object,
        },
      });

      if (finalStatus === 'FAILED' && failureReason) {
        await createEvidenceBackedBugReport({
          testResultId: savedResult.id,
          testCaseTitle: tc.title,
          testCasePriority: tc.priority,
          affectedPage: tc.pageUrl,
          expectedResult: tc.expectedResult,
          actualResult,
          failureReason,
          executedSteps,
          consoleErrors,
          networkErrors,
        });
      }
    }

    const updatedRun = await prisma.testRun.update({
      where: { id: testRun.id },
      data: {
        status: 'COMPLETED',
        passedTests,
        failedTests,
        blockedTests,
        inconclusiveTests,
        completedAt: new Date(),
      },
      include: {
        project: { select: { id: true, name: true, websiteUrl: true } },
      },
    });

    return updatedRun;
  } catch (err) {
    await prisma.testRun.update({
      where: { id: testRun.id },
      data: {
        status: 'FAILED',
        passedTests,
        failedTests,
        blockedTests,
        inconclusiveTests,
        completedAt: new Date(),
      },
    });
    throw err;
  } finally {
    await browser?.close().catch(() => {});
  }
}
