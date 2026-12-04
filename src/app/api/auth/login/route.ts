import type { NextRequest } from "next/server";
import type { AuthService } from "@/application/auth-service";
import { getAuthService } from "@/infrastructure/auth/require-operator-session";
import {
  defaultLoginRateLimiter,
  getClientRateLimitKeyFromHeaders,
  type RateLimiter,
} from "@/infrastructure/security/rate-limit";
import { getSessionCookieOptions } from "@/infrastructure/security/session";
import {
  assertValidMutationOrigin,
  handleApiError,
  noStoreJson,
  parseJsonBody,
  rateLimitExceededResponse,
} from "@/app/api/_shared/http";

export const dynamic = "force-dynamic";

export function createLoginHandler(
  resolveAuthService: () => AuthService,
  options?: { rateLimiter?: RateLimiter },
) {
  const limiter = options?.rateLimiter ?? defaultLoginRateLimiter;

  return async function POST(request: NextRequest) {
    try {
      const originError = assertValidMutationOrigin(request);
      if (originError) {
        return originError;
      }

      const rateDecision = limiter.consume(
        `login:${getClientRateLimitKeyFromHeaders(request.headers)}`,
      );
      if (!rateDecision.allowed) {
        return rateLimitExceededResponse(rateDecision.retryAfterSeconds);
      }

      const body = await parseJsonBody(request);
      const result = await resolveAuthService().login(body);

      const response = noStoreJson(
        {
          operator: result.operator,
        },
        { status: 200 },
      );

      const cookieOptions = getSessionCookieOptions(result.expiresAt);
      response.cookies.set(cookieOptions.name, result.sessionToken, {
        httpOnly: cookieOptions.httpOnly,
        secure: cookieOptions.secure,
        sameSite: cookieOptions.sameSite,
        path: cookieOptions.path,
        expires: cookieOptions.expires,
        maxAge: cookieOptions.maxAge,
      });

      return response;
    } catch (error) {
      return handleApiError(error);
    }
  };
}

export const POST = createLoginHandler(getAuthService);
