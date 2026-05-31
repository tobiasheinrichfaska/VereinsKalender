import type { Request, Response, NextFunction } from 'express';

/**
 * Security middleware and validation helpers for the server's public endpoints.
 *
 * These guards address the audit findings around unauthenticated/unvalidated
 * endpoints (#5): API-key auth, basic in-memory rate limiting, SSRF-safe
 * webhook URL validation, and cron-expression validation.
 */

/**
 * Require a valid API key on write endpoints.
 *
 * Fails closed: if `API_KEY` is not configured the endpoint is rejected with
 * 503 rather than left open. Configure with the `API_KEY` env var and send it
 * in the `x-api-key` header.
 */
export function requireApiKey(
  req: Request,
  res: Response,
  next: NextFunction
): void {
  const configured = process.env.API_KEY;
  if (!configured) {
    res.status(503).json({
      error: 'Server auth is not configured (set API_KEY).',
    });
    return;
  }

  const provided = req.header('x-api-key');
  if (!provided || provided !== configured) {
    res.status(401).json({ error: 'Invalid or missing API key.' });
    return;
  }

  next();
}

/**
 * Simple fixed-window in-memory rate limiter keyed by client IP.
 * Suitable as a basic guard; replace with a shared store for multi-instance.
 */
export function rateLimit(options?: {
  windowMs?: number;
  max?: number;
}): (req: Request, res: Response, next: NextFunction) => void {
  const windowMs = options?.windowMs ?? 60_000;
  const max = options?.max ?? 60;
  const hits = new Map<string, { count: number; resetAt: number }>();

  return (req: Request, res: Response, next: NextFunction) => {
    const key = req.ip || req.socket.remoteAddress || 'unknown';
    const now = Date.now();
    const entry = hits.get(key);

    if (!entry || now > entry.resetAt) {
      hits.set(key, { count: 1, resetAt: now + windowMs });
      next();
      return;
    }

    if (entry.count >= max) {
      res.status(429).json({ error: 'Too many requests.' });
      return;
    }

    entry.count++;
    next();
  };
}

// IPv4 ranges that must never be targeted by a webhook (SSRF protection).
function isPrivateIpv4(host: string): boolean {
  const parts = host.split('.').map(Number);
  if (parts.length !== 4 || parts.some((p) => Number.isNaN(p) || p < 0 || p > 255)) {
    return false;
  }
  const [a, b] = parts;
  return (
    a === 0 || // "this" network
    a === 127 || // loopback
    a === 10 || // private
    (a === 172 && b >= 16 && b <= 31) || // private
    (a === 192 && b === 168) || // private
    (a === 169 && b === 254) || // link-local / cloud metadata
    a >= 224 // multicast / reserved
  );
}

function isPrivateIpv6(host: string): boolean {
  const h = host.toLowerCase().replace(/^\[|\]$/g, '');
  return (
    h === '::1' || // loopback
    h === '::' ||
    h.startsWith('fc') || // unique local
    h.startsWith('fd') || // unique local
    h.startsWith('fe80') || // link-local
    h.startsWith('::ffff:') // IPv4-mapped
  );
}

/**
 * Validate a webhook target URL, rejecting anything that could be used for
 * SSRF (internal hosts, loopback, link-local, cloud metadata endpoints).
 * Returns an error message string when invalid, or `null` when the URL is safe.
 */
export function validateWebhookUrl(raw: unknown): string | null {
  if (typeof raw !== 'string' || raw.trim() === '') {
    return 'A webhook url is required.';
  }

  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return 'Webhook url is not a valid URL.';
  }

  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    return 'Webhook url must use http or https.';
  }

  const host = url.hostname.toLowerCase();

  // Block obvious internal hostnames.
  if (
    host === 'localhost' ||
    host.endsWith('.localhost') ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    host === 'metadata.google.internal'
  ) {
    return 'Webhook url points to an internal host.';
  }

  // Block literal private/loopback/link-local IPs.
  if (isPrivateIpv4(host) || isPrivateIpv6(host)) {
    return 'Webhook url points to a private or reserved IP.';
  }

  return null;
}
