/* eslint-disable @typescript-eslint/no-require-imports */
'use strict';

const http = require('node:http');

const INSTALLED_SYMBOL = Symbol.for('dungeoneer.httpLoggerInstalled');

/**
 * Removes CR/LF control characters to prevent log injection.
 * @param {unknown} value
 * @returns {string}
 */
function stripControlChars(value) {
  return String(value ?? '').replace(/[\r\n]/g, '');
}

/**
 * Extracts and sanitizes the URL pathname, stripping query strings and control characters.
 * Falls back to '/' on malformed URLs so logger errors never disrupt requests.
 * @param {unknown} rawUrl
 * @returns {string}
 */
function sanitizePath(rawUrl) {
  if (typeof rawUrl !== 'string' || rawUrl.length === 0) {
    return '/';
  }

  try {
    const parsed = new URL(rawUrl, 'http://localhost');
    const pathname = stripControlChars(parsed.pathname || '/');
    return pathname.startsWith('/') ? pathname : `/${pathname}`;
  } catch {
    return '/';
  }
}

/**
 * Determines whether a request path should be logged.
 * Skips noisy Next.js static assets and favicon unless LOG_STATIC_ASSETS=true.
 * @param {string} pathname
 * @param {boolean} [logStaticAssets]
 * @returns {boolean}
 */
function shouldLogPath(pathname, logStaticAssets = process.env.LOG_STATIC_ASSETS === 'true') {
  if (logStaticAssets) {
    return true;
  }

  if (
    pathname.startsWith('/_next/static/') ||
    pathname.startsWith('/_next/image/') ||
    pathname === '/_next/image' ||
    pathname === '/favicon.ico'
  ) {
    return false;
  }

  return true;
}

/**
 * Formats a single-line structured HTTP access log entry.
 * @param {string} method
 * @param {string} pathname
 * @param {number} statusCode
 * @param {number} durationMs
 * @param {Date} [now]
 * @returns {string}
 */
function formatLogLine(method, pathname, statusCode, durationMs, now = new Date()) {
  const timestamp = now instanceof Date ? now.toISOString() : new Date(now).toISOString();
  const safeMethod = stripControlChars(method || 'GET').toUpperCase();
  const safePath = stripControlChars(pathname || '/');
  const safeStatus = Number.isFinite(statusCode) ? statusCode : 0;
  const safeDuration = Number.isFinite(durationMs) ? Math.max(0, Math.round(durationMs)) : 0;

  return `[${timestamp}] ${safeMethod} ${safePath} ${safeStatus} ${safeDuration}ms`;
}

/**
 * Idempotently hooks http.Server.prototype.emit to log completed HTTP requests to stdout.
 * @param {typeof import('node:http')} [httpModule]
 * @param {{ logStaticAssets?: boolean, write?: (line: string) => void }} [options]
 * @returns {boolean} true if installed, false if already installed or invalid module
 */
function installHttpLogger(httpModule = http, options = {}) {
  if (
    !httpModule ||
    !httpModule.Server ||
    !httpModule.Server.prototype ||
    typeof httpModule.Server.prototype.emit !== 'function'
  ) {
    return false;
  }

  const originalEmit = httpModule.Server.prototype.emit;
  if (originalEmit[INSTALLED_SYMBOL]) {
    return false;
  }

  function wrappedEmit(event, req, res, ...args) {
    if (event === 'request' && req && res && typeof res.once === 'function') {
      const logStaticAssets =
        typeof options.logStaticAssets === 'boolean'
          ? options.logStaticAssets
          : process.env.LOG_STATIC_ASSETS === 'true';
      if (!logStaticAssets && typeof req.url === 'string' && req.url.startsWith('/_next/static/')) {
        return originalEmit.call(this, event, req, res, ...args);
      }
      const pathname = sanitizePath(req.url);

      if (shouldLogPath(pathname, logStaticAssets)) {
        const startNs = process.hrtime.bigint();
        const method = req.method || 'GET';
        const write = options.write || ((line) => process.stdout.write(`${line}\n`));

        res.once('finish', () => {
          try {
            const elapsedNs = process.hrtime.bigint() - startNs;
            const durationMs = Number(elapsedNs) / 1e6;
            const line = formatLogLine(method, pathname, res.statusCode, durationMs);
            write(line);
          } catch {
            // Never allow logging failures to crash the server
          }
        });
      }
    }

    return originalEmit.call(this, event, req, res, ...args);
  }

  wrappedEmit[INSTALLED_SYMBOL] = true;
  httpModule.Server.prototype.emit = wrappedEmit;
  return true;
}

if (
  process.env.NODE_ENV === 'production' &&
  process.env.DISABLE_REQUEST_LOGS !== 'true'
) {
  installHttpLogger(http);
}

module.exports = {
  INSTALLED_SYMBOL,
  stripControlChars,
  sanitizePath,
  shouldLogPath,
  formatLogLine,
  installHttpLogger,
};
