import { randomUUID } from "node:crypto";
import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";
import {
  AuthService,
  LOCKOUT_DURATION_MS,
  MAX_FAILED_LOGIN_ATTEMPTS,
  type AuthRepository,
  type OperatorRecord,
  type SessionRecord,
} from "@/application/auth-service";
import { createLoginHandler } from "@/app/api/auth/login/route";
import { createLogoutHandler } from "@/app/api/auth/logout/route";
import { createMeHandler } from "@/app/api/auth/me/route";
import { defaultAuthSecurityDeps } from "@/infrastructure/auth/require-operator-session";
import { hashPassword } from "@/infrastructure/security/password";
import { createRateLimiter } from "@/infrastructure/security/rate-limit";
import {
  SESSION_COOKIE_NAME,
  SESSION_TTL_MS,
} from "@/infrastructure/security/session";

/**
 * Repositório em memória fiel às invariantes de persistência para testes de integração (Plano §7).
 */
class InMemoryAuthRepository implements AuthRepository {
  readonly operatorsByEmail = new Map<string, OperatorRecord>();
  readonly operatorsById = new Map<string, OperatorRecord>();
  readonly sessionsByHash = new Map<string, SessionRecord>();

  seedOperator(operator: OperatorRecord): void {
    this.operatorsByEmail.set(operator.email, { ...operator });
    this.operatorsById.set(operator.id, { ...operator });
  }

  async findOperatorByEmail(email: string): Promise<OperatorRecord | null> {
    const found = this.operatorsByEmail.get(email);
    return found ? { ...found } : null;
  }

  async recordFailedLoginAttempt(params: {
    operatorId: string;
    maxAttempts: number;
    lockoutDurationMs: number;
    now: Date;
  }): Promise<{ tentativasFalhas: number; bloqueadoAte: Date | null }> {
    const existing = this.operatorsById.get(params.operatorId);
    if (!existing) {
      return { tentativasFalhas: 0, bloqueadoAte: null };
    }

    const lockExpired =
      existing.bloqueadoAte !== null && existing.bloqueadoAte <= params.now;
    const baseAttempts = lockExpired ? 0 : existing.tentativasFalhas;
    const nextAttempts = baseAttempts + 1;
    const nextBlockedUntil =
      nextAttempts >= params.maxAttempts
        ? new Date(params.now.getTime() + params.lockoutDurationMs)
        : null;

    const updated: OperatorRecord = {
      ...existing,
      tentativasFalhas: nextAttempts,
      bloqueadoAte: nextBlockedUntil,
    };
    this.operatorsById.set(updated.id, updated);
    this.operatorsByEmail.set(updated.email, updated);

    return {
      tentativasFalhas: nextAttempts,
      bloqueadoAte: nextBlockedUntil,
    };
  }

  async resetLoginFailuresAndCreateSession(params: {
    operatorId: string;
    tokenHash: string;
    expiresAt: Date;
    now: Date;
  }): Promise<void> {
    const existing = this.operatorsById.get(params.operatorId);
    if (!existing) {
      throw new Error("Operador inexistente");
    }

    const updated: OperatorRecord = {
      ...existing,
      tentativasFalhas: 0,
      bloqueadoAte: null,
    };
    this.operatorsById.set(updated.id, updated);
    this.operatorsByEmail.set(updated.email, updated);

    for (const [hash, session] of this.sessionsByHash.entries()) {
      if (session.expiraEm <= params.now) {
        this.sessionsByHash.delete(hash);
      }
    }

    this.sessionsByHash.set(params.tokenHash, {
      id: randomUUID(),
      operadorId: params.operatorId,
      tokenHash: params.tokenHash,
      expiraEm: params.expiresAt,
      criadoEm: params.now,
    });
  }

  async findActiveSessionWithOperator(
    tokenHash: string,
    now: Date,
  ): Promise<{ session: SessionRecord; operator: OperatorRecord } | null> {
    const session = this.sessionsByHash.get(tokenHash);
    if (!session || session.expiraEm <= now) {
      return null;
    }

    const operator = this.operatorsById.get(session.operadorId);
    if (!operator || !operator.ativo) {
      return null;
    }

    return {
      session: { ...session },
      operator: { ...operator },
    };
  }

  async deleteSessionByTokenHash(tokenHash: string): Promise<void> {
    this.sessionsByHash.delete(tokenHash);
  }
}

