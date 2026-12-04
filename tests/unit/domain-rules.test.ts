import { describe, expect, it } from "vitest";
import {
  adminEquipmentListQuerySchema,
  buildDuplicateSignature,
  generateProtocolCode,
  isValidProtocolCode,
  normalizeProtocolCode,
  parseWithValidation,
  presencialEquipmentSchema,
  publicDonationSchema,
  toPublicProtocolView,
  validateTransitionInput,
} from "@/domain/equipment-rules";
import {
  InvalidStatusTransitionError,
  ValidationError,
} from "@/domain/errors";
import { parseEnv, requireDatabaseUrl } from "@/infrastructure/config/env";
import { getPartnerConfig } from "@/infrastructure/config/partner";

const validPublicDonation = {
  doadorNome: "Maria Silva",
  doadorTelefone: "(11) 98765-4321",
  doadorEmail: "maria@exemplo.org",
  doadorBairro: "Centro",
  categoria: "COMPUTADOR_NOTEBOOK" as const,
  marca: "Dell",
  modelo: "Inspiron 15",
  condicaoFuncionamento: "FUNCIONA_PARCIALMENTE" as const,
  estadoConservacao: "REGULAR" as const,
  descricao: "Notebook ligando normalmente, porém bateria não segura carga.",
  consentimentoPrivacidade: true as const,
};

describe("Regras de cadastro público e presencial", () => {
  it("aceita cadastro público válido com telefone ou e-mail", () => {
    const withBoth = parseWithValidation(
      publicDonationSchema,
      validPublicDonation,
    );
    expect(withBoth.doadorNome).toBe("Maria Silva");
    expect(withBoth.doadorEmail).toBe("maria@exemplo.org");

    const phoneOnly = parseWithValidation(publicDonationSchema, {
      ...validPublicDonation,
      doadorEmail: "",
      marca: "",
      modelo: null,
    });
    expect(phoneOnly.doadorEmail).toBeNull();
    expect(phoneOnly.marca).toBeNull();
    expect(phoneOnly.modelo).toBeNull();

    const emailOnly = parseWithValidation(publicDonationSchema, {
      ...validPublicDonation,
      doadorTelefone: null,
    });
    expect(emailOnly.doadorTelefone).toBeNull();
    expect(emailOnly.doadorEmail).toBe("maria@exemplo.org");

    const omittedOptionals = parseWithValidation(publicDonationSchema, {
      doadorNome: "Maria Silva",
      doadorTelefone: "(11) 98765-4321",
      doadorBairro: "Centro",
      categoria: "COMPUTADOR_NOTEBOOK",
      condicaoFuncionamento: "FUNCIONA",
      estadoConservacao: "BOM",
      descricao: "Notebook funcionando perfeitamente sem detalhes.",
      consentimentoPrivacidade: true,
    });
    expect(omittedOptionals.doadorEmail).toBeNull();
    expect(omittedOptionals.marca).toBeNull();
    expect(omittedOptionals.modelo).toBeNull();
  });

  it("rejeita ausência simultânea de telefone e e-mail", () => {
    expect(() =>
      parseWithValidation(publicDonationSchema, {
        ...validPublicDonation,
        doadorTelefone: "",
        doadorEmail: "   ",
      }),
    ).toThrow(ValidationError);
  });

  it("rejeita telefone inválido, e-mail inválido, descrição curta e aceite falso", () => {
    try {
      parseWithValidation(publicDonationSchema, {
        ...validPublicDonation,
        doadorNome: "A",
        doadorTelefone: "123",
        doadorEmail: "invalido",
        descricao: "curta",
        consentimentoPrivacidade: false,
      });
      expect.unreachable("Deveria lançar ValidationError");
    } catch (error) {
      expect(error).toBeInstanceOf(ValidationError);
      const err = error as ValidationError;
      expect(err.fieldErrors?.doadorNome).toBeDefined();
      expect(err.fieldErrors?.doadorTelefone).toBeDefined();
      expect(err.fieldErrors?.doadorEmail).toBeDefined();
      expect(err.fieldErrors?.descricao).toBeDefined();
      expect(err.fieldErrors?.consentimentoPrivacidade).toBeDefined();
    }
  });

  it("bloqueia mass assignment e campos proibidos como status ou CPF", () => {
    expect(() =>
      parseWithValidation(publicDonationSchema, {
        ...validPublicDonation,
        status: "RECEBIDO",
      }),
    ).toThrow(ValidationError);

    expect(() =>
      parseWithValidation(publicDonationSchema, {
        ...validPublicDonation,
        cpf: "12345678900",
      }),
    ).toThrow(ValidationError);
  });

  it("permite cadastro presencial anônimo sem dados de doador", () => {
    const result = parseWithValidation(presencialEquipmentSchema, {
      doadorNome: "",
      doadorTelefone: null,
      doadorEmail: "",
      doadorBairro: null,
      categoria: "MONITOR_TV",
      marca: "LG",
      modelo: "Flatron",
      condicaoFuncionamento: "NAO_LIGA_DEFEITO",
      estadoConservacao: "RUIM_AVARIADO",
      descricao: "Monitor entregue presencialmente na triagem sem fonte.",
      observacaoPublica: "Equipamento recebido na sede.",
      observacaoInterna: "Recebido por João no balcão.",
    });

    expect(result.doadorNome).toBeNull();
    expect(result.doadorTelefone).toBeNull();
    expect(result.doadorEmail).toBeNull();
    expect(result.doadorBairro).toBeNull();
  });
});

