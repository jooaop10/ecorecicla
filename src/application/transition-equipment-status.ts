import type { AuthenticatedOperator } from "@/application/auth-service";
import {
  assertValidStatusTransition,
  isValidUuid,
  parseStatusTransitionInput,
} from "@/domain/equipment-schemas";
import { NotFoundError } from "@/domain/errors";
import {
  toAdminEquipmentDetailDTO,
  type AdminEquipmentDetailDTO,
  type EquipmentAdminRepository,
} from "./equipment-repository";

export interface TransitionEquipmentStatusDeps {
  repo: Pick<EquipmentAdminRepository, "transitionEquipmentStatus">;
  now?: () => Date;
}

/**
 * Caso de uso: transição controlada de status com gravação atômica de histórico.
 */
export async function transitionEquipmentStatus(
  equipmentId: string,
  rawInput: unknown,
  operator: AuthenticatedOperator,
  deps: TransitionEquipmentStatusDeps,
): Promise<AdminEquipmentDetailDTO> {
  const trimmedId = equipmentId.trim();
  if (!isValidUuid(trimmedId)) {
    throw new NotFoundError("Equipamento não encontrado.");
  }

  const input = parseStatusTransitionInput(rawInput);
  const now = (deps.now ?? (() => new Date()))();
  const updated = await deps.repo.transitionEquipmentStatus({
    equipmentId: trimmedId,
    input,
    validateForCurrentStatus: (currentStatus) =>
      assertValidStatusTransition(currentStatus, input),
    operator: {
      id: operator.id,
      nome: operator.nome,
    },
    now,
  });

  return toAdminEquipmentDetailDTO(updated.equipment, updated.history);
}
