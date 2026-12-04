import { describe, it, expect } from 'vitest';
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

describe('Next.js Edge Middleware Auth & Cookie Resilience', () => {
  it('TE-01: decodes unpadded base64url JWT with UTF-8 characters', () => {
    const futureExp = Math.floor(Date.now() / 1000) + 3600;
    const token = makeJwt({ sub: 'u-1', nickname: 'Guardião Élfico', exp: futureExp });
    expect(isJwtValidAndNotExpired(token)).toBe(true);
  });

  it('TR-02: allows /characters when legacy dungeoneer_auth_token is expired but dungeoneer_token is valid', () => {
    const pastExp = Math.floor(Date.now() / 1000) - 3600;
    const futureExp = Math.floor(Date.now() / 1000) + 3600;
    const staleToken = makeJwt({ sub: 'u-1', exp: pastExp });
    const freshToken = makeJwt({ sub: 'u-1', exp: futureExp });

    const req = new NextRequest('http://localhost:3000/characters', {
      headers: {
        cookie: `dungeoneer_auth_token=${staleToken}; dungeoneer_token=${freshToken}`,
      },
    });

    const res = middleware(req);
    expect(res.status).toBe(200);
    expect(res.headers.get('location')).toBeNull();
  });

  it('redirects to /login?redirect=/characters when both cookies are expired or missing', () => {
    const pastExp = Math.floor(Date.now() / 1000) - 3600;
    const staleToken = makeJwt({ sub: 'u-1', exp: pastExp });

    const req = new NextRequest('http://localhost:3000/characters', {
      headers: {
        cookie: `dungeoneer_auth_token=${staleToken}`,
      },
    });

    const res = middleware(req);
    expect(res.status).toBe(307);
    expect(res.headers.get('location')).toBe('http://localhost:3000/login?redirect=%2Fcharacters');
  });
});
