import {
  CONSERVATION_STATE_LABELS,
  EQUIPMENT_CATEGORY_LABELS,
  WORKING_CONDITION_LABELS,
  type ConservationState,
  type EquipmentCategory,
  type EquipmentHistorySource,
  type EquipmentSource,
  type StatusTransitionInput,
  type WorkingCondition,
} from "@/domain/equipment-schemas";
import {
  EQUIPMENT_ORIGIN_LABELS,
  EQUIPMENT_STATUS_LABELS,
  EQUIPMENT_STATUS_PHASES,
  getAllowedNextStatuses,
  isTerminalStatus,
  type EquipmentOrigin,
  type EquipmentStatus,
} from "@/domain/equipment-status";

export class ProtocolCollisionError extends Error {
  constructor() {
    super("Colisão rara no código de protocolo gerado.");
    this.name = "ProtocolCollisionError";
  }
}

export interface CreatePublicDonationRecord {
  protocolo: string;
  doadorNome: string;
  doadorTelefone: string | null;
  doadorEmail: string | null;
  doadorBairro: string;
  categoria: EquipmentCategory;
  marca: string | null;
  modelo: string | null;
  condicaoFuncionamento: WorkingCondition;
  estadoConservacao: ConservationState;
  descricao: string;
  assinaturaDedup: string;
  dedupSince: Date;
  criadoEm: Date;
  initialHistoryObservacaoPublica: string;
}

export interface CreatedPublicDonationRecord {
  protocolo: string;
  status: EquipmentStatus;
  criadoEm: Date;
}

export interface PublicProtocolLookupSource {
  equipment: EquipmentSource;
  history: EquipmentHistorySource[];
}

export interface EquipmentPublicRepository {
  createPublicDonation(
    data: CreatePublicDonationRecord,
  ): Promise<CreatedPublicDonationRecord>;
  findPublicProtocolSource(
    protocolo: string,
  ): Promise<PublicProtocolLookupSource | null>;
}

export interface AdminEquipmentListFilters {
  page: number;
  pageSize: number;
  status?: EquipmentStatus;
  categoria?: EquipmentCategory;
  q?: string;
}

export interface AdminStatusCounts {
  porStatus: Record<EquipmentStatus, number>;
  total: number;
  intencoesPendentes: number;
  recebidosEmTriagem: number;
  efetivamenteDestinados: number;
}

export interface AdminEquipmentRecord {
  id: string;
  protocolo: string;
  origem: EquipmentOrigin;
  status: EquipmentStatus;
  doadorNome: string | null;
  doadorTelefone: string | null;
  doadorEmail: string | null;
  doadorBairro: string | null;
  categoria: EquipmentCategory;
  marca: string | null;
  modelo: string | null;
  condicaoFuncionamento: WorkingCondition;
  estadoConservacao: ConservationState;
  descricao: string;
  consentimentoPrivacidade: boolean;
  recebidoEm: Date | null;
  criadoEm: Date;
  atualizadoEm: Date;
}

export interface AdminHistoryRecord {
  id: string;
  statusAnterior: EquipmentStatus | null;
  statusNovo: EquipmentStatus;
  operadorId: string | null;
  autorRotulo: string;
  observacaoPublica: string | null;
  observacaoInterna: string | null;
  criadoEm: Date;
}

export interface AdminEquipmentListItemDTO {
  id: string;
  protocolo: string;
  origem: EquipmentOrigin;
  origemLabel: string;
  status: EquipmentStatus;
  statusLabel: string;
  categoria: EquipmentCategory;
  categoriaLabel: string;
  marca: string | null;
  modelo: string | null;
  condicaoFuncionamento: WorkingCondition;
  condicaoFuncionamentoLabel: string;
  estadoConservacao: ConservationState;
  estadoConservacaoLabel: string;
  doadorNome: string | null;
  doadorTelefone: string | null;
  doadorEmail: string | null;
  doadorBairro: string | null;
  recebidoEm: string | null;
  criadoEm: string;
  atualizadoEm: string;
}

export interface AdminHistoryItemDTO {
  id: string;
  statusAnterior: EquipmentStatus | null;
  statusAnteriorLabel: string | null;
  statusNovo: EquipmentStatus;
  statusNovoLabel: string;
  operadorId: string | null;
  autorRotulo: string;
  observacaoPublica: string | null;
  observacaoInterna: string | null;
  criadoEm: string;
}

export interface AdminEquipmentDetailDTO extends AdminEquipmentListItemDTO {
  statusPhase: string;
  isTerminal: boolean;
  allowedNextStatuses: readonly EquipmentStatus[];
  descricao: string;
  consentimentoPrivacidade: boolean;
  historico: AdminHistoryItemDTO[];
}

export interface AdminEquipmentListResult {
  items: AdminEquipmentRecord[];
  totalItems: number;
  countsByStatus: Record<EquipmentStatus, number>;
}

