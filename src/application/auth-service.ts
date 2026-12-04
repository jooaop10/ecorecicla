import { z } from "zod";
import { parseWithValidation } from "@/domain/equipment-rules";
import { AccountLockedError, UnauthorizedError } from "@/domain/errors";

export const MAX_FAILED_LOGIN_ATTEMPTS = 5;
export const LOCKOUT_DURATION_MINUTES = 15;
export const LOCKOUT_DURATION_MS = LOCKOUT_DURATION_MINUTES * 60 * 1000;

export const loginSchema = z
  .object({
    email: z
      .string({ message: "Informe o e-mail de acesso." })
      .trim()
      .toLowerCase()
      .email("Informe um e-mail válido.")
      .max(160, "E-mail deve ter no máximo 160 caracteres."),
    senha: z
      .string({ message: "Informe a senha de acesso." })
      .min(1, "Informe a senha de acesso.")
      .max(128, "Senha inválida."),
  })
  .strict();

export type LoginInput = z.infer<typeof loginSchema>;

export interface OperatorRecord {
  id: string;
  nome: string;
  email: string;
  senhaHash: string;
  ativo: boolean;
  tentativasFalhas: number;
  bloqueadoAte: Date | null;
}

export interface AuthenticatedOperator {
  id: string;
  nome: string;
  email: string;
}

export interface SessionRecord {
  id: string;
  operadorId: string;
  tokenHash: string;
  expiraEm: Date;
  criadoEm: Date;
}

export interface LoginResult {
  sessionToken: string;
  expiresAt: Date;
  operator: AuthenticatedOperator;
}

export interface AuthSecurityDeps {
  verifyPassword: (password: string, storedHash: string) => Promise<boolean>;
  simulatePasswordCheck: (password: string) => Promise<void>;
  generateSessionToken: () => string;
  hashSessionToken: (rawToken: string) => string;
  sessionTtlMs: number;
}

export interface AuthRepository {
  findOperatorByEmail(email: string): Promise<OperatorRecord | null>;
  recordFailedLoginAttempt(params: {
    operatorId: string;
    maxAttempts: number;
    lockoutDurationMs: number;
    now: Date;
  }): Promise<{ tentativasFalhas: number; bloqueadoAte: Date | null }>;
  resetLoginFailuresAndCreateSession(params: {
    operatorId: string;
    tokenHash: string;
    expiresAt: Date;
    now: Date;
  }): Promise<void>;
  findActiveSessionWithOperator(
    tokenHash: string,
    now: Date,
  ): Promise<{ session: SessionRecord; operator: OperatorRecord } | null>;
  deleteSessionByTokenHash(tokenHash: string): Promise<void>;
}

function toAuthenticatedOperator(
  operator: OperatorRecord,
): AuthenticatedOperator {
  return {
    id: operator.id,
    nome: operator.nome,
    email: operator.email,
  };
}

/**
 * Serviço de aplicação para autenticação administrativa com sessão opaca e proteção contra força bruta.
 */
export class AuthService {
  private readonly repo: AuthRepository;
  private readonly security: AuthSecurityDeps;
  private readonly now: () => Date;

  constructor(
    repo: AuthRepository,
    security: AuthSecurityDeps,
    now: () => Date = () => new Date(),
  ) {
    this.repo = repo;
    this.security = security;
    this.now = now;
  }

  /**
   * Autentica operador por e-mail e senha, aplicando lockout temporário após 5 falhas consecutivas.
   */
  async login(rawInput: unknown): Promise<LoginResult> {
    const input = parseWithValidation(
      loginSchema,
      rawInput,
      "Informe e-mail e senha válidos.",
    );

    const now = this.now();
    const operator = await this.repo.findOperatorByEmail(input.email);

    if (!operator || !operator.ativo) {
      await this.security.simulatePasswordCheck(input.senha);
      throw new UnauthorizedError("E-mail ou senha inválidos.");
    }

    if (operator.bloqueadoAte && operator.bloqueadoAte > now) {
      await this.security.simulatePasswordCheck(input.senha);
      throw new AccountLockedError(operator.bloqueadoAte);
    }

    const passwordMatches = await this.security.verifyPassword(
      input.senha,
      operator.senhaHash,
    );

    if (!passwordMatches) {
      const failureState = await this.repo.recordFailedLoginAttempt({
        operatorId: operator.id,
        maxAttempts: MAX_FAILED_LOGIN_ATTEMPTS,
        lockoutDurationMs: LOCKOUT_DURATION_MS,
        now,
      });

      if (failureState.bloqueadoAte && failureState.bloqueadoAte > now) {
        throw new AccountLockedError(failureState.bloqueadoAte);
      }

      throw new UnauthorizedError("E-mail ou senha inválidos.");
    }

    const sessionToken = this.security.generateSessionToken();
    const tokenHash = this.security.hashSessionToken(sessionToken);
    const expiresAt = new Date(now.getTime() + this.security.sessionTtlMs);

    await this.repo.resetLoginFailuresAndCreateSession({
      operatorId: operator.id,
      tokenHash,
      expiresAt,
      now,
    });

    return {
      sessionToken,
      expiresAt,
      operator: toAuthenticatedOperator(operator),
    };
  }

  /**
   * Valida o token bruto da sessão e retorna o operador autenticado ou `null`.
   */
  async validateSession(
    rawToken: string | null | undefined,
  ): Promise<AuthenticatedOperator | null> {
    if (typeof rawToken !== "string" || rawToken.trim().length === 0) {
      return null;
    }

    const now = this.now();
    const tokenHash = this.security.hashSessionToken(rawToken);
    const match = await this.repo.findActiveSessionWithOperator(tokenHash, now);

    if (!match) {
      return null;
    }

    if (!match.operator.ativo || match.session.expiraEm <= now) {
      return null;
    }

    return toAuthenticatedOperator(match.operator);
  }

  /**
   * Exige sessão autenticada válida ou lança `UnauthorizedError`.
   */
  async requireSession(
    rawToken: string | null | undefined,
  ): Promise<AuthenticatedOperator> {
    const operator = await this.validateSession(rawToken);
    if (!operator) {
      throw new UnauthorizedError();
    }
    return operator;
  }

  /**
   * Revoga a sessão atual removendo o registro da tabela `sessoes` (logout real).
   */
  async logout(rawToken: string | null | undefined): Promise<void> {
    if (typeof rawToken !== "string" || rawToken.trim().length === 0) {
      return;
    }

    const tokenHash = this.security.hashSessionToken(rawToken);
    await this.repo.deleteSessionByTokenHash(tokenHash);
  }
}
