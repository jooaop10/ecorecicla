import { randomUUID } from "node:crypto";
import { NextRequest } from "next/server";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import {
  ProtocolCollisionError,
  type CreatedPublicDonationRecord,
  type CreatePublicDonationRecord,
  type EquipmentPublicRepository,
  type PublicProtocolLookupSource,
} from "@/application/equipment-repository";
import { createDonationsHandler } from "@/app/api/doacoes/route";
import { createProtocolLookupHandler } from "@/app/api/protocolos/[codigo]/route";
import { loadInitialProtocolLookup } from "@/app/consultar/page";
import DoarPage from "@/app/doar/page";
import HomePage from "@/app/page";
import { ProtocolLookup } from "@/components/protocol-lookup";
import { DEDUP_WINDOW_MINUTES } from "@/domain/equipment-rules";
import type { EquipmentStatus } from "@/domain/equipment-status";
import { DuplicateDonationError } from "@/domain/errors";
import { createRateLimiter } from "@/infrastructure/security/rate-limit";

interface StoredEquipmentRow {
  id: string;
  protocolo: string;
  origem: "COMUNIDADE" | "PRESENCIAL";
  status: EquipmentStatus;
  doadorNome: string | null;
  doadorTelefone: string | null;
  doadorEmail: string | null;
  doadorBairro: string | null;
  categoria: CreatePublicDonationRecord["categoria"];
  marca: string | null;
  modelo: string | null;
  condicaoFuncionamento: CreatePublicDonationRecord["condicaoFuncionamento"];
  estadoConservacao: CreatePublicDonationRecord["estadoConservacao"];
  descricao: string;
  consentimentoPrivacidade: boolean;
  assinaturaDedup: string;
  criadoEm: Date;
  atualizadoEm: Date;
}

interface StoredHistoryRow {
  id: string;
  equipamentoId: string;
  statusAnterior: EquipmentStatus | null;
  statusNovo: EquipmentStatus;
  operadorId: string | null;
  autorRotulo: string;
  observacaoPublica: string | null;
  observacaoInterna: string | null;
  criadoEm: Date;
}

/**
 * Repositório em memória fiel às invariantes de atomicidade, unicidade e projeção pública (Plano §7).
 */
class InMemoryEquipmentRepository implements EquipmentPublicRepository {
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

