import { InvalidStatusTransitionError } from "./errors";

export const EQUIPMENT_ORIGINS = ["COMUNIDADE", "PRESENCIAL"] as const;
export type EquipmentOrigin = (typeof EQUIPMENT_ORIGINS)[number];

export const EQUIPMENT_ORIGIN_LABELS: Record<EquipmentOrigin, string> = {
  COMUNIDADE: "Comunidade",
  PRESENCIAL: "Presencial",
};

export const EQUIPMENT_STATUSES = [
  "AGUARDANDO_AVALIACAO",
  "EM_ANALISE",
  "RECEBIDO",
  "APROVADO_REAPROVEITAMENTO",
  "ENCAMINHADO_DOACAO",
  "ENCAMINHADO_RECICLAGEM",
  "CANCELADO",
] as const;

export type EquipmentStatus = (typeof EQUIPMENT_STATUSES)[number];

export const EQUIPMENT_STATUS_LABELS: Record<EquipmentStatus, string> = {
  AGUARDANDO_AVALIACAO: "Aguardando avaliação",
  EM_ANALISE: "Em análise / contato",
  RECEBIDO: "Recebido fisicamente",
  APROVADO_REAPROVEITAMENTO: "Aprovado para reaproveitamento",
  ENCAMINHADO_DOACAO: "Encaminhado para doação",
  ENCAMINHADO_RECICLAGEM: "Encaminhado para reciclagem/descarte adequado",
  CANCELADO: "Cancelado / não concluído",
};

export const EQUIPMENT_STATUS_PHASES: Record<EquipmentStatus, string> = {
  AGUARDANDO_AVALIACAO: "Intenção registrada (com o doador)",
  EM_ANALISE: "Triagem inicial e combinação de entrega",
  RECEBIDO: "Posse física confirmada pela organização",
  APROVADO_REAPROVEITAMENTO: "Apto a reutilização ou reparo",
  ENCAMINHADO_DOACAO: "Destinação social confirmada",
  ENCAMINHADO_RECICLAGEM: "Destinação ambiental confirmada",
  CANCELADO: "Solicitação encerrada sem recebimento",
};

export const TERMINAL_STATUSES: readonly EquipmentStatus[] = [
  "ENCAMINHADO_DOACAO",
  "ENCAMINHADO_RECICLAGEM",
  "CANCELADO",
];

/**
 * Matriz estrita de transições permitidas na máquina de estados.
 * Nenhum equipamento pode avançar para aprovação, doação ou reciclagem sem passar por RECEBIDO.
 */
export const VALID_STATUS_TRANSITIONS: Record<
  EquipmentStatus,
  readonly EquipmentStatus[]
> = {
  AGUARDANDO_AVALIACAO: ["EM_ANALISE", "RECEBIDO", "CANCELADO"],
  EM_ANALISE: ["RECEBIDO", "CANCELADO"],
  RECEBIDO: ["APROVADO_REAPROVEITAMENTO", "ENCAMINHADO_RECICLAGEM"],
  APROVADO_REAPROVEITAMENTO: ["ENCAMINHADO_DOACAO", "ENCAMINHADO_RECICLAGEM"],
  ENCAMINHADO_DOACAO: [],
  ENCAMINHADO_RECICLAGEM: [],
  CANCELADO: [],
};

const TERMINAL_STATUS_SET = new Set<EquipmentStatus>(TERMINAL_STATUSES);

/**
 * Indica se o status é terminal e não aceita novas movimentações.
 */
export function isTerminalStatus(status: EquipmentStatus): boolean {
  return TERMINAL_STATUS_SET.has(status);
}

/**
 * Indica se a transição para o status de destino exige resumo/motivo obrigatório.
 */
export function requiresReasonOnTransition(toStatus: EquipmentStatus): boolean {
  return isTerminalStatus(toStatus);
}

/**
 * Retorna a lista imutável de próximos status permitidos a partir do status atual.
 */
export function getAllowedNextStatuses(
  currentStatus: EquipmentStatus,
): readonly EquipmentStatus[] {
  return VALID_STATUS_TRANSITIONS[currentStatus];
}

/**
 * Verifica se a transição de `fromStatus` para `toStatus` é válida na máquina de estados.
 */
export function canTransition(
  fromStatus: EquipmentStatus,
  toStatus: EquipmentStatus,
): boolean {
  return VALID_STATUS_TRANSITIONS[fromStatus].includes(toStatus);
}

/**
 * Garante que a transição é válida ou lança `InvalidStatusTransitionError`.
 */
export function assertCanTransition(
  fromStatus: EquipmentStatus,
  toStatus: EquipmentStatus,
): void {
  if (canTransition(fromStatus, toStatus)) {
    return;
  }

  const fromLabel = EQUIPMENT_STATUS_LABELS[fromStatus];
  const toLabel = EQUIPMENT_STATUS_LABELS[toStatus];

  if (isTerminalStatus(fromStatus)) {
    throw new InvalidStatusTransitionError(
      fromStatus,
      toStatus,
      `O equipamento está em estado final ("${fromLabel}") e não pode mais ter o status alterado.`,
    );
  }

  throw new InvalidStatusTransitionError(
    fromStatus,
    toStatus,
    `Não é permitido alterar o status de "${fromLabel}" diretamente para "${toLabel}".`,
  );
}
