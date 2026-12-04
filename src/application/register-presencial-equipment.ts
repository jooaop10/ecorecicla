import type { AuthenticatedOperator } from "@/application/auth-service";
import {
  generateProtocolCode,
  parseWithValidation,
  presencialEquipmentSchema,
} from "@/domain/equipment-rules";
import {
  ProtocolCollisionError,
  toAdminEquipmentDetailDTO,
  type AdminEquipmentDetailDTO,
  type EquipmentAdminRepository,
} from "./equipment-repository";

const MAX_PROTOCOL_GENERATION_ATTEMPTS = 3;

export interface RegisterPresencialEquipmentDeps {
  repo: Pick<EquipmentAdminRepository, "createPresencialEquipment">;
  now?: () => Date;
  generateProtocol?: (now: Date) => string;
}

/**
 * Caso de uso: cadastro presencial de equipamento pela organização parceira.
 * Inicia diretamente em `RECEBIDO` com `origem = PRESENCIAL` e histórico inicial atômico.
 */
export async function registerPresencialEquipment(
  rawInput: unknown,
  operator: AuthenticatedOperator,
  deps: RegisterPresencialEquipmentDeps,
): Promise<AdminEquipmentDetailDTO> {
  const input = parseWithValidation(
    presencialEquipmentSchema,
    rawInput,
    "Verifique os campos informados para o recebimento presencial.",
  );

  const now = (deps.now ?? (() => new Date()))();
  const generateProtocol = deps.generateProtocol ?? generateProtocolCode;
  const observacaoPublica =
    input.observacaoPublica ??
    "Equipamento entregue presencialmente e recebido pela organização parceira.";

  for (
    let attempt = 0;
    attempt < MAX_PROTOCOL_GENERATION_ATTEMPTS;
    attempt += 1
  ) {
    const protocolo = generateProtocol(now);

    try {
      const created = await deps.repo.createPresencialEquipment({
        protocolo,
        doadorNome: input.doadorNome,
        doadorTelefone: input.doadorTelefone,
        doadorEmail: input.doadorEmail,
        doadorBairro: input.doadorBairro,
        categoria: input.categoria,
        marca: input.marca,
        modelo: input.modelo,
        condicaoFuncionamento: input.condicaoFuncionamento,
        estadoConservacao: input.estadoConservacao,
        descricao: input.descricao,
        operadorId: operator.id,
        autorRotulo: operator.nome,
        observacaoPublica,
        observacaoInterna: input.observacaoInterna,
        criadoEm: now,
      });

      return toAdminEquipmentDetailDTO(created.equipment, created.history);
    } catch (error) {
      if (
        error instanceof ProtocolCollisionError &&
        attempt < MAX_PROTOCOL_GENERATION_ATTEMPTS - 1
      ) {
        continue;
      }
      throw error;
    }
  }

  throw new ProtocolCollisionError();
}