describe("Validação de transição e justificativa obrigatória", () => {
  it("exige resumo/motivo mínimo ao mover para estados terminais", () => {
    expect(() =>
      validateTransitionInput("APROVADO_REAPROVEITAMENTO", {
        novoStatus: "ENCAMINHADO_DOACAO",
        observacaoInterna: "curto",
        observacaoPublica: "",
      }),
    ).toThrow(ValidationError);

    expect(() =>
      validateTransitionInput("RECEBIDO", {
        novoStatus: "ENCAMINHADO_RECICLAGEM",
        observacaoInterna: "   ",
        observacaoPublica: null,
      }),
    ).toThrow(ValidationError);

    expect(() =>
      validateTransitionInput("AGUARDANDO_AVALIACAO", {
        novoStatus: "CANCELADO",
      }),
    ).toThrow(ValidationError);
  });

  it("aceita transição terminal com resumo válido e transição não terminal sem motivo", () => {
    const finalOk = validateTransitionInput("APROVADO_REAPROVEITAMENTO", {
      novoStatus: "ENCAMINHADO_DOACAO",
      observacaoInterna: "Doado para laboratório comunitário da escola municipal.",
      observacaoPublica: "Equipamento encaminhado para uso educacional.",
    });
    expect(finalOk.novoStatus).toBe("ENCAMINHADO_DOACAO");

    const intermediateOk = validateTransitionInput("AGUARDANDO_AVALIACAO", {
      novoStatus: "EM_ANALISE",
      observacaoInterna: null,
      observacaoPublica: null,
    });
    expect(intermediateOk.novoStatus).toBe("EM_ANALISE");
  });

  it("rejeita transição inválida na máquina de estados", () => {
    expect(() =>
      validateTransitionInput("AGUARDANDO_AVALIACAO", {
        novoStatus: "ENCAMINHADO_DOACAO",
        observacaoInterna: "Tentativa de pular recebimento físico.",
      }),
    ).toThrow(InvalidStatusTransitionError);
  });
});