async function createTestContext(
  initialTime = new Date("2026-11-25T18:00:00.000Z"),
) {
  let currentTime = new Date(initialTime.getTime());
  const repo = new InMemoryAuthRepository();
  const passwordHash = await hashPassword("Operador#2026!");

  repo.seedOperator({
    id: randomUUID(),
    nome: "Ana Operadora",
    email: "ana@maosdeajudar.org.br",
    senhaHash: passwordHash,
    ativo: true,
    tentativasFalhas: 0,
    bloqueadoAte: null,
  });

  const inactiveHash = await hashPassword("Inativo#2026!");
  repo.seedOperator({
    id: randomUUID(),
    nome: "Operador Inativo",
    email: "inativo@maosdeajudar.org.br",
    senhaHash: inactiveHash,
    ativo: false,
    tentativasFalhas: 0,
    bloqueadoAte: null,
  });

  const authService = new AuthService(
    repo,
    defaultAuthSecurityDeps,
    () => new Date(currentTime),
  );
  const POST_LOGIN = createLoginHandler(() => authService, {
    rateLimiter: createRateLimiter({
      maxRequests: 20,
      windowMs: 60_000,
      now: () => currentTime.getTime(),
    }),
  });
  const POST_LOGOUT = createLogoutHandler(() => authService);
  const GET_ME = createMeHandler(() => authService);

  return {
    repo,
    authService,
    POST_LOGIN,
    POST_LOGOUT,
    GET_ME,
    advanceTime(ms: number) {
      currentTime = new Date(currentTime.getTime() + ms);
    },
  };
}

