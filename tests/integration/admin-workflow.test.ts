import { randomUUID } from "node:crypto";
import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";
import type { AuthenticatedOperator } from "@/application/auth-service";
import {
  ProtocolCollisionError,
  type AdminEquipmentRecord,
  type AdminHistoryRecord,
  type AdminEquipmentListFilters,
  type AdminEquipmentListResult,
  type CreatePresencialEquipmentRecord,
  type CreatedPublicDonationRecord,
  type CreatePublicDonationRecord,
  type EquipmentAdminRepository,
  type EquipmentPublicRepository,
  type PublicProtocolLookupSource,
  type TransitionEquipmentStatusParams,
  createEmptyStatusCounts,
} from "@/application/equipment-repository";
import { createAdminEquipmentsHandlers } from "@/app/api/admin/equipamentos/route";
import { createAdminEquipmentDetailHandler } from "@/app/api/admin/equipamentos/[id]/route";
import { createAdminEquipmentStatusHandler } from "@/app/api/admin/equipamentos/[id]/status/route";
import { createDonationsHandler } from "@/app/api/doacoes/route";
import { createProtocolLookupHandler } from "@/app/api/protocolos/[codigo]/route";
import {
  DuplicateDonationError,
  NotFoundError,
  UnauthorizedError,
} from "@/domain/errors";

interface StoredEquipmentRow extends AdminEquipmentRecord {
  assinaturaDedup: string | null;
}

interface StoredHistoryRow extends AdminHistoryRecord {
  equipamentoId: string;
}

/**
 * Repositório em memória fiel às invariantes de atomicidade, máquina de estados,
 * projeção pública sem PII e filtros/paginação administrativas (Plano §7).
 */