    const protocolCollision = this.equipments.some(
      (item) => item.protocolo === data.protocolo,
    );
    if (protocolCollision) {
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
}

const VALID_PAYLOAD = {
  doadorNome: "Maria Silva",
  doadorTelefone: "(11) 98765-4321",
  doadorEmail: "maria@exemplo.org",
  doadorBairro: "Jardim Paulista",
  categoria: "COMPUTADOR_NOTEBOOK",
  marca: "Dell",
  modelo: "Inspiron 15",
  condicaoFuncionamento: "FUNCIONA_PARCIALMENTE",
  estadoConservacao: "REGULAR",
  descricao:
    "Notebook ligando normalmente, bateria dura poucos minutos, acompanha carregador.",
  consentimentoPrivacidade: true,
};

function createTestContext(
  initialTime = new Date("2026-11-25T18:30:00.000Z"),
  options?: {
    generateProtocol?: () => string;
    donationsMaxRequests?: number;
    lookupMaxRequests?: number;
  },
) {
  let currentTime = new Date(initialTime.getTime());
  const repo = new InMemoryEquipmentRepository();

  const POST_DONATION = createDonationsHandler({
    resolveDeps: () => ({
      repo,
      now: () => new Date(currentTime),
      generateProtocol: options?.generateProtocol,
    }),
    rateLimiter: createRateLimiter({
      maxRequests: options?.donationsMaxRequests ?? 20,
      windowMs: 60_000,
      now: () => currentTime.getTime(),
    }),
  });

  const GET_PROTOCOL = createProtocolLookupHandler({
    resolveDeps: () => ({ repo }),
    rateLimiter: createRateLimiter({
      maxRequests: options?.lookupMaxRequests ?? 30,
      windowMs: 60_000,
      now: () => currentTime.getTime(),
    }),
  });

  return {
    repo,
    POST_DONATION,
    GET_PROTOCOL,
    advanceTime(ms: number) {
      currentTime = new Date(currentTime.getTime() + ms);
    },
  };
}

function makePostDonationRequest(
  body: unknown,
  headers?: Record<string, string>,
): NextRequest {
  return new NextRequest("http://localhost:3000/api/doacoes", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      origin: "http://localhost:3000",
      host: "localhost:3000",
      ...headers,
    },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

async function callProtocolLookup(
  GET_PROTOCOL: ReturnType<typeof createProtocolLookupHandler>,
  codigo: string,
  headers?: Record<string, string>,
) {
  return GET_PROTOCOL(
    new NextRequest(
      `http://localhost:3000/api/protocolos/${encodeURIComponent(codigo)}`,
      {
        method: "GET",
        headers,
      },
    ),
    { params: Promise.resolve({ codigo }) },
  );
}

describe("Fluxo público completo", () => {
  it("renderiza página inicial educativa com ECOENG, Projeto Mãos de Ajudar, ODS e links principais", () => {
    const html = renderToStaticMarkup(HomePage());

    expect(html).toContain("EcoRecicla");
    expect(html).toContain("ECOENG");
    expect(html).toContain("Projeto Mãos de Ajudar");
    expect(html).toContain("ODS 12");
    expect(html).toContain("ODS 4");
    expect(html).toContain("ODS 17");
    expect(html).toContain('href="/doar"');
    expect(html).toContain('href="/consultar"');
  });

  it("registra intenção de doação, cria histórico inicial e permite consulta pública sem PII nem notas internas", async () => {
    const { repo, POST_DONATION, GET_PROTOCOL } = createTestContext();

    const createResponse = await POST_DONATION(
      makePostDonationRequest(VALID_PAYLOAD),
    );
    expect(createResponse.status).toBe(201);
    expect(createResponse.headers.get("cache-control")).toBe("no-store");

    const createBody = await createResponse.json();
    expect(createBody.donation.protocolo).toMatch(
      /^ECO-2026-[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{8}$/,
    );
    expect(createBody.donation.status).toBe("AGUARDANDO_AVALIACAO");
    expect(createBody.donation.statusLabel).toBe("Aguardando avaliação");
    expect(createBody.donation.mensagem.toLowerCase()).toContain(
      "intenção de doação",
    );

    expect(repo.equipments).toHaveLength(1);
    expect(repo.history).toHaveLength(1);
    expect(repo.equipments[0]?.origem).toBe("COMUNIDADE");
    expect(repo.equipments[0]?.status).toBe("AGUARDANDO_AVALIACAO");
    expect(repo.history[0]?.autorRotulo).toBe("Comunidade");

    // Simula atualização administrativa com observação interna sigilosa e observação pública
    const equip = repo.equipments[0]!;
    equip.status = "EM_ANALISE";
    equip.atualizadoEm = new Date("2026-11-25T19:00:00.000Z");
    repo.history.push({
      id: randomUUID(),
      equipamentoId: equip.id,
      statusAnterior: "AGUARDANDO_AVALIACAO",
      statusNovo: "EM_ANALISE",
      operadorId: randomUUID(),
      autorRotulo: "Ana Operadora",
      observacaoPublica: "Entramos em contato para combinar a entrega.",
      observacaoInterna:
        "Nota interna sigilosa: combinar retirada após às 18h.",
      criadoEm: new Date("2026-11-25T19:00:00.000Z"),
    });

    // Consulta pública aceita código com espaços e minúsculas
    const lookupResponse = await callProtocolLookup(
      GET_PROTOCOL,
      `  ${equip.protocolo.toLowerCase()} `,
    );
    expect(lookupResponse.status).toBe(200);
    expect(lookupResponse.headers.get("cache-control")).toBe("no-store");

    const lookupBody = await lookupResponse.json();
    expect(lookupBody.protocol.protocolo).toBe(equip.protocolo);
    expect(lookupBody.protocol.status).toBe("EM_ANALISE");
    expect(lookupBody.protocol.categoriaLabel).toBe("Computador / Notebook");
    expect(lookupBody.protocol.marca).toBe("Dell");
    expect(lookupBody.protocol.modelo).toBe("Inspiron 15");
    expect(lookupBody.protocol.historico).toHaveLength(2);
    expect(lookupBody.protocol.historico[1]?.observacaoPublica).toBe(
      "Entramos em contato para combinar a entrega.",
    );

    // Asserção explícita anti-PII e anti-vazamento de notas internas
    const serialized = JSON.stringify(lookupBody);
    expect(serialized).not.toContain("doadorNome");
    expect(serialized).not.toContain("doadorTelefone");
    expect(serialized).not.toContain("doadorEmail");
    expect(serialized).not.toContain("doadorBairro");
    expect(serialized).not.toContain("observacaoInterna");
    expect(serialized).not.toContain("operadorId");
    expect(serialized).not.toContain("autorRotulo");
    expect(serialized).not.toContain("assinaturaDedup");
    expect(serialized).not.toContain("Maria Silva");
    expect(serialized).not.toContain("98765-4321");
    expect(serialized).not.toContain("maria@exemplo.org");
    expect(serialized).not.toContain("Jardim Paulista");
    expect(serialized).not.toContain("Nota interna sigilosa");
    expect(serialized).not.toContain("Ana Operadora");
  });

  it("rejeita payload inválido, mass assignment e duplicidade na janela de 5 minutos", async () => {
    const { repo, POST_DONATION, advanceTime } = createTestContext();

    // Campos inválidos / faltando
    const invalidRes = await POST_DONATION(
      makePostDonationRequest({
        doadorNome: "A",
        doadorTelefone: "123",
        doadorEmail: "email-invalido",
        doadorBairro: "",
        categoria: "COMPUTADOR_NOTEBOOK",
        condicaoFuncionamento: "FUNCIONA",
        estadoConservacao: "BOM",
        descricao: "curta",
        consentimentoPrivacidade: false,
      }),
    );
    expect(invalidRes.status).toBe(400);
    const invalidBody = await invalidRes.json();
    expect(invalidBody.error.code).toBe("VALIDATION_ERROR");
    expect(invalidBody.error.fieldErrors.doadorNome).toBeDefined();
    expect(invalidBody.error.fieldErrors.doadorTelefone).toBeDefined();
    expect(invalidBody.error.fieldErrors.doadorEmail).toBeDefined();
    expect(invalidBody.error.fieldErrors.doadorBairro).toBeDefined();
    expect(invalidBody.error.fieldErrors.descricao).toBeDefined();
    expect(invalidBody.error.fieldErrors.consentimentoPrivacidade).toBeDefined();
    expect(repo.equipments).toHaveLength(0);

    // Ausência simultânea de telefone e e-mail
    const missingContactRes = await POST_DONATION(
      makePostDonationRequest({
        ...VALID_PAYLOAD,
        doadorTelefone: "",
        doadorEmail: "   ",
      }),
    );
    expect(missingContactRes.status).toBe(400);
    const missingContactBody = await missingContactRes.json();
    expect(missingContactBody.error.fieldErrors.doadorTelefone).toBeDefined();
    expect(missingContactBody.error.fieldErrors.doadorEmail).toBeDefined();
    expect(repo.equipments).toHaveLength(0);

    // Mass assignment (tentativa de forçar status RECEBIDO)
    const massAssignmentRes = await POST_DONATION(
      makePostDonationRequest({
        ...VALID_PAYLOAD,
        status: "RECEBIDO",
      }),
    );
    expect(massAssignmentRes.status).toBe(400);
    expect(repo.equipments).toHaveLength(0);

    // JSON malformado
    const malformedRes = await POST_DONATION(
      makePostDonationRequest("{json-invalido"),
    );
    expect(malformedRes.status).toBe(400);

    // Primeiro envio válido
    const firstRes = await POST_DONATION(
      makePostDonationRequest(VALID_PAYLOAD),
    );
    expect(firstRes.status).toBe(201);
    expect(repo.equipments).toHaveLength(1);

    // Reenvio idêntico dentro de 5 minutos deve ser bloqueado (409)
    advanceTime(60 * 1000);
    const duplicateRes = await POST_DONATION(
      makePostDonationRequest({
        ...VALID_PAYLOAD,
        doadorEmail: "MARIA@EXEMPLO.ORG",
        descricao:
          "  Notebook   ligando normalmente, bateria dura poucos minutos, acompanha carregador. ",
      }),
    );
    expect(duplicateRes.status).toBe(409);
    const duplicateBody = await duplicateRes.json();
    expect(duplicateBody.error.code).toBe("DUPLICATE_DONATION");
    expect(repo.equipments).toHaveLength(1);

    // Após a janela de 5 minutos, o envio volta a ser permitido
    advanceTime(DEDUP_WINDOW_MINUTES * 60 * 1000);
    const afterWindowRes = await POST_DONATION(
      makePostDonationRequest(VALID_PAYLOAD),
    );
    expect(afterWindowRes.status).toBe(201);
    expect(repo.equipments).toHaveLength(2);
  });

  it("tenta novo código automaticamente se houver colisão rara de protocolo", async () => {
    const generated = [
      "ECO-2026-22222222",
      "ECO-2026-22222222",
      "ECO-2026-33333333",
    ];
    let index = 0;

    const { repo, POST_DONATION } = createTestContext(undefined, {
      generateProtocol: () => generated[index++] ?? "ECO-2026-44444444",
    });

    const firstRes = await POST_DONATION(
      makePostDonationRequest(VALID_PAYLOAD),
    );
    expect(firstRes.status).toBe(201);

    const secondRes = await POST_DONATION(
      makePostDonationRequest({
        ...VALID_PAYLOAD,
        descricao: "Outro notebook Dell Latitude para doação com fonte.",
      }),
    );
    expect(secondRes.status).toBe(201);
    const secondBody = await secondRes.json();
    expect(secondBody.donation.protocolo).toBe("ECO-2026-33333333");
    expect(repo.equipments).toHaveLength(2);
  });

  it("retorna 404 genérico para protocolo inexistente ou formato inválido, bloqueia CSRF e aplica rate limit", async () => {
    const { POST_DONATION, GET_PROTOCOL } = createTestContext(undefined, {
      lookupMaxRequests: 2,
    });

    // CSRF cross-site bloqueado
    const crossSiteRes = await POST_DONATION(
      makePostDonationRequest(VALID_PAYLOAD, {
        origin: "https://evil.example",
      }),
    );
    expect(crossSiteRes.status).toBe(403);

    // Protocolo inexistente com formato válido
    const missingRes = await callProtocolLookup(
      GET_PROTOCOL,
      "ECO-2026-23456789",
      { "x-forwarded-for": "203.0.113.10" },
    );
    expect(missingRes.status).toBe(404);
    expect(missingRes.headers.get("cache-control")).toBe("no-store");
    const missingBody = await missingRes.json();

    // Protocolo com formato inválido retorna exatamente a mesma resposta genérica (sem vazar validação)
    const invalidFormatRes = await callProtocolLookup(
      GET_PROTOCOL,
      "codigo-qualquer",
      { "x-forwarded-for": "203.0.113.10" },
    );
    expect(invalidFormatRes.status).toBe(404);
    const invalidFormatBody = await invalidFormatRes.json();
    expect(invalidFormatBody.error.message).toBe(missingBody.error.message);

    // 3ª consulta seguida pelo mesmo IP aciona rate limiting básico (429)
    const throttledRes = await callProtocolLookup(
      GET_PROTOCOL,
      "ECO-2026-23456789",
      { "x-forwarded-for": "203.0.113.10" },
    );
    expect(throttledRes.status).toBe(429);
    expect(throttledRes.headers.get("retry-after")).toBeTruthy();
    expect(throttledRes.headers.get("cache-control")).toBe("no-store");
  });

  it("aplica rate limit em POST /api/doacoes, trata esgotamento de colisões e renderiza /doar e /consultar SSR sem PII", async () => {
    // 1. Rate limit em POST /api/doacoes
    const { POST_DONATION: limitedPost } = createTestContext(undefined, {
      donationsMaxRequests: 1,
    });
    const firstPost = await limitedPost(
      makePostDonationRequest(VALID_PAYLOAD, {
        "x-real-ip": "198.51.100.7",
      }),
    );
    expect(firstPost.status).toBe(201);

    const throttledPost = await limitedPost(
      makePostDonationRequest(
        {
          ...VALID_PAYLOAD,
          descricao: "Monitor LCD 22 polegadas funcionando perfeitamente.",
        },
        { "x-real-ip": "198.51.100.7" },
      ),
    );
    expect(throttledPost.status).toBe(429);
    expect(throttledPost.headers.get("retry-after")).toBeTruthy();

    // 2. Esgotamento de 3 tentativas de colisão de protocolo retorna 500 seguro
    const { POST_DONATION: alwaysCollidePost } = createTestContext(undefined, {
      generateProtocol: () => "ECO-2026-99999999",
    });
    const okCollisionSetup = await alwaysCollidePost(
      makePostDonationRequest(VALID_PAYLOAD),
    );
    expect(okCollisionSetup.status).toBe(201);

    const exhaustedCollisionRes = await alwaysCollidePost(
      makePostDonationRequest({
        ...VALID_PAYLOAD,
        descricao: "Teclado USB mecânico em bom estado de conservação.",
      }),
    );
    expect(exhaustedCollisionRes.status).toBe(500);
    const exhaustedBody = await exhaustedCollisionRes.json();
    expect(exhaustedBody.error.code).toBe("INTERNAL_ERROR");

    // 3. Renderização SSR de /doar
    const doarHtml = renderToStaticMarkup(DoarPage());
    expect(doarHtml).toContain("Cadastrar Equipamento para Doação");
    expect(doarHtml).toContain("Projeto Mãos de Ajudar");
    expect(doarHtml).toContain("consentimentoPrivacidade");

    // 4. Carregamento SSR de /consultar com rate limit e renderização segura sem PII
    const ssrLimiter = createRateLimiter({ maxRequests: 1, windowMs: 60_000 });
    const ssrHeaders = new Headers({ "x-real-ip": "198.51.100.8" });

    const loaded = await loadInitialProtocolLookup(
      "  eco-2026-23456789 ",
      ssrHeaders,
      {
        rateLimiter: ssrLimiter,
        lookup: async (code) => ({
          protocolo: code,
          status: "AGUARDANDO_AVALIACAO",
          statusLabel: "Aguardando avaliação",
          categoria: "MONITOR_TV",
          categoriaLabel: "Monitor / TV",
          marca: "LG",
          modelo: "Flatron",
          criadoEm: "2026-11-25T18:30:00.000Z",
          atualizadoEm: "2026-11-25T18:30:00.000Z",
          historico: [
            {
              statusNovo: "AGUARDANDO_AVALIACAO",
              statusNovoLabel: "Aguardando avaliação",
              observacaoPublica: "Intenção registrada pela comunidade.",
              criadoEm: "2026-11-25T18:30:00.000Z",
            },
          ],
        }),
      },
    );
    expect(loaded.initialError).toBeNull();
    expect(loaded.initialResult?.protocolo).toBe("ECO-2026-23456789");

    const consultarHtml = renderToStaticMarkup(
      createElement(ProtocolLookup, {
        initialCode: loaded.initialCode,
        initialResult: loaded.initialResult,
        initialError: loaded.initialError,
      }),
    );
    expect(consultarHtml).toContain("ECO-2026-23456789");
    expect(consultarHtml).toContain("Monitor / TV");

    const ssrRateLimited = await loadInitialProtocolLookup(
      "ECO-2026-23456789",
      ssrHeaders,
      {
        rateLimiter: ssrLimiter,
        lookup: async () => {
          throw new Error("Não deve consultar quando limitado por taxa");
        },
      },
    );
    expect(ssrRateLimited.initialResult).toBeNull();
    expect(ssrRateLimited.initialError).toContain("Muitas solicitações");
  });
});
