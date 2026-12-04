import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

function decodeBase64UrlUtf8(base64Url: string): string {
  const normalized = base64Url.replace(/-/g, '+').replace(/_/g, '/');
  const padded = normalized.padEnd(normalized.length + ((4 - (normalized.length % 4)) % 4), '=');
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

export function isJwtValidAndNotExpired(token: string | undefined): boolean {
  if (!token) return false;
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return false;
    const jsonStr = decodeBase64UrlUtf8(parts[1]);
    const payload = JSON.parse(jsonStr);
    if (typeof payload.exp === 'number' && payload.exp * 1000 <= Date.now()) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

export function middleware(request: NextRequest) {
  const authCookie = request.cookies.get('dungeoneer_auth_token')?.value;
  const fallbackCookie = request.cookies.get('dungeoneer_token')?.value;
  const hasValidToken =
    isJwtValidAndNotExpired(authCookie) || isJwtValidAndNotExpired(fallbackCookie);

  const pathname = request.nextUrl.pathname;
  const isProtected =
    pathname.startsWith('/characters') ||
    pathname.startsWith('/profile') ||
    pathname.startsWith('/taverns');

  if (isProtected && !hasValidToken) {
    const loginUrl = new URL('/login', request.url);
    loginUrl.searchParams.set('redirect', pathname);
    const response = NextResponse.redirect(loginUrl);
    // Clear malformed or expired cookies to avoid state desync with client
    response.cookies.delete('dungeoneer_auth_token');
    response.cookies.delete('dungeoneer_token');
    return response;
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/characters/:path*', '/profile/:path*', '/taverns', '/taverns/:path*'],
};
