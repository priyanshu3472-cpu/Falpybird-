import type { IncomingMessage } from 'node:http';

export const WS_MAX_PAYLOAD_BYTES = 32 * 1024; // 32 KB max WebSocket frame
export const MAX_RTC_PAYLOAD_BYTES = 16 * 1024; // 16 KB max SDP/ICE object
export const MAX_CONNECTIONS_PER_IP = 8;
export const MAX_TOTAL_CONNECTIONS = 400;

export type RateLimitBucket = 'telemetry' | 'chat' | 'control' | 'rtc';

interface BucketConfig {
  maxEvents: number;
  windowMs: number;
}

const BUCKET_LIMITS: Record<RateLimitBucket, BucketConfig> = {
  telemetry: { maxEvents: 35, windowMs: 1000 },
  chat: { maxEvents: 6, windowMs: 10_000 },
  control: { maxEvents: 20, windowMs: 10_000 },
  rtc: { maxEvents: 50, windowMs: 10_000 },
};

const TRUSTED_ORIGIN_SUFFIXES = [
  '.vercel.app',
  '.onrender.com',
  '.run.app',
];

/**
 * Validates browser Origin headers on WebSocket upgrade requests to prevent
 * Cross-Site WebSocket Hijacking (CSWSH) and third-party server abuse.
 */
export function isAllowedWebSocketOrigin(
  originHeader: string | undefined,
  hostHeader: string | undefined,
  extraAllowedOriginsRaw?: string
): boolean {
  // Non-browser health checks / native clients omit Origin
  if (!originHeader || !originHeader.trim()) {
    return true;
  }

  let parsed: URL;
  try {
    parsed = new URL(originHeader.trim());
  } catch {
    return false;
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return false;
  }

  const originHost = parsed.host.toLowerCase();
  const originHostname = parsed.hostname.toLowerCase();

  // Always allow same-origin
  if (hostHeader && originHost === hostHeader.trim().toLowerCase()) {
    return true;
  }

  // Always allow local development hosts
  if (
    originHostname === 'localhost' ||
    originHostname === '127.0.0.1' ||
    originHostname === '[::1]'
  ) {
    return true;
  }

  // Allow configured custom origins via ALLOWED_ORIGINS env var (comma-separated)
  if (extraAllowedOriginsRaw) {
    const allowedList = extraAllowedOriginsRaw
      .split(',')
      .map((item) => item.trim().toLowerCase())
      .filter(Boolean);
    if (allowedList.includes(parsed.origin.toLowerCase()) || allowedList.includes(originHost)) {
      return true;
    }
  }

  // Allow HTTPS deployments on trusted hosting suffixes (Vercel, Render, AI Studio)
  if (
    parsed.protocol === 'https:' &&
    TRUSTED_ORIGIN_SUFFIXES.some((suffix) => originHostname.endsWith(suffix))
  ) {
    return true;
  }

  return false;
}

/**
 * Validates that relayed WebRTC signaling payloads (SDP / ICE candidates) are
 * bounded plain objects and never oversized strings/arrays.
 */
export function isSafeRtcPayload(payload: unknown): boolean {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    return false;
  }
  try {
    const serialized = JSON.stringify(payload);
    return serialized.length > 0 && serialized.length <= MAX_RTC_PAYLOAD_BYTES;
  } catch {
    return false;
  }
}

/**
 * Extracts client IP safely behind reverse proxies (Render / Vercel / Cloud Run).
 */
export function extractClientIp(req: Pick<IncomingMessage, 'headers' | 'socket'>): string {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.trim().length > 0) {
    const first = forwarded.split(',')[0]?.trim();
    if (first) return first.slice(0, 64);
  }
  return (req.socket?.remoteAddress || 'unknown').slice(0, 64);
}

/**
 * Per-socket sliding-window rate limiter preventing chat spam, room creation floods,
 * and signaling abuse while keeping 25-30 Hz game telemetry silky smooth.
 */
export class SocketRateLimiter {
  private readonly timestamps = new Map<RateLimitBucket, number[]>();

  allow(bucket: RateLimitBucket, now: number = Date.now()): boolean {
    const cfg = BUCKET_LIMITS[bucket];
    const cutoff = now - cfg.windowMs;
    const list = this.timestamps.get(bucket) ?? [];

    let pruneIndex = 0;
    while (pruneIndex < list.length && list[pruneIndex] <= cutoff) {
      pruneIndex += 1;
    }
    if (pruneIndex > 0) {
      list.splice(0, pruneIndex);
    }

    if (list.length >= cfg.maxEvents) {
      this.timestamps.set(bucket, list);
      return false;
    }

    list.push(now);
    this.timestamps.set(bucket, list);
    return true;
  }
}
