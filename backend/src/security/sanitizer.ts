const SENSITIVE_KEY_PATTERN = /(password|passwd|secret|token|apiKey|api_key|authorization|cookie)/i;

export function redactSensitiveText(input: string): string {
  return input
    .replace(/(Bearer\s+)[A-Za-z0-9._-]+/gi, '$1[REDACTED]')
    .replace(/(AIza[0-9A-Za-z_-]{20,})/g, '[REDACTED_API_KEY]')
    .replace(/("?(?:password|passwd|secret|token|apiKey)"?\s*:\s*)"[^"]*"/gi, '$1"[REDACTED]"');
}

export function sanitizeStepValue(action: string, target: string, value?: string): string | undefined {
  if (value === undefined) return undefined;
  if (action === 'fill' && SENSITIVE_KEY_PATTERN.test(target)) {
    return '[REDACTED]';
  }
  return value;
}
