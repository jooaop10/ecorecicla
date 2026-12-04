import { z } from "zod";
import {
  assertCanTransition,
  EQUIPMENT_STATUS_LABELS,
  EQUIPMENT_STATUSES,
  requiresReasonOnTransition,
  type EquipmentOrigin,
  type EquipmentStatus,
} from "./equipment-status";
import { ValidationError, type FieldErrors } from "./errors";

export const EQUIPMENT_CATEGORIES = [
  "COMPUTADOR_NOTEBOOK",
  "CELULAR_TABLET",
  "MONITOR_TV",
  "IMPRESSORA_PERIFERICO",
  "CABOS_CARREGADORES",
  "COMPONENTES_PECAS",
  "OUTRO",
] as const;

export type EquipmentCategory = (typeof EQUIPMENT_CATEGORIES)[number];

export const EQUIPMENT_CATEGORY_LABELS: Record<EquipmentCategory, string> = {
  COMPUTADOR_NOTEBOOK: "Computador / Notebook",
  CELULAR_TABLET: "Celular / Tablet",
  MONITOR_TV: "Monitor / TV",
  IMPRESSORA_PERIFERICO: "Impressora / Periférico",
  CABOS_CARREGADORES: "Cabos / Carregadores",
  COMPONENTES_PECAS: "Componentes / Peças",
  OUTRO: "Outro",
};

export const WORKING_CONDITIONS = [
  "FUNCIONA",
  "FUNCIONA_PARCIALMENTE",
  "NAO_LIGA_DEFEITO",
  "NAO_SEI_INFORMAR",
] as const;

export type WorkingCondition = (typeof WORKING_CONDITIONS)[number];

export const WORKING_CONDITION_LABELS: Record<WorkingCondition, string> = {
  FUNCIONA: "Funciona",
  FUNCIONA_PARCIALMENTE: "Funciona parcialmente",
  NAO_LIGA_DEFEITO: "Não liga / com defeito",
  NAO_SEI_INFORMAR: "Não sei informar",
};

export const CONSERVATION_STATES = [
  "BOM",
  "REGULAR",
  "RUIM_AVARIADO",
] as const;

export type ConservationState = (typeof CONSERVATION_STATES)[number];

export const CONSERVATION_STATE_LABELS: Record<ConservationState, string> = {
  BOM: "Bom",
  REGULAR: "Regular",
  RUIM_AVARIADO: "Ruim / avariado",
};

export const DEDUP_WINDOW_MINUTES = 5;
export const MIN_TRANSITION_REASON_LENGTH = 10;
export const ADMIN_PAGE_SIZE_DEFAULT = 20;
export const ADMIN_PAGE_SIZE_MAX = 50;

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isValidUuid(value: string): boolean {
  return UUID_REGEX.test(value.trim());
}