function makeJsonPostRequest(
  url: string,
  body: unknown,
  headers?: Record<string, string>,
): NextRequest {
  return new NextRequest(url, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      origin: "http://localhost:3000",
      host: "localhost:3000",
      ...headers,
    },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

describe("Fluxo de autenticação administrativa e proteção de rotas", () => {
  it("bloqueia acesso não autenticado com HTTP 401 e Cache-Control: no-store", async () => {
    const { GET_ME } = await createTestContext();

    const response = await GET_ME(
      new NextRequest("http://localhost:3000/api/auth/me"),
    );
    expect(response.status).toBe(401);
    expect(response.headers.get("cache-control")).toBe("no-store");

    const payload = await response.json();
    expect(payload.error.code).toBe("UNAUTHORIZED");
  });

  it("autentica operador válido, emite cookie seguro, valida /me e revoga sessão no logout", async () => {
    const { repo, POST_LOGIN, POST_LOGOUT, GET_ME } = await createTestContext();

    const loginResponse = await POST_LOGIN(
      makeJsonPostRequest("http://localhost:3000/api/auth/login", {
        email: "  ANA@maosdeajudar.org.br ",
        senha: "Operador#2026!",
      }),
    );

    expect(loginResponse.status).toBe(200);
    expect(loginResponse.headers.get("cache-control")).toBe("no-store");

    const loginBody = await loginResponse.json();
    expect(loginBody.operator).toEqual({
      id: expect.any(String),
      nome: "Ana Operadora",
      email: "ana@maosdeajudar.org.br",
    });
    expect(loginBody.operator.senhaHash).toBeUndefined();

    const sessionCookie = loginResponse.cookies.get(SESSION_COOKIE_NAME);
    expect(sessionCookie?.value).toBeTruthy();
    expect(sessionCookie?.httpOnly).toBe(true);
    expect(sessionCookie?.sameSite).toBe("lax");
    expect(repo.sessionsByHash.size).toBe(1);

    // Token bruto não pode ser armazenado diretamente no banco (apenas SHA-256)
    expect(repo.sessionsByHash.has(sessionCookie!.value)).toBe(false);

    const meWithCookie = await GET_ME(
      new NextRequest("http://localhost:3000/api/auth/me", {
        headers: {
          cookie: `${SESSION_COOKIE_NAME}=${sessionCookie!.value}`,
        },
      }),
    );
    expect(meWithCookie.status).toBe(200);
    expect(meWithCookie.headers.get("cache-control")).toBe("no-store");
    const meBody = await meWithCookie.json();
    expect(meBody.operator.email).toBe("ana@maosdeajudar.org.br");

    // Logout real remove sessão da base e limpa cookie
    const logoutResponse = await POST_LOGOUT(
      makeJsonPostRequest(
        "http://localhost:3000/api/auth/logout",
        {},
        {
          cookie: `${SESSION_COOKIE_NAME}=${sessionCookie!.value}`,
        },
      ),
    );
    expect(logoutResponse.status).toBe(200);
    expect(logoutResponse.headers.get("cache-control")).toBe("no-store");
    expect(repo.sessionsByHash.size).toBe(0);

    const clearedCookie = logoutResponse.cookies.get(SESSION_COOKIE_NAME);
    expect(clearedCookie?.value).toBe("");
    expect(clearedCookie?.maxAge).toBe(0);

    // Tentativa de reutilizar o token antigo após logout deve retornar 401
    const meAfterLogout = await GET_ME(
      new NextRequest("http://localhost:3000/api/auth/me", {
        headers: {
          cookie: `${SESSION_COOKIE_NAME}=${sessionCookie!.value}`,
        },
      }),
    );
    expect(meAfterLogout.status).toBe(401);
  });

  it("invalida sessão automaticamente após expiração de 12 horas", async () => {
    const { POST_LOGIN, GET_ME, advanceTime } = await createTestContext();

    const loginResponse = await POST_LOGIN(
      makeJsonPostRequest("http://localhost:3000/api/auth/login", {
        email: "ana@maosdeajudar.org.br",
        senha: "Operador#2026!",
      }),
    );
    const sessionCookie = loginResponse.cookies.get(SESSION_COOKIE_NAME);

    advanceTime(SESSION_TTL_MS + 1000);

    const meExpired = await GET_ME(
      new NextRequest("http://localhost:3000/api/auth/me", {
        headers: {
          cookie: `${SESSION_COOKIE_NAME}=${sessionCookie!.value}`,
        },
      }),
    );
    expect(meExpired.status).toBe(401);
  });

  it("aplica lockout temporário de 15 minutos após 5 tentativas inválidas e desbloqueia após expiração", async () => {
    const { repo, POST_LOGIN, advanceTime } = await createTestContext();

    for (let attempt = 1; attempt < MAX_FAILED_LOGIN_ATTEMPTS; attempt += 1) {
      const res = await POST_LOGIN(
        makeJsonPostRequest("http://localhost:3000/api/auth/login", {
          email: "ana@maosdeajudar.org.br",
          senha: "SenhaErrada!",
        }),
      );
      expect(res.status).toBe(401);
      const data = await res.json();
      expect(data.error.message).toBe("E-mail ou senha inválidos.");
    }

    // 5ª falha ativa o bloqueio por 15 minutos
    const fifthFailure = await POST_LOGIN(
      makeJsonPostRequest("http://localhost:3000/api/auth/login", {
        email: "ana@maosdeajudar.org.br",
        senha: "SenhaErrada!",
      }),
    );
    expect(fifthFailure.status).toBe(429);
    expect(fifthFailure.headers.get("retry-after")).toBeTruthy();

    // Mesmo com senha correta durante o bloqueio, deve continuar bloqueado
    const duringLock = await POST_LOGIN(
      makeJsonPostRequest("http://localhost:3000/api/auth/login", {
        email: "ana@maosdeajudar.org.br",
        senha: "Operador#2026!",
      }),
    );
    expect(duringLock.status).toBe(429);

    // Após 15 minutos, senha correta volta a autenticar e zera contador de falhas
    advanceTime(LOCKOUT_DURATION_MS + 1000);

    const afterLock = await POST_LOGIN(
      makeJsonPostRequest("http://localhost:3000/api/auth/login", {
        email: "ana@maosdeajudar.org.br",
        senha: "Operador#2026!",
      }),
    );
    expect(afterLock.status).toBe(200);

    const operator = repo.operatorsByEmail.get("ana@maosdeajudar.org.br");
    expect(operator?.tentativasFalhas).toBe(0);
    expect(operator?.bloqueadoAte).toBeNull();
  });

  it("retorna erro genérico para e-mail inexistente ou operador inativo e rejeita mass assignment / CSRF", async () => {
    const { POST_LOGIN, POST_LOGOUT } = await createTestContext();

    const unknownRes = await POST_LOGIN(
      makeJsonPostRequest("http://localhost:3000/api/auth/login", {
        email: "naoexiste@maosdeajudar.org.br",
        senha: "QualquerSenha#123",
      }),
    );
    expect(unknownRes.status).toBe(401);
    const unknownBody = await unknownRes.json();
    expect(unknownBody.error.message).toBe("E-mail ou senha inválidos.");

    const inactiveRes = await POST_LOGIN(
      makeJsonPostRequest("http://localhost:3000/api/auth/login", {
        email: "inativo@maosdeajudar.org.br",
        senha: "Inativo#2026!",
      }),
    );
    expect(inactiveRes.status).toBe(401);
    const inactiveBody = await inactiveRes.json();
    expect(inactiveBody.error.message).toBe(unknownBody.error.message);

    // Mass assignment / campo extra rejeitado pelo schema .strict()
    const extraFieldRes = await POST_LOGIN(
      makeJsonPostRequest("http://localhost:3000/api/auth/login", {
        email: "ana@maosdeajudar.org.br",
        senha: "Operador#2026!",
        ativo: true,
      }),
    );
    expect(extraFieldRes.status).toBe(400);

    // JSON malformado rejeitado com 400 sem vazar stack trace
    const malformedRes = await POST_LOGIN(
      makeJsonPostRequest("http://localhost:3000/api/auth/login", "{invalido"),
    );
    expect(malformedRes.status).toBe(400);

    // Origem cruzada bloqueada no logout
    const crossOriginLogout = await POST_LOGOUT(
      makeJsonPostRequest(
        "http://localhost:3000/api/auth/logout",
        {},
        {
          origin: "https://evil.example",
        },
      ),
    );
    expect(crossOriginLogout.status).toBe(403);

    // Content-Type não JSON bloqueado no login
    const nonJsonLogin = await POST_LOGIN(
      makeJsonPostRequest(
        "http://localhost:3000/api/auth/login",
        JSON.stringify({
          email: "ana@maosdeajudar.org.br",
          senha: "Operador#2026!",
        }),
        {
          "content-type": "text/plain",
        },
      ),
    );
    expect(nonJsonLogin.status).toBe(400);

    // Requisição sem Origin e sem Referer bloqueada por CSRF fail-closed
    const noOriginLogout = await POST_LOGOUT(
      new NextRequest("http://localhost:3000/api/auth/logout", {
        method: "POST",
        headers: {
          host: "localhost:3000",
        },
      }),
    );
    expect(noOriginLogout.status).toBe(403);
  });

  it("aplica rate limiting por IP em POST /api/auth/login e preserva incremento atômico sob concorrência", async () => {
    const { authService, repo } = await createTestContext();

    const limitedLogin = createLoginHandler(() => authService, {
      rateLimiter: createRateLimiter({
        maxRequests: 2,
        windowMs: 60_000,
      }),
    });

    for (let i = 0; i < 2; i += 1) {
      const res = await limitedLogin(
        makeJsonPostRequest(
          "http://localhost:3000/api/auth/login",
          {
            email: "naoexiste@maosdeajudar.org.br",
            senha: "SenhaErrada#123",
          },
          { "x-real-ip": "198.51.100.42" },
        ),
      );
      expect(res.status).toBe(401);
    }

    const throttled = await limitedLogin(
      makeJsonPostRequest(
        "http://localhost:3000/api/auth/login",
        {
          email: "naoexiste@maosdeajudar.org.br",
          senha: "SenhaErrada#123",
        },
        { "x-real-ip": "198.51.100.42" },
      ),
    );
    expect(throttled.status).toBe(429);
    expect(throttled.headers.get("retry-after")).toBeTruthy();

    // Dispara 5 tentativas incorretas em paralelo contra o mesmo operador:
    // o incremento atômico não pode sofrer lost update.
    const results = await Promise.all(
      Array.from({ length: MAX_FAILED_LOGIN_ATTEMPTS }, () =>
        authService
          .login({
            email: "ana@maosdeajudar.org.br",
            senha: "SenhaErradaParalela!",
          })
          .catch((err: unknown) => err),
      ),
    );

    expect(results.some((r) => r instanceof Error && r.name === "AccountLockedError")).toBe(
      true,
    );
    const operator = repo.operatorsByEmail.get("ana@maosdeajudar.org.br");
    expect(operator?.tentativasFalhas).toBe(MAX_FAILED_LOGIN_ATTEMPTS);
    expect(operator?.bloqueadoAte).not.toBeNull();
  });
});
