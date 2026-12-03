// @vitest-environment node
import { EventEmitter } from 'node:events';
import { createRequire } from 'node:module';
import { describe, expect, it, vi } from 'vitest';

const require = createRequire(import.meta.url);

interface HttpLoggerModule {
  INSTALLED_SYMBOL: symbol;
  stripControlChars: (value: unknown) => string;
  sanitizePath: (rawUrl: unknown) => string;
  shouldLogPath: (pathname: string, logStaticAssets?: boolean) => boolean;
  formatLogLine: (
    method: string,
    pathname: string,
    statusCode: number,
    durationMs: number,
    now?: Date,
  ) => string;
  installHttpLogger: (
    httpModule?: { Server: { prototype: { emit: (...args: unknown[]) => boolean } } },
    options?: { logStaticAssets?: boolean; write?: (line: string) => void },
  ) => boolean;
}

const httpLogger = require('../scripts/http-logger.cjs') as HttpLoggerModule;

describe('http-logger.cjs', () => {
  it('formats a single-line structured log entry (TR-01)', () => {
    const fixedDate = new Date('2026-12-03T21:55:00.000Z');
    const line = httpLogger.formatLogLine('get', '/characters', 200, 12.4, fixedDate);

    expect(line).toBe('[2026-12-03T21:55:00.000Z] GET /characters 200 12ms');
  });

  it('strips query parameters from URLs to avoid leaking tokens (TR-02)', () => {
    expect(httpLogger.sanitizePath('/login?redirect=/characters&token=secret123')).toBe('/login');
    expect(httpLogger.sanitizePath('http://localhost:3000/characters?page=2&secret=abc')).toBe(
      '/characters',
    );
  });

  it('falls back safely to "/" on malformed or empty URLs', () => {
    expect(httpLogger.sanitizePath('')).toBe('/');
    expect(httpLogger.sanitizePath(undefined)).toBe('/');
    expect(httpLogger.sanitizePath('http://[::1')).toBe('/');
  });

  it('strips CR/LF log-injection characters from paths and methods (TE-02)', () => {
    expect(httpLogger.sanitizePath('/login\r\n[FAKE] POST /admin 200')).not.toMatch(/[\r\n]/);

    const line = httpLogger.formatLogLine(
      'GET\r\nX-Injected',
      '/characters\r\nFAKE',
      200,
      5,
      new Date('2026-12-03T21:55:00.000Z'),
    );

    expect(line).not.toMatch(/[\r\n]/);
    expect(line).toBe('[2026-12-03T21:55:00.000Z] GETX-INJECTED /charactersFAKE 200 5ms');
  });

  it('skips static assets by default and logs them when LOG_STATIC_ASSETS=true (TE-01)', () => {
    expect(httpLogger.shouldLogPath('/_next/static/chunks/main.js', false)).toBe(false);
    expect(httpLogger.shouldLogPath('/_next/image', false)).toBe(false);
    expect(httpLogger.shouldLogPath('/_next/image/logo.png', false)).toBe(false);
    expect(httpLogger.shouldLogPath('/favicon.ico', false)).toBe(false);
    expect(httpLogger.shouldLogPath('/characters', false)).toBe(true);

    expect(httpLogger.shouldLogPath('/_next/static/chunks/main.js', true)).toBe(true);
    expect(httpLogger.shouldLogPath('/favicon.ico', true)).toBe(true);
  });

  it('logs simulated HTTP requests on res finish and guards against double installation', () => {
    class FakeServer extends EventEmitter {}
    const fakeHttp = { Server: FakeServer };
    const write = vi.fn();

    const firstInstall = httpLogger.installHttpLogger(fakeHttp, {
      logStaticAssets: false,
      write,
    });
    const secondInstall = httpLogger.installHttpLogger(fakeHttp, {
      logStaticAssets: false,
      write,
    });

    expect(firstInstall).toBe(true);
    expect(secondInstall).toBe(false);

    const server = new FakeServer();
    const res = new EventEmitter() as EventEmitter & { statusCode: number };
    res.statusCode = 200;

    server.emit('request', { method: 'GET', url: '/login?token=secret123' }, res);
    expect(write).not.toHaveBeenCalled();

    res.emit('finish');
    expect(write).toHaveBeenCalledTimes(1);
    expect(write.mock.calls[0][0]).toMatch(
      /^\[\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z\] GET \/login 200 \d+ms$/,
    );

    // Static asset should be skipped when logStaticAssets is false
    const staticRes = new EventEmitter() as EventEmitter & { statusCode: number };
    staticRes.statusCode = 200;
    server.emit('request', { method: 'GET', url: '/_next/static/chunk.js' }, staticRes);
    staticRes.emit('finish');
    expect(write).toHaveBeenCalledTimes(1);
  });
});
