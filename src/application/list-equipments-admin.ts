import {
  adminEquipmentListQuerySchema,
  parseWithValidation,
} from "@/domain/equipment-schemas";
import {
  buildAdminStatusCounts,
  toAdminEquipmentListItemDTO,
  type AdminEquipmentListItemDTO,
  type AdminStatusCounts,
  type EquipmentAdminRepository,
} from "./equipment-repository";

export interface ListEquipmentsAdminResult {
  items: AdminEquipmentListItemDTO[];
  pagination: {
    page: number;
    pageSize: number;
    totalItems: number;
    totalPages: number;
  };
  counts: AdminStatusCounts;
}

export interface ListEquipmentsAdminDeps {
  repo: Pick<EquipmentAdminRepository, "listAdminEquipments">;
}

/**
 * Caso de uso: listagem administrativa paginada e filtrável com contadores operacionais.
 */
export async function listEquipmentsAdmin(
  rawFilters: unknown,
  deps: ListEquipmentsAdminDeps,
): Promise<ListEquipmentsAdminResult> {
  const filters = parseWithValidation(
    adminEquipmentListQuerySchema,
    rawFilters ?? {},
    "Parâmetros de filtro ou paginação inválidos.",
  );

  const result = await deps.repo.listAdminEquipments(filters);
  const totalPages = Math.max(1, Math.ceil(result.totalItems / filters.pageSize));

  return {
    items: result.items.map(toAdminEquipmentListItemDTO),
    pagination: {
      page: filters.page,
      pageSize: filters.pageSize,
      totalItems: result.totalItems,
      totalPages,
    },
    counts: buildAdminStatusCounts(result.countsByStatus),
  };
}
