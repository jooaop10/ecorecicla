import type { NextRequest } from "next/server";
import type { AuthenticatedOperator } from "@/application/auth-service";
import {
  transitionEquipmentStatus,
  type TransitionEquipmentStatusDeps,
} from "@/application/transition-equipment-status";
import { NotFoundError } from "@/domain/errors";
import { requireOperatorSessionFromRequest } from "@/infrastructure/auth/require-operator-session";
import { getEquipmentRepository } from "@/infrastructure/db/equipment-repository";
import {
  assertValidMutationOrigin,
  handleApiError,
  noStoreJson,
  parseJsonBody,
} from "@/app/api/_shared/http";

export const dynamic = "force-dynamic";

export interface AdminEquipmentStatusRouteContext {
  params: Promise<{ id: string }>;
}

type AdminAuthResolver = (
  request: NextRequest,
) => Promise<AuthenticatedOperator>;

export function createAdminEquipmentStatusHandler(options?: {
  authenticate?: AdminAuthResolver;
  resolveDeps?: () => TransitionEquipmentStatusDeps;
}) {
  const authenticate =
    options?.authenticate ??
    ((request: NextRequest) => requireOperatorSessionFromRequest(request));
  const resolveDeps =
    options?.resolveDeps ?? (() => ({ repo: getEquipmentRepository() }));

  return async function PATCH(
    request: NextRequest,
    context: AdminEquipmentStatusRouteContext,
  ) {
    try {
      const originError = assertValidMutationOrigin(request);
      if (originError) {
        return originError;
      }

      const operator = await authenticate(request);

      const { id } = await context.params;
      let decodedId: string;
      try {
        decodedId = decodeURIComponent(id);
      } catch {
        throw new NotFoundError("Equipamento não encontrado.");
      }

      const body = await parseJsonBody(request);
      const equipment = await transitionEquipmentStatus(
        decodedId,
        body,
        operator,
        resolveDeps(),
      );

      return noStoreJson({ equipment }, { status: 200 });
    } catch (error) {
      return handleApiError(error);
    }
  };
}

export const PATCH = createAdminEquipmentStatusHandler();
