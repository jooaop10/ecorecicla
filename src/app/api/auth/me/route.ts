import type { NextRequest } from "next/server";
import type { AuthService } from "@/application/auth-service";
import {
  getAuthService,
  requireOperatorSessionFromRequest,
} from "@/infrastructure/auth/require-operator-session";
import { handleApiError, noStoreJson } from "@/app/api/_shared/http";

export const dynamic = "force-dynamic";

export function createMeHandler(resolveAuthService: () => AuthService) {
  return async function GET(request: NextRequest) {
    try {
      const operator = await requireOperatorSessionFromRequest(
        request,
        resolveAuthService(),
      );
      return noStoreJson({ operator }, { status: 200 });
    } catch (error) {
      return handleApiError(error);
    }
  };
}

export const GET = createMeHandler(getAuthService);
