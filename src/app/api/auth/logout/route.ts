import type { NextRequest } from "next/server";
import type { AuthService } from "@/application/auth-service";
import { getAuthService } from "@/infrastructure/auth/require-operator-session";
import {
  getClearedSessionCookieOptions,
  SESSION_COOKIE_NAME,
} from "@/infrastructure/security/session";
import {
  assertValidMutationOrigin,
  handleApiError,
  noStoreJson,
} from "@/app/api/_shared/http";

export const dynamic = "force-dynamic";

export function createLogoutHandler(resolveAuthService: () => AuthService) {
  return async function POST(request: NextRequest) {
    try {
      const originError = assertValidMutationOrigin(request);
      if (originError) {
        return originError;
      }

      const rawToken = request.cookies.get(SESSION_COOKIE_NAME)?.value;
      await resolveAuthService().logout(rawToken);

      const response = noStoreJson({ ok: true }, { status: 200 });
      const clearedCookie = getClearedSessionCookieOptions();
      response.cookies.set(clearedCookie.name, "", {
        httpOnly: clearedCookie.httpOnly,
        secure: clearedCookie.secure,
        sameSite: clearedCookie.sameSite,
        path: clearedCookie.path,
        expires: clearedCookie.expires,
        maxAge: clearedCookie.maxAge,
      });

      return response;
    } catch (error) {
      return handleApiError(error);
    }
  };
}

export const POST = createLogoutHandler(getAuthService);