// Alfabeto de 32 caracteres sem ambiguidade visual (sem 0, O, 1, I).
export const PROTOCOL_ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
export const PROTOCOL_RANDOM_LENGTH = 8;
const PROTOCOL_REGEX = /^ECO-\d{4}-[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{8}$/;

/**
 * Normaliza textos opcionais removendo espaços externos e convertendo vazio em `null`.
 */
export function normalizeOptionalText(
  value: string | null | undefined,
): string | null {
  if (typeof value !== "string") {
    return null;
  }
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

/**
 * Extrai apenas os dígitos numéricos de um telefone/WhatsApp.
 */
export function normalizePhoneDigits(value: string): string {
  return value.replace(/\D/g, "");
}

function isValidBrazilianPhone(value: string): boolean {
  const digits = normalizePhoneDigits(value);
  return digits.length >= 10 && digits.length <= 13;
}

const optionalTrimmedText = (max: number, label: string) =>
  z
    .string()
    .nullish()
    .transform((val) => normalizeOptionalText(val))
    .refine((val) => val === null || val.length <= max, {
      message: `${label} deve ter no máximo ${max} caracteres.`,
    });

const optionalPhoneSchema = z
  .string()
  .nullish()
  .transform((val) => normalizeOptionalText(val))
  .refine((val) => val === null || val.length <= 30, {
    message: "Telefone/WhatsApp deve ter no máximo 30 caracteres.",
  })
  .refine((val) => val === null || isValidBrazilianPhone(val), {
    message: "Informe um telefone/WhatsApp válido com DDD (10 a 13 dígitos).",
  });

const optionalEmailSchema = z
  .string()
  .nullish()
  .transform((val) => {
    const normalized = normalizeOptionalText(val);
    return normalized ? normalized.toLowerCase() : null;
  })
  .refine((val) => val === null || val.length <= 160, {
    message: "E-mail deve ter no máximo 160 caracteres.",
  })
  .refine(
    (val) => val === null || z.string().email().safeParse(val).success,
    {
      message: "Informe um endereço de e-mail válido.",
    },
  );

const baseEquipmentFields = {
  categoria: z.enum(EQUIPMENT_CATEGORIES, {
    message: "Selecione uma categoria de equipamento válida.",
  }),
  marca: optionalTrimmedText(80, "Marca"),
  modelo: optionalTrimmedText(80, "Modelo"),
  condicaoFuncionamento: z.enum(WORKING_CONDITIONS, {
    message: "Selecione uma condição de funcionamento válida.",
  }),
  estadoConservacao: z.enum(CONSERVATION_STATES, {
    message: "Selecione um estado de conservação válido.",
  }),
  descricao: z
    .string({ message: "Informe uma descrição breve do equipamento." })
    .trim()
    .min(10, "A descrição deve ter pelo menos 10 caracteres.")
    .max(1000, "A descrição deve ter no máximo 1000 caracteres."),
};

/**
 * Schema de entrada para cadastro público de intenção de doação.
 * `.strict()` bloqueia campos extras (mass assignment / injeção de status ou PII proibida).
 */
export const publicDonationSchema = z
  .object({
    doadorNome: z
      .string({ message: "Informe o nome do responsável." })
      .trim()
      .min(2, "O nome do responsável deve ter pelo menos 2 caracteres.")
      .max(120, "O nome do responsável deve ter no máximo 120 caracteres."),
    doadorTelefone: optionalPhoneSchema,
    doadorEmail: optionalEmailSchema,
    doadorBairro: z
      .string({ message: "Informe o bairro ou região." })
      .trim()
      .min(2, "O bairro ou região deve ter pelo menos 2 caracteres.")
      .max(120, "O bairro ou região deve ter no máximo 120 caracteres."),
    ...baseEquipmentFields,
    consentimentoPrivacidade: z.literal(true, {
      message:
        "É necessário concordar com o aviso de privacidade para envio da intenção de doação.",
    }),
  })
  .strict()
  .superRefine((data, ctx) => {
    if (!data.doadorTelefone && !data.doadorEmail) {
      const msg =
        "Informe pelo menos um meio de contato válido: telefone/WhatsApp ou e-mail.";
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["doadorTelefone"],
        message: msg,
      });
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["doadorEmail"],
        message: msg,
      });
    }
  });

export type PublicDonationInput = z.infer<typeof publicDonationSchema>;

/**
 * Schema de entrada para cadastro presencial pela organização social.
 * Permite entrega anônima no local (dados de doador opcionais).
 */
export const presencialEquipmentSchema = z
  .object({
    doadorNome: optionalTrimmedText(120, "Nome do doador").refine(
      (val) => val === null || val.length >= 2,
      { message: "Se informado, o nome deve ter pelo menos 2 caracteres." },
    ),
    doadorTelefone: optionalPhoneSchema,
    doadorEmail: optionalEmailSchema,
    doadorBairro: optionalTrimmedText(120, "Bairro ou região").refine(
      (val) => val === null || val.length >= 2,
      {
        message:
          "Se informado, o bairro ou região deve ter pelo menos 2 caracteres.",
      },
    ),
    ...baseEquipmentFields,
    observacaoPublica: optionalTrimmedText(500, "Observação pública"),
    observacaoInterna: optionalTrimmedText(1000, "Observação interna"),
  })
  .strict();

export type PresencialEquipmentInput = z.infer<typeof presencialEquipmentSchema>;

/**
 * Schema base para solicitação de transição de status no painel administrativo.
 */
