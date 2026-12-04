import { describe, it, expect, afterEach } from 'vitest';
import { NextRequest } from 'next/server';
import { middleware, isJwtValidAndNotExpired } from '../middleware';

function toBase64Url(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let binary = '';
  for (const b of bytes) {
    binary += String.fromCharCode(b);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function makeJwt(payload: Record<string, unknown>): string {
  const header = toBase64Url(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const body = toBase64Url(JSON.stringify(payload));
  return `${header}.${body}.sig`;
}

async function makeSignedJwt(payload: Record<string, unknown>, secret: string): Promise<string> {
  const header = toBase64Url(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const body = toBase64Url(JSON.stringify(payload));
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sigBuf = await crypto.subtle.sign('HMAC', key, encoder.encode(`${header}.${body}`));
  const sigBytes = new Uint8Array(sigBuf);
  let binary = '';
  for (const b of sigBytes) {
    binary += String.fromCharCode(b);
  }
  const sig = btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  return `${header}.${body}.${sig}`;
}

describe('Next.js Edge Middleware Auth & Cookie Resilience', () => {
  const originalSecret = process.env.JWT_SECRET;

  afterEach(() => {
    if (originalSecret === undefined) {
      delete process.env.JWT_SECRET;
    } else {
      process.env.JWT_SECRET = originalSecret;
    }
  });

  it('TE-01: decodes unpadded base64url JWT with UTF-8 characters', async () => {
    delete process.env.JWT_SECRET;
    const futureExp = Math.floor(Date.now() / 1000) + 3600;
    const token = makeJwt({ sub: 'u-1', nickname: 'Guardião Élfico', exp: futureExp });
    expect(await isJwtValidAndNotExpired(token)).toBe(true);
  });

  it('TR-02: allows /characters when legacy dungeoneer_auth_token is expired but dungeoneer_token is valid', async () => {
    delete process.env.JWT_SECRET;
    const pastExp = Math.floor(Date.now() / 1000) - 3600;
    const futureExp = Math.floor(Date.now() / 1000) + 3600;
    const staleToken = makeJwt({ sub: 'u-1', exp: pastExp });
    const freshToken = makeJwt({ sub: 'u-1', exp: futureExp });

    const req = new NextRequest('http://localhost:3000/characters', {
      headers: {
        cookie: `dungeoneer_auth_token=${staleToken}; dungeoneer_token=${freshToken}`,
      },
    });

    const res = await middleware(req);
    expect(res.status).toBe(200);
    expect(res.headers.get('location')).toBeNull();
  });

  it('redirects to /login?redirect=/characters when both cookies are expired or missing', async () => {
    delete process.env.JWT_SECRET;
    const pastExp = Math.floor(Date.now() / 1000) - 3600;
    const staleToken = makeJwt({ sub: 'u-1', exp: pastExp });

    const req = new NextRequest('http://localhost:3000/characters', {
      headers: {
        cookie: `dungeoneer_auth_token=${staleToken}`,
      },
    });

    const res = await middleware(req);
    expect(res.status).toBe(307);
    expect(res.headers.get('location')).toBe('http://localhost:3000/login?redirect=%2Fcharacters');
  });

  it('TE-02: rejects forged JWT with future exp when JWT_SECRET is configured and accepts validly signed JWT', async () => {
    const secret = '0123456789012345678901234567890123456789';
    process.env.JWT_SECRET = secret;
    const futureExp = Math.floor(Date.now() / 1000) + 3600;

    const forgedToken = makeJwt({ sub: 'u-forged', exp: futureExp });
    const forgedReq = new NextRequest('http://localhost:3000/characters', {
      headers: { cookie: `dungeoneer_auth_token=${forgedToken}` },
    });
    const forgedRes = await middleware(forgedReq);
    expect(forgedRes.status).toBe(307);
    expect(forgedRes.headers.get('location')).toContain('/login');

    const validToken = await makeSignedJwt({ sub: 'u-valid', exp: futureExp }, secret);
    const validReq = new NextRequest('http://localhost:3000/characters', {
      headers: { cookie: `dungeoneer_auth_token=${validToken}` },
    });
    const validRes = await middleware(validReq);
    expect(validRes.status).toBe(200);
  });
});
