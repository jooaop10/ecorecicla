import { createHash, randomBytes } from "node:crypto";
import { getEnv } from "@/infrastructure/config/env";

export const SESSION_COOKIE_NAME = "ecorecicla_session";
export const SESSION_TTL_HOURS = 12;
export const SESSION_TTL_SECONDS = SESSION_TTL_HOURS * 60 * 60;
export const SESSION_TTL_MS = SESSION_TTL_SECONDS * 1000;

const SESSION_TOKEN_BYTES = 32;

export interface SessionCookieAttributes {
  name: string;
  httpOnly: true;
  secure: boolean;
  sameSite: "lax";
  path: "/";
  expires: Date;
  maxAge?: number;
}

/**
 * Gera token aleatório de sessão com 256 bits via CSPRNG.
 */
export function generateSessionToken(): string {
  return randomBytes(SESSION_TOKEN_BYTES).toString("base64url");
}

/**
 * Calcula o hash SHA-256 hexadecimal do token bruto para persistência segura em `sessoes`.
 */
export function hashSessionToken(rawToken: string): string {
  return createHash("sha256").update(rawToken).digest("hex");
}

/**
 * Retorna os atributos seguros do cookie de sessão HTTP.
 */
export function getSessionCookieOptions(
  expiresAt: Date,
  isProduction: boolean = getEnv().NODE_ENV === "production",
): SessionCookieAttributes {
  return {
    name: SESSION_COOKIE_NAME,
    httpOnly: true,
    secure: isProduction,
    sameSite: "lax",
    path: "/",
    expires: expiresAt,
    maxAge: SESSION_TTL_SECONDS,
  };
}

/**
 * Retorna os atributos para invalidação imediata do cookie no navegador.
 */
export function getClearedSessionCookieOptions(
  isProduction: boolean = getEnv().NODE_ENV === "production",
): SessionCookieAttributes {
  return {
    name: SESSION_COOKIE_NAME,
    httpOnly: true,
    secure: isProduction,
    sameSite: "lax",
    path: "/",
    expires: new Date(0),
    maxAge: 0,
  };
}

function normalizeOrigin(rawUrl: string): string | null {
  try {
    return new URL(rawUrl).origin;
  } catch {
    return null;
  }
}

/**
 * Valida a origem de requisições mutantes autenticadas por cookie (proteção CSRF em profundidade).
 */
export function verifyMutationOrigin(
  headers: Headers,
  options?: {
    requestUrl?: string;
    appUrl?: string;
  },
): boolean {
  const secFetchSite = headers.get("sec-fetch-site")?.trim().toLowerCase();
  if (secFetchSite === "cross-site" || secFetchSite === "same-site") {
    return false;
  }

  const allowedOrigins = new Set<string>();
  const env = getEnv();
  const configuredAppUrl =
    options?.appUrl ??
    (env.NODE_ENV === "production" && !process.env.APP_URL?.trim()
      ? undefined
      : env.APP_URL);
  const appOrigin = configuredAppUrl ? normalizeOrigin(configuredAppUrl) : null;
  if (appOrigin) {
    allowedOrigins.add(appOrigin);
  }

  if (options?.requestUrl) {
    const requestOrigin = normalizeOrigin(options.requestUrl);
    if (requestOrigin) {
      allowedOrigins.add(requestOrigin);
    }
  }

  const forwardedHost = headers.get("x-forwarded-host")?.split(",")[0]?.trim();
  const host = forwardedHost || headers.get("host")?.trim();
  const forwardedProto = headers
    .get("x-forwarded-proto")
    ?.split(",")[0]
    ?.trim();

  if (host) {
    if (forwardedProto) {
      const protoOrigin = normalizeOrigin(`${forwardedProto}://${host}`);
      if (protoOrigin) {
        allowedOrigins.add(protoOrigin);
      }
    } else {
      const httpsOrigin = normalizeOrigin(`https://${host}`);
      const httpOrigin = normalizeOrigin(`http://${host}`);
      if (httpsOrigin) allowedOrigins.add(httpsOrigin);
      if (httpOrigin) allowedOrigins.add(httpOrigin);
    }
  }

  const originHeader = headers.get("origin");
  if (originHeader) {
    const parsedOrigin = normalizeOrigin(originHeader);
    return parsedOrigin !== null && allowedOrigins.has(parsedOrigin);
  }

  const refererHeader = headers.get("referer");
  if (refererHeader) {
    const parsedReferer = normalizeOrigin(refererHeader);
    return parsedReferer !== null && allowedOrigins.has(parsedReferer);
  }

  // Fail-closed quando Origin e Referer estão ambos ausentes em mutações HTTP (defesa em profundidade contra CSRF).
  return false;
}
