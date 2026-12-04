import {
  isValidProtocolCode,
  normalizeProtocolCode,
  toPublicProtocolView,
  type PublicProtocolDTO,
} from "@/domain/equipment-rules";
import { NotFoundError } from "@/domain/errors";
import type { EquipmentPublicRepository } from "./equipment-repository";

const GENERIC_PROTOCOL_NOT_FOUND_MESSAGE =
  "Protocolo não encontrado. Verifique o código informado e tente novamente.";

export interface LookupProtocolDeps {
  repo: Pick<EquipmentPublicRepository, "findPublicProtocolSource">;
}

/**
 * Caso de uso: consulta pública por código de protocolo retornando exclusivamente dados não pessoais.
 */
export async function lookupProtocol(
  rawCode: string,
  deps: LookupProtocolDeps,
): Promise<PublicProtocolDTO> {
  const normalizedCode = normalizeProtocolCode(rawCode);

  if (!isValidProtocolCode(normalizedCode)) {
    throw new NotFoundError(GENERIC_PROTOCOL_NOT_FOUND_MESSAGE);
  }

  const found = await deps.repo.findPublicProtocolSource(normalizedCode);
  if (!found) {
    throw new NotFoundError(GENERIC_PROTOCOL_NOT_FOUND_MESSAGE);
  }

  return toPublicProtocolView(found.equipment, found.history);
}