export const statusTransitionSchema = z
  .object({
    novoStatus: z.enum(EQUIPMENT_STATUSES, {
      message: "Selecione um status de destino válido.",
    }),
    observacaoPublica: optionalTrimmedText(500, "Observação pública"),
    observacaoInterna: optionalTrimmedText(1000, "Observação interna"),
  })
  .strict();

export type StatusTransitionInput = z.infer<typeof statusTransitionSchema>;

const emptyStringToUndefined = (value: unknown) => {
  if (typeof value !== "string") {
    return value;
  }
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
};

/**
 * Schema de filtros e paginação da listagem administrativa.
 */
export const adminEquipmentListQuerySchema = z
  .object({
    page: z.preprocess(
      emptyStringToUndefined,
      z.coerce
        .number({ message: "Número de página inválido." })
        .int("Número de página deve ser inteiro.")
        .min(1, "A página inicial mínima é 1.")
        .max(100_000, "Número de página excede o limite permitido.")
        .default(1),
    ),
    pageSize: z.preprocess(
      emptyStringToUndefined,
      z.coerce
        .number({ message: "Tamanho de página inválido." })
        .int("Tamanho de página deve ser inteiro.")
        .min(1, "O tamanho mínimo de página é 1.")
        .max(
          ADMIN_PAGE_SIZE_MAX,
          `O tamanho máximo de página permitido é ${ADMIN_PAGE_SIZE_MAX}.`,
        )
        .default(ADMIN_PAGE_SIZE_DEFAULT),
    ),
    status: z.preprocess(
      emptyStringToUndefined,
      z
        .enum(EQUIPMENT_STATUSES, {
          message: "Filtro de status inválido.",
        })
        .optional(),
    ),
    categoria: z.preprocess(
      emptyStringToUndefined,
      z
        .enum(EQUIPMENT_CATEGORIES, {
          message: "Filtro de categoria inválido.",
        })
        .optional(),
    ),
    q: z.preprocess(
      emptyStringToUndefined,
      z
        .string()
        .trim()
        .max(100, "O termo de busca deve ter no máximo 100 caracteres.")
        .optional(),
    ),
  })
  .strict();

export type AdminEquipmentListQuery = z.infer<
  typeof adminEquipmentListQuerySchema
>;

/**
 * Converte erros do Zod para `FieldErrors` padronizado da aplicação.
 */
export function zodErrorToFieldErrors(error: z.ZodError): FieldErrors {
  const fieldErrors: FieldErrors = {};

  for (const issue of error.issues) {
    const key = issue.path.length > 0 ? issue.path.join(".") : "_form";
    const existing = fieldErrors[key] ?? [];
    if (!existing.includes(issue.message)) {
      fieldErrors[key] = [...existing, issue.message];
    }
  }

  return fieldErrors;
}

/**
 * Valida entrada com schema Zod e lança `ValidationError` em caso de falha.
 */
export function parseWithValidation<T>(
  schema: z.ZodType<T>,
  rawInput: unknown,
  fallbackMessage = "Verifique os campos informados e tente novamente.",
): T {
  const result = schema.safeParse(rawInput);
  if (!result.success) {
    throw new ValidationError(
      fallbackMessage,
      zodErrorToFieldErrors(result.error),
    );
  }
  return result.data;
}

/**
 * Faz parsing e validação sintática dos dados de transição de status.
 */
export function parseStatusTransitionInput(
  rawInput: unknown,
): StatusTransitionInput {
  return parseWithValidation(
    statusTransitionSchema,
    rawInput,
    "Dados inválidos para atualização de status.",
  );
}

/**
 * Valida a transição na máquina de estados e a obrigatoriedade de motivo/resumo em destinações finais ou cancelamento.
 */
