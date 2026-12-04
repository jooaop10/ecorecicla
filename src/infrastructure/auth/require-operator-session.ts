import { cookies } from "next/headers";
import type { NextRequest } from "next/server";
import {
  AuthService,
  type AuthenticatedOperator,
  type AuthSecurityDeps,
} from "@/application/auth-service";
import { DrizzleAuthRepository } from "@/infrastructure/db/auth-repository";
import {
  simulatePasswordCheck,
  verifyPassword,
} from "@/infrastructure/security/password";
import {
  generateSessionToken,
  hashSessionToken,
  SESSION_COOKIE_NAME,
  SESSION_TTL_MS,
} from "@/infrastructure/security/session";

export const defaultAuthSecurityDeps: AuthSecurityDeps = {
  verifyPassword,
  simulatePasswordCheck,
  generateSessionToken,
  hashSessionToken,
  sessionTtlMs: SESSION_TTL_MS,
};

let defaultAuthService: AuthService | null = null;

/**
 * Retorna a instância padrão do serviço de autenticação ligada ao PostgreSQL.
 */
export function getAuthService(): AuthService {
  if (!defaultAuthService) {
    defaultAuthService = new AuthService(
      new DrizzleAuthRepository(),
      defaultAuthSecurityDeps,
    );
  }
  return defaultAuthService;
}

/**
 * Valida a sessão do operador a partir do cookie da `NextRequest` (Route Handlers).
 * Lança `UnauthorizedError` se ausente, expirada ou inválida.
 */
export async function requireOperatorSessionFromRequest(
  request: NextRequest,
  authService: AuthService = getAuthService(),
): Promise<AuthenticatedOperator> {
  const rawToken = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  return authService.requireSession(rawToken);
}

/**
 * Valida a sessão do operador usando `cookies()` do Next.js App Router (Server Components / Actions).
 * Lança `UnauthorizedError` se ausente, expirada ou inválida.
 */
export async function requireOperatorSession(
  authService: AuthService = getAuthService(),
): Promise<AuthenticatedOperator> {
  const cookieStore = await cookies();
  const rawToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  return authService.requireSession(rawToken);
}

/**
 * Obtém o operador autenticado sem lançar exceção (retorna `null` se não autenticado).
 */
export async function getOptionalOperatorSession(
  authService: AuthService = getAuthService(),
): Promise<AuthenticatedOperator | null> {
  const cookieStore = await cookies();
  const rawToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  return authService.validateSession(rawToken);
}