class InMemoryAdminAndPublicRepository
  implements EquipmentPublicRepository, EquipmentAdminRepository
{
  readonly equipments: StoredEquipmentRow[] = [];
  readonly history: StoredHistoryRow[] = [];

  async createPublicDonation(
    data: CreatePublicDonationRecord,
  ): Promise<CreatedPublicDonationRecord> {
    const recentDuplicate = this.equipments.find(
      (item) =>
        item.assinaturaDedup === data.assinaturaDedup &&
        item.criadoEm >= data.dedupSince,
    );
    if (recentDuplicate) {
      throw new DuplicateDonationError();
    }

    if (this.equipments.some((item) => item.protocolo === data.protocolo)) {
      throw new ProtocolCollisionError();
    }

    const id = randomUUID();
    this.equipments.push({
      id,
      protocolo: data.protocolo,
      origem: "COMUNIDADE",
      status: "AGUARDANDO_AVALIACAO",
      doadorNome: data.doadorNome,
      doadorTelefone: data.doadorTelefone,
      doadorEmail: data.doadorEmail,
      doadorBairro: data.doadorBairro,
      categoria: data.categoria,
      marca: data.marca,
      modelo: data.modelo,
      condicaoFuncionamento: data.condicaoFuncionamento,
      estadoConservacao: data.estadoConservacao,
      descricao: data.descricao,
      consentimentoPrivacidade: true,
      assinaturaDedup: data.assinaturaDedup,
      recebidoEm: null,
      criadoEm: data.criadoEm,
      atualizadoEm: data.criadoEm,
    });

    this.history.push({
      id: randomUUID(),
      equipamentoId: id,
      statusAnterior: null,
      statusNovo: "AGUARDANDO_AVALIACAO",
      operadorId: null,
      autorRotulo: "Comunidade",
      observacaoPublica: data.initialHistoryObservacaoPublica,
      observacaoInterna: null,
      criadoEm: data.criadoEm,
    });

    return {
      protocolo: data.protocolo,
      status: "AGUARDANDO_AVALIACAO",
      criadoEm: data.criadoEm,
    };
  }

  async findPublicProtocolSource(
    protocolo: string,
  ): Promise<PublicProtocolLookupSource | null> {
    const found = this.equipments.find((item) => item.protocolo === protocolo);
    if (!found) {
      return null;
    }

    const itemHistory = this.history
      .filter((entry) => entry.equipamentoId === found.id)
      .sort((a, b) => a.criadoEm.getTime() - b.criadoEm.getTime());

    return {
      equipment: {
        protocolo: found.protocolo,
        status: found.status,
        categoria: found.categoria,
        marca: found.marca,
        modelo: found.modelo,
        criadoEm: found.criadoEm,
        atualizadoEm: found.atualizadoEm,
      },
      history: itemHistory.map((entry) => ({
        statusAnterior: entry.statusAnterior,
        statusNovo: entry.statusNovo,
        observacaoPublica: entry.observacaoPublica,
        criadoEm: entry.criadoEm,
      })),
    };
  }

  async listAdminEquipments(
    filters: AdminEquipmentListFilters,
  ): Promise<AdminEquipmentListResult> {
    const countsByStatus = createEmptyStatusCounts();
    for (const item of this.equipments) {
      countsByStatus[item.status] += 1;
    }

    const term = filters.q?.toLowerCase();
    const filtered = this.equipments
      .filter((item) => {
        if (filters.status && item.status !== filters.status) {
          return false;
        }
        if (filters.categoria && item.categoria !== filters.categoria) {
          return false;
        }
        if (term) {
          const matches = [
            item.protocolo,
            item.marca ?? "",
            item.modelo ?? "",
            item.doadorNome ?? "",
          ].some((field) => field.toLowerCase().includes(term));
          if (!matches) {
            return false;
          }
        }
        return true;
      })
      .sort((a, b) => b.criadoEm.getTime() - a.criadoEm.getTime());

    const offset = (filters.page - 1) * filters.pageSize;
    const paged = filtered.slice(offset, offset + filters.pageSize);

    return {
      items: paged.map((item) => ({ ...item })),
      totalItems: filtered.length,
      countsByStatus,
    };
  }

  async findAdminEquipmentById(id: string): Promise<{
    equipment: AdminEquipmentRecord;
    history: AdminHistoryRecord[];
  } | null> {
    const found = this.equipments.find((item) => item.id === id);
    if (!found) {
      return null;
    }

    const itemHistory = this.history
      .filter((entry) => entry.equipamentoId === found.id)
      .sort((a, b) => a.criadoEm.getTime() - b.criadoEm.getTime())
      .map((entry) => ({ ...entry }));

    return {
      equipment: { ...found },
      history: itemHistory,
    };
  }

  async transitionEquipmentStatus(
    params: TransitionEquipmentStatusParams,
  ): Promise<{
    equipment: AdminEquipmentRecord;
    history: AdminHistoryRecord[];
  }> {
    const found = this.equipments.find(
      (item) => item.id === params.equipmentId,
    );
    if (!found) {
      throw new NotFoundError("Equipamento não encontrado.");
    }

    params.validateForCurrentStatus(found.status);
    const previousStatus = found.status;
    const { novoStatus, observacaoPublica, observacaoInterna } = params.input;

    found.status = novoStatus;
    if (novoStatus === "RECEBIDO" && !found.recebidoEm) {
      found.recebidoEm = params.now;
    }
    found.atualizadoEm = params.now;

    this.history.push({
      id: randomUUID(),
      equipamentoId: found.id,
      statusAnterior: previousStatus,
      statusNovo: novoStatus,
      operadorId: params.operator.id,
      autorRotulo: params.operator.nome,
      observacaoPublica,
      observacaoInterna,
      criadoEm: params.now,
    });

    const itemHistory = this.history
      .filter((entry) => entry.equipamentoId === found.id)
      .sort((a, b) => a.criadoEm.getTime() - b.criadoEm.getTime())
      .map((entry) => ({ ...entry }));

    return {
      equipment: { ...found },
      history: itemHistory,
    };
  }

  async createPresencialEquipment(
    data: CreatePresencialEquipmentRecord,
  ): Promise<{
    equipment: AdminEquipmentRecord;
    history: AdminHistoryRecord[];
  }> {
    if (this.equipments.some((item) => item.protocolo === data.protocolo)) {
      throw new ProtocolCollisionError();
    }

    const id = randomUUID();
    const record: StoredEquipmentRow = {
      id,
      protocolo: data.protocolo,
      origem: "PRESENCIAL",
      status: "RECEBIDO",
      doadorNome: data.doadorNome,
      doadorTelefone: data.doadorTelefone,
      doadorEmail: data.doadorEmail,
      doadorBairro: data.doadorBairro,
      categoria: data.categoria,
      marca: data.marca,
      modelo: data.modelo,
      condicaoFuncionamento: data.condicaoFuncionamento,
      estadoConservacao: data.estadoConservacao,
      descricao: data.descricao,
      consentimentoPrivacidade: false,
      assinaturaDedup: null,
      recebidoEm: data.criadoEm,
      criadoEm: data.criadoEm,
      atualizadoEm: data.criadoEm,
    };
    this.equipments.push(record);

    const historyRow: StoredHistoryRow = {
      id: randomUUID(),
      equipamentoId: id,
      statusAnterior: null,
      statusNovo: "RECEBIDO",
      operadorId: data.operadorId,
      autorRotulo: data.autorRotulo,
      observacaoPublica: data.observacaoPublica,
      observacaoInterna: data.observacaoInterna,
      criadoEm: data.criadoEm,
    };
    this.history.push(historyRow);

    return {
      equipment: { ...record },
      history: [{ ...historyRow }],
    };
  }
}

