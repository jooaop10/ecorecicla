import type { NextRequest } from "next/server";
import {
  lookupProtocol,
  type LookupProtocolDeps,
} from "@/application/lookup-protocol";
import { NotFoundError } from "@/domain/errors";
import { getEquipmentRepository } from "@/infrastructure/db/equipment-repository";
import {
  defaultProtocolRateLimiter,
  getClientRateLimitKeyFromHeaders,
  type RateLimiter,
} from "@/infrastructure/security/rate-limit";
import {
  handleApiError,
  noStoreJson,
  rateLimitExceededResponse,
} from "@/app/api/_shared/http";

export const dynamic = "force-dynamic";

export interface ProtocolRouteContext {
  params: Promise<{ codigo: string }>;
}

export function createProtocolLookupHandler(options?: {
  resolveDeps?: () => LookupProtocolDeps;
  rateLimiter?: RateLimiter;
}) {
  const resolveDeps =
    options?.resolveDeps ?? (() => ({ repo: getEquipmentRepository() }));
  const limiter = options?.rateLimiter ?? defaultProtocolRateLimiter;

  return async function GET(
    request: NextRequest,
    context: ProtocolRouteContext,
  ) {
    try {
      const rateDecision = limiter.consume(
        `protocolo:${getClientRateLimitKeyFromHeaders(request.headers)}`,
      );
      if (!rateDecision.allowed) {
        return rateLimitExceededResponse(rateDecision.retryAfterSeconds);
      }

      const { codigo } = await context.params;
      let decodedCode: string;
      try {
        decodedCode = decodeURIComponent(codigo);
      } catch {
        throw new NotFoundError(
          "Protocolo não encontrado. Verifique o código informado e tente novamente.",
        );
      }

      const protocol = await lookupProtocol(decodedCode, resolveDeps());
      return noStoreJson({ protocol }, { status: 200 });
    } catch (error) {
      return handleApiError(error);
    }
  };
}

export const GET = createProtocolLookupHandler();