describe("Protocolo não sequencial, anti-duplicidade e projeção pública sem PII", () => {
  it("gera códigos de protocolo não sequenciais no padrão ECO-AAAA-XXXXXXXX", () => {
    const fixedDate = new Date("2026-11-25T18:00:00.000Z");
    const codes = new Set<string>();

    for (let i = 0; i < 50; i += 1) {
      const code = generateProtocolCode(fixedDate);
      expect(code).toMatch(/^ECO-2026-[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{8}$/);
      expect(isValidProtocolCode(code)).toBe(true);
      codes.add(code);
    }

    expect(codes.size).toBe(50);
    expect(normalizeProtocolCode(" eco-2026-8f4k2m9p ")).toBe(
      "ECO-2026-8F4K2M9P",
    );
    expect(isValidProtocolCode("ECO-2026-00001111")).toBe(false);
  });

  it("normaliza assinatura anti-duplicidade ignorando caixa, espaços e máscara de telefone", () => {
    const sig1 = buildDuplicateSignature({
      doadorTelefone: "(11) 98765-4321",
      doadorEmail: "Maria@Exemplo.ORG ",
      categoria: "COMPUTADOR_NOTEBOOK",
      marca: "Dell",
      modelo: "Inspiron 15",
      descricao: "Notebook   ligando  normalmente",
    });

    const sig2 = buildDuplicateSignature({
      doadorTelefone: "11987654321",
      doadorEmail: "maria@exemplo.org",
      categoria: "COMPUTADOR_NOTEBOOK",
      marca: " dell ",
      modelo: "inspiron 15",
      descricao: "notebook ligando normalmente",
    });

    const sigDifferent = buildDuplicateSignature({
      doadorTelefone: "11999990000",
      doadorEmail: "maria@exemplo.org",
      categoria: "COMPUTADOR_NOTEBOOK",
      marca: "Dell",
      modelo: "Inspiron 15",
      descricao: "Notebook ligando normalmente",
    });

    expect(sig1).toBe(sig2);
    expect(sig1).not.toBe(sigDifferent);
  });

  it("remove absolutamente toda PII e observações internas na projeção pública", () => {
    const dto = toPublicProtocolView(
      {
        id: "uuid-interno-123",
        protocolo: "ECO-2026-8F4K2M9P",
        origem: "COMUNIDADE",
        status: "RECEBIDO",
        categoria: "COMPUTADOR_NOTEBOOK",
        marca: "Dell",
        modelo: "Inspiron 15",
        condicaoFuncionamento: "FUNCIONA_PARCIALMENTE",
        estadoConservacao: "REGULAR",
        descricao: "Descrição interna detalhada.",
        doadorNome: "Maria Silva",
        doadorTelefone: "11987654321",
        doadorEmail: "maria@exemplo.org",
        doadorBairro: "Centro",
        consentimentoPrivacidade: true,
        assinaturaDedup: "hash-dedup-secreto",
        criadoEm: new Date("2026-11-25T10:00:00.000Z"),
        atualizadoEm: new Date("2026-11-25T12:00:00.000Z"),
      },
      [
        {
          statusAnterior: null,
          statusNovo: "AGUARDANDO_AVALIACAO",
          observacaoPublica: "Intenção registrada pela comunidade.",
          observacaoInterna: "Nota interna inicial confidencial",
          autorRotulo: "Comunidade",
          operadorId: null,
          criadoEm: new Date("2026-11-25T10:00:00.000Z"),
        },
        {
          statusAnterior: "AGUARDANDO_AVALIACAO",
          statusNovo: "RECEBIDO",
          observacaoPublica: "Equipamento recebido para triagem.",
          observacaoInterna: "Telefone confirmado com Maria na portaria",
          autorRotulo: "Operador Carlos",
          operadorId: "op-uuid-99",
          criadoEm: new Date("2026-11-25T12:00:00.000Z"),
        },
      ],
    );

    const serialized = JSON.stringify(dto);
    expect(dto.protocolo).toBe("ECO-2026-8F4K2M9P");
    expect(dto.statusLabel).toBe("Recebido fisicamente");
    expect(dto.categoriaLabel).toBe("Computador / Notebook");
    expect(dto.historico).toHaveLength(2);
    expect(dto.historico[1]?.observacaoPublica).toBe(
      "Equipamento recebido para triagem.",
    );

    for (const forbiddenKey of [
      "doadorNome",
      "doadorTelefone",
      "doadorEmail",
      "doadorBairro",
      "observacaoInterna",
      "autorRotulo",
      "operadorId",
      "assinaturaDedup",
      "consentimentoPrivacidade",
      "uuid-interno-123",
      "Maria Silva",
      "11987654321",
      "maria@exemplo.org",
      "Centro",
      "Nota interna inicial confidencial",
      "Telefone confirmado com Maria na portaria",
      "Operador Carlos",
    ]) {
      expect(serialized).not.toContain(forbiddenKey);
    }
  });
});

describe("Configuração de ambiente e organização parceira", () => {
  it("fornece padrões seguros para a organização parceira quando variáveis opcionais não são definidas", () => {
    const partner = getPartnerConfig({});
    expect(partner.initiativeName).toBe("EcoRecicla");
    expect(partner.extensionProgram).toBe("ECOENG");
    expect(partner.partnerName).toBe("Projeto Mãos de Ajudar");
    expect(partner.partnerDescription.length).toBeGreaterThan(10);
    expect(partner.partnerContact.length).toBeGreaterThan(5);
  });

  it("permite sobrescrever dados da organização parceira via variáveis de ambiente", () => {
    const partner = getPartnerConfig({
      PARTNER_ORG_NAME: "Projeto Mãos de Ajudar - Unidade Sul",
      PARTNER_ORG_CONTACT: "contato@exemplo.org",
    });
    expect(partner.partnerName).toBe("Projeto Mãos de Ajudar - Unidade Sul");
    expect(partner.partnerContact).toBe("contato@exemplo.org");
  });

  it("valida URLs de ambiente e exige DATABASE_URL apenas quando requerido", () => {
    expect(() =>
      parseEnv({ APP_URL: "url-invalida" }),
    ).toThrow(/Configuração de ambiente inválida/);

    expect(() => requireDatabaseUrl({})).toThrow(/DATABASE_URL/);
    expect(
      requireDatabaseUrl({
        DATABASE_URL: "postgresql://user:pass@localhost:5432/ecorecicla",
      }),
    ).toBe("postgresql://user:pass@localhost:5432/ecorecicla");
  });

  it("impõe limite máximo seguro de página na consulta administrativa", () => {
    expect(
      adminEquipmentListQuerySchema.safeParse({ page: "100000" }).success,
    ).toBe(true);
    expect(
      adminEquipmentListQuerySchema.safeParse({ page: "100001" }).success,
    ).toBe(false);
  });
});