export function assertValidStatusTransition(
  currentStatus: EquipmentStatus,
  input: StatusTransitionInput,
): void {
  assertCanTransition(currentStatus, input.novoStatus);

  if (requiresReasonOnTransition(input.novoStatus)) {
    const internalLen = input.observacaoInterna?.length ?? 0;
    const publicLen = input.observacaoPublica?.length ?? 0;

    if (
      internalLen < MIN_TRANSITION_REASON_LENGTH &&
      publicLen < MIN_TRANSITION_REASON_LENGTH
    ) {
      const msg = `Para mover para "${EQUIPMENT_STATUS_LABELS[input.novoStatus]}", informe um resumo ou motivo com pelo menos ${MIN_TRANSITION_REASON_LENGTH} caracteres.`;
      throw new ValidationError(msg, {
        observacaoInterna: [msg],
      });
    }
  }
}

/**
 * Valida a transição de status e a obrigatoriedade de motivo/resumo em destinações finais ou cancelamento.
 */
export function validateTransitionInput(
  currentStatus: EquipmentStatus,
  rawInput: unknown,
): StatusTransitionInput {
  const parsed = parseStatusTransitionInput(rawInput);
  assertValidStatusTransition(currentStatus, parsed);
  return parsed;
}

/**
 * Normaliza código de protocolo digitado pelo usuário.
 */
export function normalizeProtocolCode(raw: string): string {
  return raw.trim().toUpperCase();
}

/**
 * Verifica sintaticamente se uma string segue o formato oficial do protocolo.
 */
export function isValidProtocolCode(code: string): boolean {
  return PROTOCOL_REGEX.test(normalizeProtocolCode(code));
}

export interface EquipmentHistorySource {
  statusAnterior: EquipmentStatus | null;
  statusNovo: EquipmentStatus;
  observacaoPublica: string | null;
  observacaoInterna?: string | null;
  autorRotulo?: string;
  operadorId?: string | null;
  criadoEm: Date | string;
}

export interface EquipmentSource {
  id?: string;
  protocolo: string;
  origem?: EquipmentOrigin;
  status: EquipmentStatus;
  categoria: EquipmentCategory;
  marca: string | null;
  modelo: string | null;
  condicaoFuncionamento?: WorkingCondition;
  estadoConservacao?: ConservationState;
  descricao?: string;
  doadorNome?: string | null;
  doadorTelefone?: string | null;
  doadorEmail?: string | null;
  doadorBairro?: string | null;
  consentimentoPrivacidade?: boolean;
  assinaturaDedup?: string | null;
  recebidoEm?: Date | string | null;
  criadoEm: Date | string;
  atualizadoEm: Date | string;
}

export interface PublicHistoryItemDTO {
  statusNovo: EquipmentStatus;
  statusNovoLabel: string;
  observacaoPublica: string | null;
  criadoEm: string;
}

export interface PublicProtocolDTO {
  protocolo: string;
  status: EquipmentStatus;
  statusLabel: string;
  categoria: EquipmentCategory;
  categoriaLabel: string;
  marca: string | null;
  modelo: string | null;
  criadoEm: string;
  atualizadoEm: string;
  historico: PublicHistoryItemDTO[];
}

function toIsoString(value: Date | string): string {
  return value instanceof Date
    ? value.toISOString()
    : new Date(value).toISOString();
}

/**
 * Projeção estrita para consulta pública por protocolo.
 * Garante que nenhum dado pessoal (`doador_*`) ou `observacaoInterna` saia do servidor.
 */
export function toPublicProtocolView(
  equipment: EquipmentSource,
  history: readonly EquipmentHistorySource[],
): PublicProtocolDTO {
  return {
    protocolo: equipment.protocolo,
    status: equipment.status,
    statusLabel: EQUIPMENT_STATUS_LABELS[equipment.status],
    categoria: equipment.categoria,
    categoriaLabel: EQUIPMENT_CATEGORY_LABELS[equipment.categoria],
    marca: equipment.marca ?? null,
    modelo: equipment.modelo ?? null,
    criadoEm: toIsoString(equipment.criadoEm),
    atualizadoEm: toIsoString(equipment.atualizadoEm),
    historico: history.map((entry) => ({
      statusNovo: entry.statusNovo,
      statusNovoLabel: EQUIPMENT_STATUS_LABELS[entry.statusNovo],
      observacaoPublica: entry.observacaoPublica ?? null,
      criadoEm: toIsoString(entry.criadoEm),
    })),
  };
}