const DEFAULT_OPERATOR: AuthenticatedOperator = {
  id: randomUUID(),
  nome: "Carlos Operador",
  email: "carlos@maosdeajudar.org.br",
};

function createAdminTestContext(options?: {
  initialTime?: Date;
  generateProtocol?: () => string;
}) {
  let currentTime = new Date(
    (options?.initialTime ?? new Date("2026-11-26T10:00:00.000Z")).getTime(),
  );
  const repo = new InMemoryAdminAndPublicRepository();

  const authenticate = async (request: NextRequest) => {
    const authHeader = request.headers.get("x-test-operator");
    if (authHeader === "valid") {
      return DEFAULT_OPERATOR;
    }
    throw new UnauthorizedError();
  };

  const POST_DONATION = createDonationsHandler({
    resolveDeps: () => ({
      repo,
      now: () => new Date(currentTime),
      generateProtocol: options?.generateProtocol,
    }),
  });

  const GET_PROTOCOL = createProtocolLookupHandler({
    resolveDeps: () => ({ repo }),
  });

  const adminListAndCreate = createAdminEquipmentsHandlers({
    authenticate,
    resolveListDeps: () => ({ repo }),
    resolveCreateDeps: () => ({
      repo,
      now: () => new Date(currentTime),
      generateProtocol: options?.generateProtocol,
    }),
  });

  const GET_ADMIN_DETAIL = createAdminEquipmentDetailHandler({
    authenticate,
    resolveDeps: () => ({ repo }),
  });

  const PATCH_ADMIN_STATUS = createAdminEquipmentStatusHandler({
    authenticate,
    resolveDeps: () => ({
      repo,
      now: () => new Date(currentTime),
    }),
  });

  return {
    repo,
    POST_DONATION,
    GET_PROTOCOL,
    GET_ADMIN_LIST: adminListAndCreate.GET,
    POST_ADMIN_PRESENCIAL: adminListAndCreate.POST,
    GET_ADMIN_DETAIL,
    PATCH_ADMIN_STATUS,
    advanceTime(ms: number) {
      currentTime = new Date(currentTime.getTime() + ms);
    },
  };
}

function makeRequest(
  url: string,
  options?: {
    method?: string;
    authenticated?: boolean;
    body?: unknown;
    origin?: string;
  },
): NextRequest {
  const headers: Record<string, string> = {
    host: "localhost:3000",
  };

  if (options?.authenticated !== false) {
    headers["x-test-operator"] = "valid";
  }

  if (options?.method === "POST" || options?.method === "PATCH") {
    headers["content-type"] = "application/json";
    headers.origin = options.origin ?? "http://localhost:3000";
  }

  return new NextRequest(url, {
    method: options?.method ?? "GET",
    headers,
    body:
      options?.body !== undefined
        ? typeof options.body === "string"
          ? options.body
          : JSON.stringify(options.body)
        : undefined,
  });
}

