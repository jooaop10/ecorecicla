import { NextResponse, type NextRequest } from "next/server";
import {
  AccountLockedError,
  DomainError,
  DuplicateDonationError,
  InvalidStatusTransitionError,
  NotFoundError,
  UnauthorizedError,
  ValidationError,
} from "@/domain/errors";
import { verifyMutationOrigin } from "@/infrastructure/security/session";

export const NO_STORE_HEADERS = {
  "Cache-Control": "no-store",
} as const;

const MAX_JSON_BODY_BYTES = 32 * 1024;

/**
 * Retorna resposta JSON com `Cache-Control: no-store` explícito.
 */
export function noStoreJson<T>(
  body: T,
  init?: { status?: number; headers?: HeadersInit },
): NextResponse<T> {
  const headers = new Headers(init?.headers);
  headers.set("Cache-Control", "no-store");

  return NextResponse.json(body, {
    status: init?.status ?? 200,
    headers,
  });
}

/**
 * Retorna resposta padronizada 429 Too Many Requests com `Retry-After` e `Cache-Control: no-store`.
 */
export function rateLimitExceededResponse(retryAfterSeconds: number) {
  return noStoreJson(
    {
      error: {
        code: "RATE_LIMIT_EXCEEDED",
        message:
          "Muitas solicitações em sequência. Aguarde alguns instantes e tente novamente.",
      },
    },
    {
      status: 429,
      headers: {
        "Retry-After": String(retryAfterSeconds),
      },
    },
  );
}

/**
 * Faz parsing seguro do corpo JSON da requisição com teto de tamanho (32 KB),
 * lançando `ValidationError` em caso de payload excessivo ou sintaxe inválida.
 */
export async function parseJsonBody(request: NextRequest): Promise<unknown> {
  const contentTypeHeader = request.headers.get("content-type")?.toLowerCase() ?? "";
  const mediaType = contentTypeHeader.split(";")[0]?.trim();
  if (mediaType !== "application/json") {
    throw new ValidationError(
      "Cabeçalho Content-Type deve ser application/json.",
    );
  }

  const contentLengthHeader = request.headers.get("content-length");
  if (contentLengthHeader) {
    const declaredLength = Number(contentLengthHeader);
    if (Number.isFinite(declaredLength) && declaredLength > MAX_JSON_BODY_BYTES) {
      throw new ValidationError("Tamanho da requisição excede o limite permitido.");
    }
  }

  let rawText: string;
  try {
    rawText = await request.text();
  } catch {
    throw new ValidationError("Corpo da requisição JSON inválido.");
  }

  if (Buffer.byteLength(rawText, "utf8") > MAX_JSON_BODY_BYTES) {
    throw new ValidationError("Tamanho da requisição excede o limite permitido.");
  }

  try {
    return JSON.parse(rawText);
  } catch {
    throw new ValidationError("Corpo da requisição JSON inválido.");
  }
}

/**
 * Valida a origem de mutações HTTP autenticadas por cookie (proteção CSRF).
 * Retorna `NextResponse` 403 se a origem for inválida, ou `null` se autorizada.
 */
export function assertValidMutationOrigin(
  request: NextRequest,
): NextResponse | null {
  const isAllowed = verifyMutationOrigin(request.headers, {
    requestUrl: request.url,
  });

  if (!isAllowed) {
    return noStoreJson(
      {
        error: {
          code: "FORBIDDEN_ORIGIN",
          message: "Origem da requisição não autorizada.",
        },
      },
      { status: 403 },
    );
  }

  return null;
}

/**
 * Mapeia erros de domínio e inesperados para respostas HTTP padronizadas sem vazar detalhes internos ou PII.
 */
export function handleApiError(error: unknown): NextResponse {
  if (error instanceof ValidationError) {
    return noStoreJson(
      {
        error: {
          code: error.code,
          message: error.message,
          ...(error.fieldErrors ? { fieldErrors: error.fieldErrors } : {}),
        },
      },
      { status: 400 },
    );
  }

  if (error instanceof InvalidStatusTransitionError) {
    return noStoreJson(
      {
        error: {
          code: error.code,
          message: error.message,
        },
      },
      { status: 422 },
    );
  }

  if (error instanceof DuplicateDonationError) {
    return noStoreJson(
      {
        error: {
          code: error.code,
          message: error.message,
        },
      },
      { status: 409 },
    );
  }

  if (error instanceof NotFoundError) {
    return noStoreJson(
      {
        error: {
          code: error.code,
          message: error.message,
        },
      },
      { status: 404 },
    );
  }

  if (error instanceof UnauthorizedError) {
    return noStoreJson(
      {
        error: {
          code: error.code,
          message: error.message,
        },
      },
      { status: 401 },
    );
  }

  if (error instanceof AccountLockedError) {
    const retryAfterSeconds = Math.max(
      1,
      Math.ceil((error.lockedUntil.getTime() - Date.now()) / 1000),
    );
    return noStoreJson(
      {
        error: {
          code: error.code,
          message: error.message,
        },
      },
      {
        status: 429,
        headers: {
          "Retry-After": String(retryAfterSeconds),
        },
      },
    );
  }

  if (error instanceof DomainError) {
    return noStoreJson(
      {
        error: {
          code: error.code,
          message: error.message,
        },
      },
      { status: 400 },
    );
  }

  const pgMeta =
    error && typeof error === "object"
      ? (error as { code?: unknown; constraint?: unknown })
      : {};

  console.error("[EcoRecicla API] Erro interno inesperado:", {
    name: error instanceof Error ? error.name : "UnknownError",
    code: typeof pgMeta.code === "string" ? pgMeta.code : undefined,
    constraint:
      typeof pgMeta.constraint === "string" ? pgMeta.constraint : undefined,
  });

  return noStoreJson(
    {
      error: {
        code: "INTERNAL_ERROR",
        message: "Erro interno ao processar a solicitação.",
      },
    },
    { status: 500 },
  );
}
