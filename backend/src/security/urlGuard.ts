import dns from 'node:dns/promises';
import net from 'node:net';
import { env } from '../config/env.js';

export class UrlValidationError extends Error {
  public readonly statusCode: number;
  constructor(message: string, statusCode = 400) {
    super(message);
    this.name = 'UrlValidationError';
    this.statusCode = statusCode;
  }
}

const METADATA_HOSTNAMES = new Set([
  'metadata.google.internal',
  'metadata',
  'instance-data',
  '169.254.169.254',
  'fd00:ec2::254',
]);

const LOCAL_HOSTNAMES = new Set(['localhost', 'localhost.localdomain', '0.0.0.0']);

function isPrivateOrReservedIpv4(ip: string): boolean {
  const parts = ip.split('.').map(Number);
  if (parts.length !== 4 || parts.some((p) => Number.isNaN(p) || p < 0 || p > 255)) {
    return true;
  }
  const [a, b] = parts;
  // 0.0.0.0/8, 10.0.0.0/8, 127.0.0.0/8 (loopback)
  if (a === 0 || a === 10 || a === 127) return true;
  // 169.254.0.0/16 (link-local & cloud metadata)
  if (a === 169 && b === 254) return true;
  // 172.16.0.0/12
  if (a === 172 && b >= 16 && b <= 31) return true;
  // 192.168.0.0/16
  if (a === 192 && b === 168) return true;
  // 100.64.0.0/10 (CGNAT)
  if (a === 100 && b >= 64 && b <= 127) return true;
  // Multicast / reserved >= 224.0.0.0
  if (a >= 224) return true;
  return false;
}

function isPrivateOrReservedIpv6(ip: string): boolean {
  const normalized = ip.toLowerCase();
  if (normalized === '::1' || normalized === '::') return true;
  if (normalized.startsWith('::ffff:')) {
    const mappedV4 = normalized.slice('::ffff:'.length);
    if (net.isIPv4(mappedV4)) return isPrivateOrReservedIpv4(mappedV4);
  }
  // fc00::/7 (unique local) and fe80::/10 (link-local) and ff00::/8 (multicast)
  if (normalized.startsWith('fc') || normalized.startsWith('fd')) return true;
  if (
    normalized.startsWith('fe8') ||
    normalized.startsWith('fe9') ||
    normalized.startsWith('fea') ||
    normalized.startsWith('feb')
  ) {
    return true;
  }
  if (normalized.startsWith('ff')) return true;
  return false;
}

export function isPrivateIp(ip: string): boolean {
  if (net.isIPv4(ip)) return isPrivateOrReservedIpv4(ip);
  if (net.isIPv6(ip)) return isPrivateOrReservedIpv6(ip);
  return true;
}

export function isAllowedLocalDemoOrigin(origin: string): boolean {
  if (!env.ALLOW_LOCAL_DEMO_TESTING) return false;
  return env.ALLOWED_LOCAL_ORIGINS_LIST.includes(origin);
}

/**
 * Validates that a URL uses http/https, has no embedded credentials,
 * is not a cloud metadata endpoint, and does not resolve to localhost/private IPs
 * (unless explicitly allowlisted as the local demo target).
 */
export async function validateTargetUrl(rawUrl: string): Promise<URL> {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    throw new UrlValidationError('Invalid URL format. Please provide a valid http:// or https:// URL.');
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new UrlValidationError('Only http:// and https:// protocols are allowed.');
  }

  if (parsed.username || parsed.password) {
    throw new UrlValidationError('Embedded credentials in URLs are not permitted.');
  }

  const hostname = parsed.hostname.toLowerCase();
  if (!hostname) {
    throw new UrlValidationError('URL hostname is required.');
  }

  if (METADATA_HOSTNAMES.has(hostname)) {
    throw new UrlValidationError('Cloud metadata endpoints are strictly blocked.');
  }

  // Allow explicitly configured local demo origin when enabled for local verification
  if (isAllowedLocalDemoOrigin(parsed.origin)) {
    return parsed;
  }

  if (LOCAL_HOSTNAMES.has(hostname) || hostname.endsWith('.local') || hostname.endsWith('.internal')) {
    throw new UrlValidationError(
      `Local or internal hostname "${hostname}" is blocked by security policy.`
    );
  }

  if (net.isIP(hostname) !== 0) {
    if (isPrivateIp(hostname)) {
      throw new UrlValidationError(`Private or reserved IP address "${hostname}" is blocked.`);
    }
    return parsed;
  }

  try {
    const records = await dns.lookup(hostname, { all: true });
    if (records.length === 0) {
      throw new UrlValidationError(`Unable to resolve hostname "${hostname}".`);
    }
    for (const record of records) {
      if (isPrivateIp(record.address)) {
        throw new UrlValidationError(
          `Hostname "${hostname}" resolves to a private or reserved IP address (${record.address}), which is blocked.`
        );
      }
    }
  } catch (err) {
    if (err instanceof UrlValidationError) throw err;
    throw new UrlValidationError(`DNS lookup failed for "${hostname}". Verify the domain is reachable.`);
  }

  return parsed;
}

/**
 * Ensures a navigated or redirected URL stays within the authorised target origin
 * and passes SSRF protections.
 */
export async function assertSafeSameOriginUrl(candidateUrl: string, authorisedOrigin: string): Promise<URL> {
  const validated = await validateTargetUrl(candidateUrl);
  if (validated.origin !== authorisedOrigin) {
    throw new UrlValidationError(
      `Cross-origin navigation/redirect to "${validated.origin}" blocked. Testing is restricted to "${authorisedOrigin}".`,
      403
    );
  }
  return validated;
}
