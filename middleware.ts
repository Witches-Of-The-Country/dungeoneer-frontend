import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

function base64UrlToUint8Array(base64Url: string): Uint8Array<ArrayBuffer> {
  const normalized = base64Url.replace(/-/g, '+').replace(/_/g, '/');
  const padded = normalized.padEnd(normalized.length + ((4 - (normalized.length % 4)) % 4), '=');
  const binary = atob(padded);
  const bytes = new Uint8Array(new ArrayBuffer(binary.length));
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function decodeBase64UrlUtf8(base64Url: string): string {
  return new TextDecoder().decode(base64UrlToUint8Array(base64Url));
}

async function verifyHs256Signature(
  headerB64: string,
  payloadB64: string,
  signatureB64: string,
  secret: string
): Promise<boolean> {
  const header = JSON.parse(decodeBase64UrlUtf8(headerB64));
  if (header?.alg !== 'HS256') {
    return false;
  }
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['verify']
  );
  const signingInput = encoder.encode(`${headerB64}.${payloadB64}`);
  const signatureBytes = base64UrlToUint8Array(signatureB64);
  return crypto.subtle.verify('HMAC', key, signatureBytes, signingInput as BufferSource);
}

export async function isJwtValidAndNotExpired(token: string | undefined): Promise<boolean> {
  if (!token) return false;
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return false;
    const payload = JSON.parse(decodeBase64UrlUtf8(parts[1]));
    if (typeof payload.exp === 'number' && payload.exp * 1000 <= Date.now()) {
      return false;
    }
    const secret = process.env.JWT_SECRET;
    if (secret && secret.trim().length > 0) {
      return await verifyHs256Signature(parts[0], parts[1], parts[2], secret);
    }
    return true;
  } catch {
    return false;
  }
}

export async function middleware(request: NextRequest) {
  const authCookie = request.cookies.get('dungeoneer_auth_token')?.value;
  const fallbackCookie = request.cookies.get('dungeoneer_token')?.value;
  const hasValidToken =
    (await isJwtValidAndNotExpired(authCookie)) ||
    (await isJwtValidAndNotExpired(fallbackCookie));

  const pathname = request.nextUrl.pathname;
  const isProtected =
    pathname.startsWith('/characters') ||
    pathname.startsWith('/profile') ||
    pathname.startsWith('/taverns');

  if (isProtected && !hasValidToken) {
    const loginUrl = new URL('/login', request.url);
    loginUrl.searchParams.set('redirect', pathname);
    const response = NextResponse.redirect(loginUrl);
    response.cookies.delete('dungeoneer_auth_token');
    response.cookies.delete('dungeoneer_token');
    return response;
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/characters/:path*', '/profile/:path*', '/taverns', '/taverns/:path*'],
};
