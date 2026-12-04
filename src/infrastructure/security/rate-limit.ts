import { isIP } from "node:net";

export interface RateLimitDecision {
  allowed: boolean;
  retryAfterSeconds: number;
}

export interface RateLimiter {
  consume(key: string): RateLimitDecision;
  reset(): void;
}

interface BucketEntry {
  count: number;
  resetAt: number;
}

const MAX_BUCKETS = 2000;

function extractFirstValidIp(raw: string | null): string | null {
  if (!raw) {
    return null;
  }

  let candidate = raw.split(",")[0]?.trim();
  if (!candidate || candidate.length > 64) {
    return null;
  }

  if (candidate.startsWith("[") && candidate.endsWith("]")) {
    candidate = candidate.slice(1, -1);
  }

  if (isIP(candidate) === 0) {
    return null;
  }

  return candidate;
}

/**
 * Extrai um identificador de cliente a partir dos headers de proxy/rede para rate limiting básico.
 * Prioriza cabeçalhos definidos pela borda confiável (`x-vercel-forwarded-for`, `x-real-ip`) antes de `x-forwarded-for`.
 * Na ausência de cabeçalhos de proxy (ambiente local sem proxy), usa o bucket compartilhado `"local"`.
 */
export function getClientRateLimitKeyFromHeaders(headers: Headers): string {
  return (
    extractFirstValidIp(headers.get("x-vercel-forwarded-for")) ??
    extractFirstValidIp(headers.get("x-real-ip")) ??
    extractFirstValidIp(headers.get("x-forwarded-for")) ??
    "local"
  );
}

/**
 * Cria um limitador de taxa em memória por janela fixa (adequado a custo R$ 0,00 sem Redis).
 */
export function createRateLimiter(options: {
  maxRequests: number;
  windowMs: number;
  now?: () => number;
}): RateLimiter {
  const buckets = new Map<string, BucketEntry>();
  const nowFn = options.now ?? (() => Date.now());

  function pruneExpired(now: number): void {
    if (buckets.size < MAX_BUCKETS) {
      return;
    }

    for (const [key, entry] of buckets.entries()) {
      if (entry.resetAt <= now) {
        buckets.delete(key);
      }
    }

    // Mantém teto fixo de memória mesmo sob variação artificial de chaves.
    while (buckets.size >= MAX_BUCKETS) {
      const firstKey = buckets.keys().next().value;
      if (firstKey === undefined) break;
      buckets.delete(firstKey);
    }
  }

  return {
    consume(key: string): RateLimitDecision {
      const now = nowFn();
      const existing = buckets.get(key);

      if (!existing || existing.resetAt <= now) {
        pruneExpired(now);
        buckets.set(key, {
          count: 1,
          resetAt: now + options.windowMs,
        });
        return {
          allowed: true,
          retryAfterSeconds: Math.ceil(options.windowMs / 1000),
        };
      }

      if (existing.count >= options.maxRequests) {
        return {
          allowed: false,
          retryAfterSeconds: Math.max(
            1,
            Math.ceil((existing.resetAt - now) / 1000),
          ),
        };
      }

      existing.count += 1;
      return {
        allowed: true,
        retryAfterSeconds: Math.max(
          1,
          Math.ceil((existing.resetAt - now) / 1000),
        ),
      };
    },
    reset(): void {
      buckets.clear();
    },
  };
}

export const defaultProtocolRateLimiter = createRateLimiter({
  maxRequests: 30,
  windowMs: 60 * 1000,
});

export const defaultDonationsRateLimiter = createRateLimiter({
  maxRequests: 15,
  windowMs: 60 * 1000,
});

export const defaultLoginRateLimiter = createRateLimiter({
  maxRequests: 10,
  windowMs: 60 * 1000,
});
