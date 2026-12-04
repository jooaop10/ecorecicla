export type FieldErrors = Record<string, string[]>;

/**
 * Classe base para erros semânticos da camada de domínio.
 */
export class DomainError extends Error {
  readonly code: string;

  constructor(code: string, message: string) {
    super(message);
    this.name = new.target.name;
    this.code = code;
  }
}

/**
 * Erro de validação de entrada ou invariante de negócio.
 */
export class ValidationError extends DomainError {
  readonly fieldErrors?: FieldErrors;

  constructor(message: string, fieldErrors?: FieldErrors) {
    super("VALIDATION_ERROR", message);
    this.fieldErrors = fieldErrors;
  }
}

/**
 * Erro disparado quando uma transição na máquina de estados é proibida.
 */
export class InvalidStatusTransitionError extends DomainError {
  readonly fromStatus: string;
  readonly toStatus: string;

  constructor(fromStatus: string, toStatus: string, message?: string) {
    super(
      "INVALID_STATUS_TRANSITION",
      message ??
        `Transição de status não permitida de "${fromStatus}" para "${toStatus}".`,
    );
    this.fromStatus = fromStatus;
    this.toStatus = toStatus;
  }
}

/**
 * Erro disparado quando há tentativa de cadastro duplicado na janela curta.
 */
export class DuplicateDonationError extends DomainError {
  constructor(
    message = "Identificamos um cadastro idêntico enviado há poucos instantes. Aguarde alguns minutos ou consulte o protocolo gerado.",
  ) {
    super("DUPLICATE_DONATION", message);
  }
}

/**
 * Erro disparado quando o recurso solicitado não existe.
 */
export class NotFoundError extends DomainError {
  constructor(message = "Registro não encontrado.") {
    super("NOT_FOUND", message);
  }
}

/**
 * Erro disparado quando o acesso exige autenticação válida.
 */
export class UnauthorizedError extends DomainError {
  constructor(message = "Autenticação necessária para acessar este recurso.") {
    super("UNAUTHORIZED", message);
  }
}

/**
 * Erro disparado quando a conta do operador está temporariamente bloqueada por força bruta.
 */
export class AccountLockedError extends DomainError {
  readonly lockedUntil: Date;

  constructor(
    lockedUntil: Date,
    message = "Muitas tentativas inválidas de acesso. Tente novamente mais tarde.",
  ) {
    super("ACCOUNT_LOCKED", message);
    this.lockedUntil = lockedUntil;
  }
}
