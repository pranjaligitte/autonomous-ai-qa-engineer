import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  isPrivateIp,
  validateTargetUrl,
  UrlValidationError,
} from '../src/security/urlGuard.js';

describe('URL & SSRF Guard', () => {
  it('identifies private and reserved IPv4 addresses', () => {
    assert.equal(isPrivateIp('127.0.0.1'), true);
    assert.equal(isPrivateIp('10.0.0.5'), true);
    assert.equal(isPrivateIp('172.16.0.1'), true);
    assert.equal(isPrivateIp('192.168.1.10'), true);
    assert.equal(isPrivateIp('169.254.169.254'), true);
    assert.equal(isPrivateIp('8.8.8.8'), false);
  });

  it('blocks non-http protocols and embedded credentials', async () => {
    await assert.rejects(
      () => validateTargetUrl('file:///etc/passwd'),
      UrlValidationError
    );
    await assert.rejects(
      () => validateTargetUrl('https://user:pass@example.com'),
      UrlValidationError
    );
  });

  it('blocks cloud metadata endpoints and private IPs', async () => {
    await assert.rejects(
      () => validateTargetUrl('http://169.254.169.254/latest/meta-data/'),
      UrlValidationError
    );
    await assert.rejects(
      () => validateTargetUrl('http://metadata.google.internal/computeMetadata/v1/'),
      UrlValidationError
    );
    await assert.rejects(
      () => validateTargetUrl('http://10.1.2.3/admin'),
      UrlValidationError
    );
  });
});
