import { chromium, type Browser, type BrowserContext, type Page } from 'playwright';
import { prisma } from '../db/prisma.js';
import { env } from '../config/env.js';
import { assertSafeSameOriginUrl, validateTargetUrl } from '../security/urlGuard.js';

export interface DiscoveredElement {
  kind: 'button' | 'link' | 'input' | 'select' | 'textarea';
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

const SKIP_PATH_PATTERN = /(\/logout|\/signout|\/sign-out|\/delete|\/destroy|\/checkout|\/payment|\/pay)/i;

function normalizeSameOriginLink(rawHref: string, currentUrl: string, rootOrigin: string): string | null {
  const trimmed = rawHref.trim();
  if (
    !trimmed ||
    trimmed.startsWith('#') ||
    trimmed.startsWith('javascript:') ||
    trimmed.startsWith('mailto:') ||
    trimmed.startsWith('tel:')
  ) {
    return null;
  }
  try {
    const resolved = new URL(trimmed, currentUrl);
    if (resolved.origin !== rootOrigin) return null;
    resolved.hash = '';
    if (SKIP_PATH_PATTERN.test(resolved.pathname)) return null;
    return resolved.toString();
  } catch {
    return null;
  }
}

async function extractPageStructure(page: Page, statusCode: number | null, rootOrigin: string): Promise<{
  pageData: DiscoveredPage;
  candidateLinks: string[];
}> {
  const currentUrl = page.url();
  const parsedCurrent = new URL(currentUrl);
  const title = await page.title().catch(() => '');

  const raw = await page.evaluate(`(() => {
    function isVisible(el) {
      const style = window.getComputedStyle(el);
      if (style.display === 'none' || style.visibility === 'hidden' || style.opacity === '0') {
        return false;
      }
      const rect = el.getBoundingClientRect();
      return rect.width > 0 && rect.height > 0;
    }

    const headings = Array.from(document.querySelectorAll('h1, h2, h3'))
      .filter(isVisible)
      .map((el) => (el.textContent || '').replace(/\\s+/g, ' ').trim())
      .filter(Boolean)
      .slice(0, 20);

    const bodyText = (document.body?.innerText || '').replace(/\\s+/g, ' ').trim().slice(0, 1200);

    const buttons = Array.from(
      document.querySelectorAll('button, input[type="submit"], input[type="button"], [role="button"]')
    )
      .filter(isVisible)
      .slice(0, 40)
      .map((el) => {
        const ariaLabel = el.getAttribute('aria-label')?.trim() || '';
        const text = (el.innerText || el.value || '').replace(/\\s+/g, ' ').trim();
        const name = ariaLabel || text;
        return {
          name: name.slice(0, 120),
          text: text.slice(0, 120),
          role: el.getAttribute('role') || 'button',
          testId: el.getAttribute('data-testid') || '',
        };
      })
      .filter((b) => b.name.length > 0);

    const links = Array.from(document.querySelectorAll('a[href]'))
      .filter(isVisible)
      .slice(0, 50)
      .map((anchor) => {
        const text = (anchor.innerText || anchor.getAttribute('aria-label') || '')
          .replace(/\\s+/g, ' ')
          .trim();
        return {
          href: anchor.getAttribute('href') || '',
          text: text.slice(0, 120),
        };
      });

    const inputs = Array.from(document.querySelectorAll('input, textarea, select'))
      .filter((el) => {
        const type = (el.getAttribute('type') || '').toLowerCase();
        if (type === 'hidden' || type === 'submit' || type === 'button') return false;
        return isVisible(el);
      })
      .slice(0, 40)
      .map((el) => {
        const tag = el.tagName.toLowerCase();
        const id = el.getAttribute('id');
        let labelText = el.getAttribute('aria-label')?.trim() || '';
        if (!labelText && id) {
          const explicitLabel = document.querySelector('label[for="' + CSS.escape(id) + '"]');
          if (explicitLabel) {
            labelText = (explicitLabel.textContent || '').replace(/\\s+/g, ' ').trim();
          }
        }
        if (!labelText) {
          const parentLabel = el.closest('label');
          if (parentLabel) {
            labelText = (parentLabel.textContent || '').replace(/\\s+/g, ' ').trim();
          }
        }
        const placeholder = el.getAttribute('placeholder')?.trim() || '';
        const nameAttr = el.getAttribute('name')?.trim() || '';
        const inputType =
          tag === 'input' ? (el.getAttribute('type') || 'text').toLowerCase() : tag;

        return {
          tag,
          label: labelText.slice(0, 120),
          placeholder: placeholder.slice(0, 120),
          nameAttr: nameAttr.slice(0, 120),
          inputType,
        };
      });

    const formsCount = document.querySelectorAll('form').length;
    return { headings, bodyText, buttons, links, inputs, formsCount };
  })()`) as {
    headings: string[];
    bodyText: string;
    buttons: Array<{ name: string; text: string; role: string; testId: string }>;
    links: Array<{ href: string; text: string }>;
    inputs: Array<{ tag: string; label: string; placeholder: string; nameAttr: string; inputType: string }>;
    formsCount: number;
  };

  const mappedButtons: DiscoveredElement[] = raw.buttons.map((b) => ({
    kind: 'button',
    role: 'button',
    name: b.name,
    text: b.text,
    locatorStrategy: b.testId ? 'getByTestId' : 'getByRole',
    locatorValue: b.testId ? b.testId : `button[name="${b.name}"]`,
  }));

  const candidateLinks: string[] = [];
  const mappedLinks: DiscoveredElement[] = raw.links.map((l) => {
    const normalized = normalizeSameOriginLink(l.href, currentUrl, rootOrigin);
    if (normalized) {
      candidateLinks.push(normalized);
    }
    const label = l.text || l.href;
    return {
      kind: 'link',
      role: 'link',
      name: label,
      text: l.text,
      href: l.href,
      locatorStrategy: l.text ? 'getByRole' : 'getByText',
      locatorValue: l.text ? `link[name="${l.text}"]` : l.href,
    };
  });

  const mappedInputs: DiscoveredElement[] = raw.inputs.map((inp) => {
    const kind =
      inp.tag === 'select' ? 'select' : inp.tag === 'textarea' ? 'textarea' : 'input';
    let locatorStrategy = 'getByLabel';
    let locatorValue = inp.label || inp.placeholder || inp.nameAttr || inp.inputType;
    if (!inp.label && inp.placeholder) {
      locatorStrategy = 'getByPlaceholder';
      locatorValue = inp.placeholder;
    } else if (!inp.label && !inp.placeholder && inp.nameAttr) {
      locatorStrategy = 'locator';
      locatorValue = `[name="${inp.nameAttr}"]`;
    }

    return {
      kind,
      label: inp.label || undefined,
      placeholder: inp.placeholder || undefined,
      name: inp.nameAttr || undefined,
      inputType: inp.inputType,
      locatorStrategy,
      locatorValue,
    };
  });

  return {
    pageData: {
      url: currentUrl,
      path: parsedCurrent.pathname + parsedCurrent.search,
      title,
      statusCode,
      headings: raw.headings,
      textSnippet: raw.bodyText,
      buttons: mappedButtons,
      links: mappedLinks,
      inputs: mappedInputs,
      formsCount: raw.formsCount,
      interactiveCount: mappedButtons.length + mappedLinks.length + mappedInputs.length,
    },
    candidateLinks: Array.from(new Set(candidateLinks)),
  };
}

export async function exploreProjectWebsite(projectId: string) {
  const project = await prisma.project.findUnique({ where: { id: projectId } });
  if (!project) {
    throw new Error('Project not found');
  }

  const rootUrl = await validateTargetUrl(project.websiteUrl);
  const authorisedOrigin = rootUrl.origin;

  let browser: Browser | null = null;
  let context: BrowserContext | null = null;

  const visited = new Set<string>();
  const queue: string[] = [rootUrl.toString()];
  const discoveredPages: DiscoveredPage[] = [];

  try {
    browser = await chromium.launch({ headless: env.PLAYWRIGHT_HEADLESS });
    context = await browser.newContext({
      viewport: { width: 1280, height: 800 },
      ignoreHTTPSErrors: false,
    });

    // Enforce origin boundary on navigation/subresource requests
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
        // Block any cross-origin document navigation; allow static CDNs only if not local/private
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
    page.setDefaultTimeout(env.EXPLORATION_TIMEOUT_MS);

    while (queue.length > 0 && discoveredPages.length < env.EXPLORATION_MAX_PAGES) {
      const target = queue.shift()!;
      const normalizedTarget = new URL(target);
      normalizedTarget.hash = '';
      const canonical = normalizedTarget.toString();

      if (visited.has(canonical)) continue;
      visited.add(canonical);

      await assertSafeSameOriginUrl(canonical, authorisedOrigin);

      const response = await page.goto(canonical, {
        waitUntil: 'domcontentloaded',
        timeout: env.EXPLORATION_TIMEOUT_MS,
      });

      // Validate redirect destination
      await assertSafeSameOriginUrl(page.url(), authorisedOrigin);

      await page.waitForLoadState('networkidle', { timeout: 3000 }).catch(() => {});

      const { pageData, candidateLinks } = await extractPageStructure(
        page,
        response?.status() ?? null,
        authorisedOrigin
      );

      discoveredPages.push(pageData);

      for (const nextLink of candidateLinks) {
        if (!visited.has(nextLink) && !queue.includes(nextLink)) {
          queue.push(nextLink);
        }
      }
    }

    const summary = {
      pagesVisited: discoveredPages.length,
      totalButtons: discoveredPages.reduce((sum, p) => sum + p.buttons.length, 0),
      totalLinks: discoveredPages.reduce((sum, p) => sum + p.links.length, 0),
      totalInputs: discoveredPages.reduce((sum, p) => sum + p.inputs.length, 0),
      totalForms: discoveredPages.reduce((sum, p) => sum + p.formsCount, 0),
    };

    return prisma.explorationRun.create({
      data: {
        projectId: project.id,
        status: 'COMPLETED',
        rootUrl: rootUrl.toString(),
        pages: discoveredPages as unknown as object,
        summary,
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Website exploration failed';
    await prisma.explorationRun.create({
      data: {
        projectId: project.id,
        status: 'FAILED',
        rootUrl: rootUrl.toString(),
        pages: discoveredPages as unknown as object,
        summary: {
          pagesVisited: discoveredPages.length,
          totalButtons: 0,
          totalLinks: 0,
          totalInputs: 0,
          totalForms: 0,
        },
        errorMessage: message,
      },
    });
    throw err;
  } finally {
    await context?.close().catch(() => {});
    await browser?.close().catch(() => {});
  }
}

export async function getLatestExploration(projectId: string) {
  return prisma.explorationRun.findFirst({
    where: { projectId },
    orderBy: { createdAt: 'desc' },
  });
}
