import { describe, expect, it } from 'vitest';
import crypto from 'node:crypto';
import { sha256Hex, timingSafeEqual, verifyPassword } from '../functions/_lib/crypto';

describe('Cloudflare Workers Web Crypto auth helpers', () => {
  it('verifies PBKDF2-SHA256 password hashes with optional pepper', async () => {
    const password = 'SuperSecurePassword!2026';
    const pepper = 'test-pepper';
    const salt = crypto.randomBytes(16);
    const derived = crypto.pbkdf2Sync(`${password}${pepper}`, salt, 100_000, 32, 'sha256');
    const storedHash = `pbkdf2_sha256$100000$${salt.toString('hex')}$${derived.toString('hex')}`;

    expect(await verifyPassword(password, storedHash, pepper)).toBe(true);
    expect(await verifyPassword('WrongPassword', storedHash, pepper)).toBe(false);
    expect(await verifyPassword(password, storedHash, 'wrong-pepper')).toBe(false);
  });

  it('rejects malformed password hashes', async () => {
    expect(await verifyPassword('anything', 'plaintext')).toBe(false);
    expect(await verifyPassword('anything', 'pbkdf2_sha256$10$abcd$efgh')).toBe(false);
  });

  it('computes consistent SHA-256 hex digests and timing-safe equality', async () => {
    const h1 = await sha256Hex('session-token-123');
    const h2 = await sha256Hex('session-token-123');
    expect(h1).toBe(h2);
    expect(h1).toHaveLength(64);

    const a = new Uint8Array([1, 2, 3]);
    const b = new Uint8Array([1, 2, 3]);
    const c = new Uint8Array([1, 2, 4]);
    expect(timingSafeEqual(a, b)).toBe(true);
    expect(timingSafeEqual(a, c)).toBe(false);
  });
});