describe("Fluxo administrativo da organização social", () => {
  it("bloqueia todas as rotas administrativas sem sessão autenticada (401) e valida origem CSRF (403)", async () => {
    const {
      GET_ADMIN_LIST,
      POST_ADMIN_PRESENCIAL,
      GET_ADMIN_DETAIL,
      PATCH_ADMIN_STATUS,
    } = createAdminTestContext();

    const randomId = randomUUID();

    const unauthList = await GET_ADMIN_LIST(
      makeRequest("http://localhost:3000/api/admin/equipamentos", {
        authenticated: false,
      }),
    );
    expect(unauthList.status).toBe(401);
    expect(unauthList.headers.get("cache-control")).toBe("no-store");

    const unauthCreate = await POST_ADMIN_PRESENCIAL(
      makeRequest("http://localhost:3000/api/admin/equipamentos", {
        method: "POST",
        authenticated: false,
        body: {},
      }),
    );
    expect(unauthCreate.status).toBe(401);
    expect(unauthCreate.headers.get("cache-control")).toBe("no-store");

    const unauthDetail = await GET_ADMIN_DETAIL(
      makeRequest(`http://localhost:3000/api/admin/equipamentos/${randomId}`, {
        authenticated: false,
      }),
      { params: Promise.resolve({ id: randomId }) },
    );
    expect(unauthDetail.status).toBe(401);
    expect(unauthDetail.headers.get("cache-control")).toBe("no-store");

    const unauthPatch = await PATCH_ADMIN_STATUS(
      makeRequest(
        `http://localhost:3000/api/admin/equipamentos/${randomId}/status`,
        {
          method: "PATCH",
          authenticated: false,
          body: { novoStatus: "EM_ANALISE" },
        },
      ),
      { params: Promise.resolve({ id: randomId }) },
    );
    expect(unauthPatch.status).toBe(401);
    expect(unauthPatch.headers.get("cache-control")).toBe("no-store");

    // Proteção CSRF em mutações administrativas
    const csrfPost = await POST_ADMIN_PRESENCIAL(
      makeRequest("http://localhost:3000/api/admin/equipamentos", {
        method: "POST",
        origin: "https://evil.example",
        body: {},
      }),
    );
    expect(csrfPost.status).toBe(403);

    const csrfPatch = await PATCH_ADMIN_STATUS(
      makeRequest(
        `http://localhost:3000/api/admin/equipamentos/${randomId}/status`,
        {
          method: "PATCH",
          origin: "https://evil.example",
          body: { novoStatus: "EM_ANALISE" },
        },
      ),
      { params: Promise.resolve({ id: randomId }) },
    );
    expect(csrfPatch.status).toBe(403);
  });

  it("exibe contadores corretos, filtra por status/categoria/busca e aplica paginação limitada a 50 itens", async () => {
    const {
      repo,
      POST_DONATION,
      POST_ADMIN_PRESENCIAL,
      GET_ADMIN_LIST,
      advanceTime,
    } = createAdminTestContext();

    // Cria 2 doações da comunidade
    await POST_DONATION(
      makeRequest("http://localhost:3000/api/doacoes", {
        method: "POST",
        authenticated: false,
        body: {
          doadorNome: "Maria Silva",
          doadorTelefone: "(11) 98765-4321",
          doadorEmail: null,
          doadorBairro: "Centro",
          categoria: "COMPUTADOR_NOTEBOOK",
          marca: "Dell",
          modelo: "Latitude 5420",
          condicaoFuncionamento: "FUNCIONA",
          estadoConservacao: "BOM",
          descricao: "Notebook funcionando perfeitamente com carregador.",
          consentimentoPrivacidade: true,
        },
      }),
    );

    advanceTime(60_000);
    await POST_DONATION(
      makeRequest("http://localhost:3000/api/doacoes", {
        method: "POST",
        authenticated: false,
        body: {
          doadorNome: "João Santos",
          doadorTelefone: null,
          doadorEmail: "joao@exemplo.org",
          doadorBairro: "Vila Nova",
          categoria: "MONITOR_TV",
          marca: "LG",
          modelo: "24MK430H",
          condicaoFuncionamento: "NAO_LIGA_DEFEITO",
          estadoConservacao: "REGULAR",
          descricao: "Monitor LED 24 polegadas que não liga após queda de luz.",
          consentimentoPrivacidade: true,
        },
      }),
    );

    // Cria 1 recebimento presencial (status inicial RECEBIDO)
    advanceTime(60_000);
    const presencialRes = await POST_ADMIN_PRESENCIAL(
      makeRequest("http://localhost:3000/api/admin/equipamentos", {
        method: "POST",
        body: {
          doadorNome: null,
          doadorTelefone: null,
          doadorEmail: null,
          doadorBairro: null,
          categoria: "CELULAR_TABLET",
          marca: "Samsung",
          modelo: "Galaxy A10",
          condicaoFuncionamento: "FUNCIONA_PARCIALMENTE",
          estadoConservacao: "REGULAR",
          descricao: "Smartphone entregue no balcão com tela trincada.",
        },
      }),
    );
    expect(presencialRes.status).toBe(201);

    // Listagem geral com paginação (pageSize=2)
    const listPage1 = await GET_ADMIN_LIST(
      makeRequest(
        "http://localhost:3000/api/admin/equipamentos?page=1&pageSize=2",
      ),
    );
    expect(listPage1.status).toBe(200);
    expect(listPage1.headers.get("cache-control")).toBe("no-store");
    const bodyPage1 = await listPage1.json();

    expect(bodyPage1.items).toHaveLength(2);
    expect(bodyPage1.pagination).toEqual({
      page: 1,
      pageSize: 2,
      totalItems: 3,
      totalPages: 2,
    });
    expect(bodyPage1.counts.total).toBe(3);
    expect(bodyPage1.counts.intencoesPendentes).toBe(2);
    expect(bodyPage1.counts.recebidosEmTriagem).toBe(1);
    expect(bodyPage1.counts.efetivamenteDestinados).toBe(0);
    expect(bodyPage1.counts.porStatus.AGUARDANDO_AVALIACAO).toBe(2);
    expect(bodyPage1.counts.porStatus.RECEBIDO).toBe(1);

    // Mais recente primeiro
    expect(bodyPage1.items[0].origem).toBe("PRESENCIAL");

    // Filtro por status + categoria
    const filteredStatus = await GET_ADMIN_LIST(
      makeRequest(
        "http://localhost:3000/api/admin/equipamentos?status=AGUARDANDO_AVALIACAO&categoria=MONITOR_TV",
      ),
    );
    const filteredStatusBody = await filteredStatus.json();
    expect(filteredStatusBody.items).toHaveLength(1);
    expect(filteredStatusBody.items[0].doadorNome).toBe("João Santos");
    // Contadores globais permanecem íntegros mesmo com filtro ativo
    expect(filteredStatusBody.counts.total).toBe(3);

    // Busca por termo (protocolo, marca/modelo ou doador)
    const targetProtocol = repo.equipments[0]!.protocolo;
    const searchByProtocol = await GET_ADMIN_LIST(
      makeRequest(
        `http://localhost:3000/api/admin/equipamentos?q=${encodeURIComponent(targetProtocol)}`,
      ),
    );
    const searchByProtocolBody = await searchByProtocol.json();
    expect(searchByProtocolBody.items).toHaveLength(1);
    expect(searchByProtocolBody.items[0].doadorNome).toBe("Maria Silva");

    // Rejeita pageSize acima de 50
    const invalidPageSize = await GET_ADMIN_LIST(
      makeRequest("http://localhost:3000/api/admin/equipamentos?pageSize=51"),
    );
    expect(invalidPageSize.status).toBe(400);
  });

  it("executa detalhe completo, transições válidas com recebidoEm, rejeita transições ilegais e isola notas públicas vs. internas", async () => {
    const {
      repo,
      POST_DONATION,
      GET_PROTOCOL,
      GET_ADMIN_DETAIL,
      PATCH_ADMIN_STATUS,
      advanceTime,
    } = createAdminTestContext();

    const donationRes = await POST_DONATION(
      makeRequest("http://localhost:3000/api/doacoes", {
        method: "POST",
        authenticated: false,
        body: {
          doadorNome: "Fernanda Costa",
          doadorTelefone: "(11) 99999-1111",
          doadorEmail: "fernanda@exemplo.org",
          doadorBairro: "Pinheiros",
          categoria: "COMPUTADOR_NOTEBOOK",
          marca: "Lenovo",
          modelo: "ThinkPad T480",
          condicaoFuncionamento: "FUNCIONA",
          estadoConservacao: "BOM",
          descricao: "Notebook corporativo antigo funcionando com SSD.",
          consentimentoPrivacidade: true,
        },
      }),
    );
    expect(donationRes.status).toBe(201);
    const equipment = repo.equipments[0]!;

    // Detalhe administrativo completo
    const detailRes = await GET_ADMIN_DETAIL(
      makeRequest(`http://localhost:3000/api/admin/equipamentos/${equipment.id}`),
      { params: Promise.resolve({ id: equipment.id }) },
    );
    expect(detailRes.status).toBe(200);
    expect(detailRes.headers.get("cache-control")).toBe("no-store");
    const detailBody = await detailRes.json();
    expect(detailBody.equipment.doadorNome).toBe("Fernanda Costa");
    expect(detailBody.equipment.doadorTelefone).toBe("(11) 99999-1111");
    expect(detailBody.equipment.doadorEmail).toBe("fernanda@exemplo.org");
    expect(detailBody.equipment.doadorBairro).toBe("Pinheiros");
    expect(detailBody.equipment.allowedNextStatuses).toEqual([
      "EM_ANALISE",
      "RECEBIDO",
      "CANCELADO",
    ]);
    expect(detailBody.equipment.historico).toHaveLength(1);

    // UUID inválido ou inexistente retorna 404 genérico
    const invalidIdRes = await GET_ADMIN_DETAIL(
      makeRequest("http://localhost:3000/api/admin/equipamentos/id-invalido"),
      { params: Promise.resolve({ id: "id-invalido" }) },
    );
    expect(invalidIdRes.status).toBe(404);

    // Tentativa ilegal de pular RECEBIDO (AGUARDANDO_AVALIACAO -> ENCAMINHADO_DOACAO) deve falhar com 422
    const skipReceivedRes = await PATCH_ADMIN_STATUS(
      makeRequest(
        `http://localhost:3000/api/admin/equipamentos/${equipment.id}/status`,
        {
          method: "PATCH",
          body: {
            novoStatus: "ENCAMINHADO_DOACAO",
            observacaoInterna: "Tentativa indevida de pular recebimento físico.",
          },
        },
      ),
      { params: Promise.resolve({ id: equipment.id }) },
    );
    expect(skipReceivedRes.status).toBe(422);
    const skipBody = await skipReceivedRes.json();
    expect(skipBody.error.code).toBe("INVALID_STATUS_TRANSITION");
    expect(repo.equipments[0]?.status).toBe("AGUARDANDO_AVALIACAO");

    // Transição 1: AGUARDANDO_AVALIACAO -> EM_ANALISE
    advanceTime(60_000);
    const toAnalysis = await PATCH_ADMIN_STATUS(
      makeRequest(
        `http://localhost:3000/api/admin/equipamentos/${equipment.id}/status`,
        {
          method: "PATCH",
          body: {
            novoStatus: "EM_ANALISE",
            observacaoInterna: "Contato feito via WhatsApp para retirada terça.",
            observacaoPublica: "Nossa equipe entrou em contato para combinar a entrega.",
          },
        },
      ),
      { params: Promise.resolve({ id: equipment.id }) },
    );
    expect(toAnalysis.status).toBe(200);
    const analysisBody = await toAnalysis.json();
    expect(analysisBody.equipment.status).toBe("EM_ANALISE");
    expect(analysisBody.equipment.recebidoEm).toBeNull();

    // Transição 2: EM_ANALISE -> RECEBIDO (registra recebidoEm automaticamente)
    advanceTime(60_000);
    const toReceived = await PATCH_ADMIN_STATUS(
      makeRequest(
        `http://localhost:3000/api/admin/equipamentos/${equipment.id}/status`,
        {
          method: "PATCH",
          body: {
            novoStatus: "RECEBIDO",
            observacaoInterna: "Entregue na sede sem arranhões na tela.",
            observacaoPublica: "Equipamento recebido fisicamente para avaliação técnica.",
          },
        },
      ),
      { params: Promise.resolve({ id: equipment.id }) },
    );
    expect(toReceived.status).toBe(200);
    const receivedBody = await toReceived.json();
    expect(receivedBody.equipment.status).toBe("RECEBIDO");
    expect(receivedBody.equipment.recebidoEm).toBeTruthy();

    // Transição 3: RECEBIDO -> APROVADO_REAPROVEITAMENTO
    advanceTime(60_000);
    const toApproved = await PATCH_ADMIN_STATUS(
      makeRequest(
        `http://localhost:3000/api/admin/equipamentos/${equipment.id}/status`,
        {
          method: "PATCH",
          body: {
            novoStatus: "APROVADO_REAPROVEITAMENTO",
            observacaoInterna: "Sistema reinstalado com Linux Educacional.",
          },
        },
      ),
      { params: Promise.resolve({ id: equipment.id }) },
    );
    expect(toApproved.status).toBe(200);

    // Transição 4: APROVADO_REAPROVEITAMENTO -> ENCAMINHADO_DOACAO exige motivo obrigatório >= 10 chars
    advanceTime(60_000);
    const missingReason = await PATCH_ADMIN_STATUS(
      makeRequest(
        `http://localhost:3000/api/admin/equipamentos/${equipment.id}/status`,
        {
          method: "PATCH",
          body: {
            novoStatus: "ENCAMINHADO_DOACAO",
            observacaoInterna: "Curta",
          },
        },
      ),
      { params: Promise.resolve({ id: equipment.id }) },
    );
    expect(missingReason.status).toBe(400);
    const missingReasonBody = await missingReason.json();
    expect(missingReasonBody.error.code).toBe("VALIDATION_ERROR");

    // Transição final válida com motivo interno sigiloso e nota pública
    const toDonated = await PATCH_ADMIN_STATUS(
      makeRequest(
        `http://localhost:3000/api/admin/equipamentos/${equipment.id}/status`,
        {
          method: "PATCH",
          body: {
            novoStatus: "ENCAMINHADO_DOACAO",
            observacaoInterna:
              "Termo de entrega #42 assinado pela Escola Comunitária Sul.",
            observacaoPublica:
              "Equipamento encaminhado para uso educacional em projeto social.",
          },
        },
      ),
      { params: Promise.resolve({ id: equipment.id }) },
    );
    expect(toDonated.status).toBe(200);
    const donatedBody = await toDonated.json();
    expect(donatedBody.equipment.status).toBe("ENCAMINHADO_DOACAO");
    expect(donatedBody.equipment.isTerminal).toBe(true);
    expect(donatedBody.equipment.allowedNextStatuses).toEqual([]);
    expect(donatedBody.equipment.historico).toHaveLength(5);

    // Tentativa de alterar estado terminal deve retornar 422
    const mutateTerminal = await PATCH_ADMIN_STATUS(
      makeRequest(
        `http://localhost:3000/api/admin/equipamentos/${equipment.id}/status`,
        {
          method: "PATCH",
          body: {
            novoStatus: "ENCAMINHADO_RECICLAGEM",
            observacaoInterna: "Tentando reverter estado terminal proibido.",
          },
        },
      ),
      { params: Promise.resolve({ id: equipment.id }) },
    );
    expect(mutateTerminal.status).toBe(422);

    // Verificação cruzada com consulta pública por protocolo:
    // Observação pública aparece; observação interna, autor e PII nunca aparecem.
    const publicLookup = await GET_PROTOCOL(
      new NextRequest(
        `http://localhost:3000/api/protocolos/${equipment.protocolo}`,
      ),
      { params: Promise.resolve({ codigo: equipment.protocolo }) },
    );
    expect(publicLookup.status).toBe(200);
    const publicBody = await publicLookup.json();
    expect(publicBody.protocol.status).toBe("ENCAMINHADO_DOACAO");
    expect(publicBody.protocol.historico).toHaveLength(5);

    const publicJson = JSON.stringify(publicBody);
    expect(publicJson).toContain(
      "Equipamento encaminhado para uso educacional em projeto social.",
    );
    expect(publicJson).not.toContain("Termo de entrega #42");
    expect(publicJson).not.toContain("Entregue na sede sem arranhões");
    expect(publicJson).not.toContain("Fernanda Costa");
    expect(publicJson).not.toContain("Carlos Operador");
    expect(publicJson).not.toContain("observacaoInterna");
  });

  it("permite cadastro presencial iniciando em RECEBIDO (com e sem doador) e transição de CANCELADO / ENCAMINHADO_RECICLAGEM", async () => {
    const generatedCodes = [
      "ECO-2026-22222222",
      "ECO-2026-22222222",
      "ECO-2026-33333333",
    ];
    let codeIndex = 0;

    const {
      repo,
      POST_ADMIN_PRESENCIAL,
      PATCH_ADMIN_STATUS,
      GET_PROTOCOL,
      advanceTime,
    } = createAdminTestContext({
      generateProtocol: () => generatedCodes[codeIndex++] ?? "ECO-2026-44444444",
    });

    // 1. Cadastro presencial anônimo
    const firstPresencial = await POST_ADMIN_PRESENCIAL(
      makeRequest("http://localhost:3000/api/admin/equipamentos", {
        method: "POST",
        body: {
          doadorNome: null,
          doadorTelefone: null,
          doadorEmail: null,
          doadorBairro: null,
          categoria: "IMPRESSORA_PERIFERICO",
          marca: "HP",
          modelo: "DeskJet 2774",
          condicaoFuncionamento: "NAO_LIGA_DEFEITO",
          estadoConservacao: "RUIM_AVARIADO",
          descricao: "Impressora entregue presencialmente com placa queimada.",
          observacaoInterna: "Recebida no mutirão presencial de sábado.",
        },
      }),
    );
    expect(firstPresencial.status).toBe(201);
    const firstBody = await firstPresencial.json();
    expect(firstBody.equipment.origem).toBe("PRESENCIAL");
    expect(firstBody.equipment.status).toBe("RECEBIDO");
    expect(firstBody.equipment.protocolo).toBe("ECO-2026-22222222");
    expect(firstBody.equipment.recebidoEm).toBeTruthy();
    expect(firstBody.equipment.historico).toHaveLength(1);
    expect(firstBody.equipment.historico[0].autorRotulo).toBe(
      DEFAULT_OPERATOR.nome,
    );

    // 2. Segundo cadastro presencial testa retry automático em colisão de protocolo
    advanceTime(30_000);
    const secondPresencial = await POST_ADMIN_PRESENCIAL(
      makeRequest("http://localhost:3000/api/admin/equipamentos", {
        method: "POST",
        body: {
          doadorNome: "Pedro Henrique",
          doadorTelefone: "(11) 91234-5678",
          doadorEmail: null,
          doadorBairro: "Mooca",
          categoria: "COMPONENTES_PECAS",
          marca: null,
          modelo: null,
          condicaoFuncionamento: "NAO_SEI_INFORMAR",
          estadoConservacao: "REGULAR",
          descricao: "Fontes ATX e cabos de força diversos entregues no balcão.",
        },
      }),
    );
    expect(secondPresencial.status).toBe(201);
    const secondBody = await secondPresencial.json();
    expect(secondBody.equipment.protocolo).toBe("ECO-2026-33333333");

    // 3. Item presencial inviável pode ir direto de RECEBIDO -> ENCAMINHADO_RECICLAGEM
    advanceTime(30_000);
    const recycleRes = await PATCH_ADMIN_STATUS(
      makeRequest(
        `http://localhost:3000/api/admin/equipamentos/${firstBody.equipment.id}/status`,
        {
          method: "PATCH",
          body: {
            novoStatus: "ENCAMINHADO_RECICLAGEM",
            observacaoPublica:
              "Item sem viabilidade de reparo encaminhado para reciclagem certificada.",
          },
        },
      ),
      { params: Promise.resolve({ id: firstBody.equipment.id }) },
    );
    expect(recycleRes.status).toBe(200);
    const recycleBody = await recycleRes.json();
    expect(recycleBody.equipment.status).toBe("ENCAMINHADO_RECICLAGEM");
    expect(recycleBody.equipment.isTerminal).toBe(true);

    // Consulta pública do protocolo presencial funciona normalmente sem expor observacaoInterna
    const publicRes = await GET_PROTOCOL(
      new NextRequest(
        `http://localhost:3000/api/protocolos/${firstBody.equipment.protocolo}`,
      ),
      { params: Promise.resolve({ codigo: firstBody.equipment.protocolo }) },
    );
    expect(publicRes.status).toBe(200);
    const publicJson = JSON.stringify(await publicRes.json());
    expect(publicJson).toContain(
      "Item sem viabilidade de reparo encaminhado para reciclagem certificada.",
    );
    expect(publicJson).not.toContain("mutirão presencial");
    expect(repo.equipments).toHaveLength(2);
  });
});
