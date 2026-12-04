import type { NextRequest } from "next/server";
import {
  createPublicDonation,
  type CreatePublicDonationDeps,
} from "@/application/create-public-donation";
import { getEquipmentRepository } from "@/infrastructure/db/equipment-repository";
import {
  defaultDonationsRateLimiter,
  getClientRateLimitKeyFromHeaders,
  type RateLimiter,
} from "@/infrastructure/security/rate-limit";
import {
  assertValidMutationOrigin,
  handleApiError,
  noStoreJson,
  parseJsonBody,
  rateLimitExceededResponse,
} from "@/app/api/_shared/http";

export const dynamic = "force-dynamic";

export function createDonationsHandler(options?: {
  resolveDeps?: () => CreatePublicDonationDeps;
  rateLimiter?: RateLimiter;
}) {
  const resolveDeps =
    options?.resolveDeps ?? (() => ({ repo: getEquipmentRepository() }));
  const limiter = options?.rateLimiter ?? defaultDonationsRateLimiter;

  return async function POST(request: NextRequest) {
    try {
      const originError = assertValidMutationOrigin(request);
      if (originError) {
        return originError;
      }

      const rateDecision = limiter.consume(
        `doacoes:${getClientRateLimitKeyFromHeaders(request.headers)}`,
      );
      if (!rateDecision.allowed) {
        return rateLimitExceededResponse(rateDecision.retryAfterSeconds);
      }

      const body = await parseJsonBody(request);
      const donation = await createPublicDonation(body, resolveDeps());

      return noStoreJson({ donation }, { status: 201 });
    } catch (error) {
      return handleApiError(error);
    }
  };
}

export const POST = createDonationsHandler();
