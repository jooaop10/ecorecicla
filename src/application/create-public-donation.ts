import {
  buildDuplicateSignature,
  DEDUP_WINDOW_MINUTES,
  generateProtocolCode,
  parseWithValidation,
  publicDonationSchema,
} from "@/domain/equipment-rules";
import {
  EQUIPMENT_STATUS_LABELS,
  type EquipmentStatus,
} from "@/domain/equipment-status";
import {
  ProtocolCollisionError,
  type EquipmentPublicRepository,
} from "./equipment-repository";

const MAX_PROTOCOL_GENERATION_ATTEMPTS = 3;

export interface CreatePublicDonationResult {
  protocolo: string;
  status: EquipmentStatus;
  statusLabel: string;
  criadoEm: string;
  mensagem: string;
}

export interface CreatePublicDonationDeps {
  repo: Pick<EquipmentPublicRepository, "createPublicDonation">;
  now?: () => Date;
  generateProtocol?: (now: Date) => string;
}

/**
 * Caso de uso: cadastro público de intenção de doação pela comunidade.
 */
export async function createPublicDonation(
  rawInput: unknown,
  deps: CreatePublicDonationDeps,
): Promise<CreatePublicDonationResult> {
  const input = parseWithValidation(
    publicDonationSchema,
    rawInput,
    "Verifique os campos informados e tente novamente.",
  );

  const now = (deps.now ?? (() => new Date()))();
  const generateProtocol = deps.generateProtocol ?? generateProtocolCode;
  const dedupSince = new Date(
    now.getTime() - DEDUP_WINDOW_MINUTES * 60 * 1000,
  );

  const assinaturaDedup = buildDuplicateSignature({
    doadorTelefone: input.doadorTelefone,
    doadorEmail: input.doadorEmail,
    categoria: input.categoria,
    marca: input.marca,
    modelo: input.modelo,
    descricao: input.descricao,
  });

  for (let attempt = 0; attempt < MAX_PROTOCOL_GENERATION_ATTEMPTS; attempt += 1) {
    const protocolo = generateProtocol(now);
    try {
      const created = await deps.repo.createPublicDonation({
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
        assinaturaDedup,
        dedupSince,
        criadoEm: now,
        initialHistoryObservacaoPublica:
          "Intenção de doação registrada pela comunidade. Aguardando análise da organização parceira.",
      });

      return {
        protocolo: created.protocolo,
        status: created.status,
        statusLabel: EQUIPMENT_STATUS_LABELS[created.status],
        criadoEm: created.criadoEm.toISOString(),
        mensagem:
          "Intenção de doação registrada! Este cadastro está sujeito a avaliação e contato caso a caso pela organização parceira.",
      };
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
