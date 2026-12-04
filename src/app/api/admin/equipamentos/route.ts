import type { NextRequest } from "next/server";
import type { AuthenticatedOperator } from "@/application/auth-service";
import {
  listEquipmentsAdmin,
  type ListEquipmentsAdminDeps,
} from "@/application/list-equipments-admin";
import {
  registerPresencialEquipment,
  type RegisterPresencialEquipmentDeps,
} from "@/application/register-presencial-equipment";
import { requireOperatorSessionFromRequest } from "@/infrastructure/auth/require-operator-session";
import { getEquipmentRepository } from "@/infrastructure/db/equipment-repository";
import {
  assertValidMutationOrigin,
  handleApiError,
  noStoreJson,
  parseJsonBody,
} from "@/app/api/_shared/http";

export const dynamic = "force-dynamic";

type AdminAuthResolver = (
  request: NextRequest,
) => Promise<AuthenticatedOperator>;

export function createAdminEquipmentsHandlers(options?: {
  authenticate?: AdminAuthResolver;
  resolveListDeps?: () => ListEquipmentsAdminDeps;
  resolveCreateDeps?: () => RegisterPresencialEquipmentDeps;
}) {
  const authenticate =
    options?.authenticate ??
    ((request: NextRequest) => requireOperatorSessionFromRequest(request));
  const resolveListDeps =
    options?.resolveListDeps ?? (() => ({ repo: getEquipmentRepository() }));
  const resolveCreateDeps =
    options?.resolveCreateDeps ?? (() => ({ repo: getEquipmentRepository() }));

  async function GET(request: NextRequest) {
    try {
      await authenticate(request);

      const searchParams = request.nextUrl.searchParams;
      const rawFilters = {
        page: searchParams.get("page") ?? undefined,
        pageSize: searchParams.get("pageSize") ?? undefined,
        status: searchParams.get("status") ?? undefined,
        categoria: searchParams.get("categoria") ?? undefined,
        q: searchParams.get("q") ?? undefined,
      };

      const result = await listEquipmentsAdmin(rawFilters, resolveListDeps());
      return noStoreJson(result, { status: 200 });
    } catch (error) {
      return handleApiError(error);
    }
  }

  async function POST(request: NextRequest) {
    try {
      const originError = assertValidMutationOrigin(request);
      if (originError) {
        return originError;
      }

      const operator = await authenticate(request);
      const body = await parseJsonBody(request);
      const equipment = await registerPresencialEquipment(
        body,
        operator,
        resolveCreateDeps(),
      );

      return noStoreJson({ equipment }, { status: 201 });
    } catch (error) {
      return handleApiError(error);
    }
  }

  return { GET, POST };
}

const defaultHandlers = createAdminEquipmentsHandlers();

export const GET = defaultHandlers.GET;
export const POST = defaultHandlers.POST;
