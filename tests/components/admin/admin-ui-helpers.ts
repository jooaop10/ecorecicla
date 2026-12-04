import { vi } from "vitest";
import {
  buildAdminStatusCounts,
  createEmptyStatusCounts,
  type AdminEquipmentDetailDTO,
  type AdminEquipmentListItemDTO,
} from "@/application/equipment-repository";
import type { ListEquipmentsAdminResult } from "@/application/list-equipments-admin";
import {
  EQUIPMENT_STATUS_LABELS,
  EQUIPMENT_STATUS_PHASES,
  getAllowedNextStatuses,
  isTerminalStatus,
  type EquipmentStatus,
} from "@/domain/equipment-status";

export const mockRouter = {
  push: vi.fn<(href: string) => void>(),
  refresh: vi.fn<() => void>(),
};

export function resetMockRouter() {
  mockRouter.push.mockReset();
  mockRouter.refresh.mockReset();
}

export function createJsonResponse(
  body: unknown,
  status = 200,
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

export function createDeferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

export function makeAdminListItem(
  overrides: Partial<AdminEquipmentListItemDTO> = {},
): AdminEquipmentListItemDTO {
  const status: EquipmentStatus = overrides.status ?? "AGUARDANDO_AVALIACAO";
  return {
    id: "11111111-1111-4111-8111-111111111111",
    protocolo: "ECO-2026-23456789",
    origem: "COMUNIDADE",
    origemLabel: "Comunidade",
    status,
    statusLabel: EQUIPMENT_STATUS_LABELS[status],
    categoria: "COMPUTADOR_NOTEBOOK",
    categoriaLabel: "Computador / Notebook",
    marca: "Dell",
    modelo: "Latitude 5420",
    condicaoFuncionamento: "FUNCIONA",
    condicaoFuncionamentoLabel: "Funciona",
    estadoConservacao: "BOM",
    estadoConservacaoLabel: "Bom",
    doadorNome: "Doador Exemplo",
    doadorTelefone: "(11) 99999-0000",
    doadorEmail: "doador@exemplo.org",
    doadorBairro: "Centro",
    recebidoEm: null,
    criadoEm: "2026-11-25T15:00:00.000Z",
    atualizadoEm: "2026-11-25T15:00:00.000Z",
    ...overrides,
  };
}

export function makeAdminDetail(
  overrides: Partial<AdminEquipmentDetailDTO> = {},
): AdminEquipmentDetailDTO {
  const status: EquipmentStatus = overrides.status ?? "AGUARDANDO_AVALIACAO";
  const base = makeAdminListItem({ status, ...overrides });

  return {
    ...base,
    statusPhase: overrides.statusPhase ?? EQUIPMENT_STATUS_PHASES[status],
    isTerminal: overrides.isTerminal ?? isTerminalStatus(status),
    allowedNextStatuses:
      overrides.allowedNextStatuses ?? [...getAllowedNextStatuses(status)],
    descricao:
      overrides.descricao ??
      "Notebook em bom estado acompanhado de fonte original.",
    consentimentoPrivacidade: overrides.consentimentoPrivacidade ?? true,
    historico: overrides.historico ?? [
      {
        id: "22222222-2222-4222-8222-222222222222",
        statusAnterior: null,
        statusAnteriorLabel: null,
        statusNovo: status,
        statusNovoLabel: EQUIPMENT_STATUS_LABELS[status],
        operadorId: null,
        autorRotulo: "Comunidade",
        observacaoPublica: "Intenção registrada pela comunidade.",
        observacaoInterna: null,
        criadoEm: "2026-11-25T15:00:00.000Z",
      },
    ],
  };
}

export function makeListResult(
  overrides: Partial<ListEquipmentsAdminResult> = {},
): ListEquipmentsAdminResult {
  const porStatus = createEmptyStatusCounts();
  const items = overrides.items ?? [];
  for (const item of items) {
    porStatus[item.status] += 1;
  }

  return {
    items,
    pagination: overrides.pagination ?? {
      page: 1,
      pageSize: 20,
      totalItems: items.length,
      totalPages: Math.max(1, Math.ceil(items.length / 20)),
    },
    counts: overrides.counts ?? buildAdminStatusCounts(porStatus),
  };
}