export interface CreatePresencialEquipmentRecord {
  protocolo: string;
  doadorNome: string | null;
  doadorTelefone: string | null;
  doadorEmail: string | null;
  doadorBairro: string | null;
  categoria: EquipmentCategory;
  marca: string | null;
  modelo: string | null;
  condicaoFuncionamento: WorkingCondition;
  estadoConservacao: ConservationState;
  descricao: string;
  operadorId: string;
  autorRotulo: string;
  observacaoPublica: string | null;
  observacaoInterna: string | null;
  criadoEm: Date;
}

export interface TransitionEquipmentStatusParams {
  equipmentId: string;
  input: StatusTransitionInput;
  validateForCurrentStatus: (currentStatus: EquipmentStatus) => void;
  operator: {
    id: string;
    nome: string;
  };
  now: Date;
}

export interface EquipmentAdminRepository {
  listAdminEquipments(
    filters: AdminEquipmentListFilters,
  ): Promise<AdminEquipmentListResult>;
  findAdminEquipmentById(
    id: string,
  ): Promise<{ equipment: AdminEquipmentRecord; history: AdminHistoryRecord[] } | null>;
  transitionEquipmentStatus(
    params: TransitionEquipmentStatusParams,
  ): Promise<{ equipment: AdminEquipmentRecord; history: AdminHistoryRecord[] }>;
  createPresencialEquipment(
    data: CreatePresencialEquipmentRecord,
  ): Promise<{ equipment: AdminEquipmentRecord; history: AdminHistoryRecord[] }>;
}

export function createEmptyStatusCounts(): Record<EquipmentStatus, number> {
  return {
    AGUARDANDO_AVALIACAO: 0,
    EM_ANALISE: 0,
    RECEBIDO: 0,
    APROVADO_REAPROVEITAMENTO: 0,
    ENCAMINHADO_DOACAO: 0,
    ENCAMINHADO_RECICLAGEM: 0,
    CANCELADO: 0,
  };
}

export function buildAdminStatusCounts(
  porStatus: Record<EquipmentStatus, number>,
): AdminStatusCounts {
  const intencoesPendentes =
    porStatus.AGUARDANDO_AVALIACAO + porStatus.EM_ANALISE;
  const recebidosEmTriagem =
    porStatus.RECEBIDO + porStatus.APROVADO_REAPROVEITAMENTO;
  const efetivamenteDestinados =
    porStatus.ENCAMINHADO_DOACAO + porStatus.ENCAMINHADO_RECICLAGEM;
  const total =
    intencoesPendentes +
    recebidosEmTriagem +
    efetivamenteDestinados +
    porStatus.CANCELADO;

  return {
    porStatus,
    total,
    intencoesPendentes,
    recebidosEmTriagem,
    efetivamenteDestinados,
  };
}

export function toAdminEquipmentListItemDTO(
  record: AdminEquipmentRecord,
): AdminEquipmentListItemDTO {
  return {
    id: record.id,
    protocolo: record.protocolo,
    origem: record.origem,
    origemLabel: EQUIPMENT_ORIGIN_LABELS[record.origem],
    status: record.status,
    statusLabel: EQUIPMENT_STATUS_LABELS[record.status],
    categoria: record.categoria,
    categoriaLabel: EQUIPMENT_CATEGORY_LABELS[record.categoria],
    marca: record.marca,
    modelo: record.modelo,
    condicaoFuncionamento: record.condicaoFuncionamento,
    condicaoFuncionamentoLabel:
      WORKING_CONDITION_LABELS[record.condicaoFuncionamento],
    estadoConservacao: record.estadoConservacao,
    estadoConservacaoLabel: CONSERVATION_STATE_LABELS[record.estadoConservacao],
    doadorNome: record.doadorNome,
    doadorTelefone: record.doadorTelefone,
    doadorEmail: record.doadorEmail,
    doadorBairro: record.doadorBairro,
    recebidoEm: record.recebidoEm ? record.recebidoEm.toISOString() : null,
    criadoEm: record.criadoEm.toISOString(),
    atualizadoEm: record.atualizadoEm.toISOString(),
  };
}

export function toAdminEquipmentDetailDTO(
  equipment: AdminEquipmentRecord,
  history: readonly AdminHistoryRecord[],
): AdminEquipmentDetailDTO {
  return {
    ...toAdminEquipmentListItemDTO(equipment),
    statusPhase: EQUIPMENT_STATUS_PHASES[equipment.status],
    isTerminal: isTerminalStatus(equipment.status),
    allowedNextStatuses: [...getAllowedNextStatuses(equipment.status)],
    descricao: equipment.descricao,
    consentimentoPrivacidade: equipment.consentimentoPrivacidade,
    historico: history.map((entry) => ({
      id: entry.id,
      statusAnterior: entry.statusAnterior,
      statusAnteriorLabel: entry.statusAnterior
        ? EQUIPMENT_STATUS_LABELS[entry.statusAnterior]
        : null,
      statusNovo: entry.statusNovo,
      statusNovoLabel: EQUIPMENT_STATUS_LABELS[entry.statusNovo],
      operadorId: entry.operadorId,
      autorRotulo: entry.autorRotulo,
      observacaoPublica: entry.observacaoPublica,
      observacaoInterna: entry.observacaoInterna,
      criadoEm: entry.criadoEm.toISOString(),
    })),
  };
}
