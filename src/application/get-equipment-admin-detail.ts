import { isValidUuid } from "@/domain/equipment-schemas";
import { NotFoundError } from "@/domain/errors";
import {
  toAdminEquipmentDetailDTO,
  type AdminEquipmentDetailDTO,
  type EquipmentAdminRepository,
} from "./equipment-repository";

export interface GetEquipmentAdminDetailDeps {
  repo: Pick<EquipmentAdminRepository, "findAdminEquipmentById">;
}

/**
 * Caso de uso: consulta detalhada de equipamento e histórico completo para operador autenticado.
 */
export async function getEquipmentAdminDetail(
  equipmentId: string,
  deps: GetEquipmentAdminDetailDeps,
): Promise<AdminEquipmentDetailDTO> {
  const trimmedId = equipmentId.trim();
  if (!isValidUuid(trimmedId)) {
    throw new NotFoundError("Equipamento não encontrado.");
  }

  const source = await deps.repo.findAdminEquipmentById(trimmedId);
  if (!source) {
    throw new NotFoundError("Equipamento não encontrado.");
  }

  return toAdminEquipmentDetailDTO(source.equipment, source.history);
}
