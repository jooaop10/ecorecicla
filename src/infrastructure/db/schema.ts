import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  index,
  integer,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";
import {
  CONSERVATION_STATES,
  EQUIPMENT_CATEGORIES,
  WORKING_CONDITIONS,
} from "@/domain/equipment-rules";
import {
  EQUIPMENT_ORIGINS,
  EQUIPMENT_STATUSES,
} from "@/domain/equipment-status";

function toSqlStringList(values: readonly string[]): string {
  return values.map((value) => `'${value}'`).join(", ");
}

const ORIGIN_VALUES_SQL = toSqlStringList(EQUIPMENT_ORIGINS);
const STATUS_VALUES_SQL = toSqlStringList(EQUIPMENT_STATUSES);
const CATEGORY_VALUES_SQL = toSqlStringList(EQUIPMENT_CATEGORIES);
const WORKING_CONDITION_VALUES_SQL = toSqlStringList(WORKING_CONDITIONS);
const CONSERVATION_VALUES_SQL = toSqlStringList(CONSERVATION_STATES);

/**
 * Operadores individuais da organização social parceira.
 */
export const operadores = pgTable(
  "operadores",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    nome: varchar("nome", { length: 120 }).notNull(),
    email: varchar("email", { length: 160 }).notNull(),
    senhaHash: varchar("senha_hash", { length: 255 }).notNull(),
    ativo: boolean("ativo").notNull().default(true),
    tentativasFalhas: integer("tentativas_falhas").notNull().default(0),
    bloqueadoAte: timestamp("bloqueado_ate", { withTimezone: true }),
    criadoEm: timestamp("criado_em", { withTimezone: true })
      .notNull()
      .defaultNow(),
    atualizadoEm: timestamp("atualizado_em", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("operadores_email_uidx").on(table.email),
    check(
      "operadores_tentativas_falhas_chk",
      sql`${table.tentativasFalhas} >= 0`,
    ),
  ],
);

/**
 * Sessões opacas server-side armazenadas via hash SHA-256 do token.
 */
export const sessoes = pgTable(
  "sessoes",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    operadorId: uuid("operador_id")
      .notNull()
      .references(() => operadores.id, { onDelete: "cascade" }),
    tokenHash: varchar("token_hash", { length: 64 }).notNull(),
    expiraEm: timestamp("expira_em", { withTimezone: true }).notNull(),
    criadoEm: timestamp("criado_em", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("sessoes_token_hash_uidx").on(table.tokenHash),
    index("sessoes_operador_id_idx").on(table.operadorId),
    index("sessoes_expira_em_idx").on(table.expiraEm),
  ],
);

/**
 * Equipamentos eletrônicos disponibilizados pela comunidade ou recebidos presencialmente.
 */
export const equipamentos = pgTable(
  "equipamentos",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    protocolo: varchar("protocolo", { length: 32 }).notNull(),
    origem: varchar("origem", { length: 20 }).notNull(),
    status: varchar("status", { length: 40 }).notNull(),
    doadorNome: varchar("doador_nome", { length: 120 }),
    doadorTelefone: varchar("doador_telefone", { length: 30 }),
    doadorEmail: varchar("doador_email", { length: 160 }),
    doadorBairro: varchar("doador_bairro", { length: 120 }),
    categoria: varchar("categoria", { length: 40 }).notNull(),
    marca: varchar("marca", { length: 80 }),
    modelo: varchar("modelo", { length: 80 }),
    condicaoFuncionamento: varchar("condicao_funcionamento", {
      length: 40,
    }).notNull(),
    estadoConservacao: varchar("estado_conservacao", { length: 30 }).notNull(),
    descricao: text("descricao").notNull(),
    consentimentoPrivacidade: boolean("consentimento_privacidade")
      .notNull()
      .default(false),
    assinaturaDedup: varchar("assinatura_dedup", { length: 64 }),
    recebidoEm: timestamp("recebido_em", { withTimezone: true }),
    criadoEm: timestamp("criado_em", { withTimezone: true })
      .notNull()
      .defaultNow(),
    atualizadoEm: timestamp("atualizado_em", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("equipamentos_protocolo_uidx").on(table.protocolo),
    index("equipamentos_status_criado_em_idx").on(
      table.status,
      table.criadoEm.desc(),
    ),
    index("equipamentos_dedup_criado_em_idx").on(
      table.assinaturaDedup,
      table.criadoEm.desc(),
    ),
    check(
      "equipamentos_origem_chk",
      sql.raw(`origem IN (${ORIGIN_VALUES_SQL})`),
    ),
    check(
      "equipamentos_status_chk",
      sql.raw(`status IN (${STATUS_VALUES_SQL})`),
    ),
    check(
      "equipamentos_categoria_chk",
      sql.raw(`categoria IN (${CATEGORY_VALUES_SQL})`),
    ),
    check(
      "equipamentos_condicao_chk",
      sql.raw(`condicao_funcionamento IN (${WORKING_CONDITION_VALUES_SQL})`),
    ),
    check(
      "equipamentos_conservacao_chk",
      sql.raw(`estado_conservacao IN (${CONSERVATION_VALUES_SQL})`),
    ),
    check(
      "equipamentos_comunidade_rn02_chk",
      sql`(${table.origem} <> 'COMUNIDADE') OR (${table.doadorNome} IS NOT NULL AND ${table.doadorBairro} IS NOT NULL AND ${table.consentimentoPrivacidade} = true AND (${table.doadorTelefone} IS NOT NULL OR ${table.doadorEmail} IS NOT NULL))`,
    ),
  ],
);

/**
 * Linha do tempo imutável de movimentações de cada equipamento.
 */
export const historicoMovimentacoes = pgTable(
  "historico_movimentacoes",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    equipamentoId: uuid("equipamento_id")
      .notNull()
      .references(() => equipamentos.id, { onDelete: "restrict" }),
    statusAnterior: varchar("status_anterior", { length: 40 }),
    statusNovo: varchar("status_novo", { length: 40 }).notNull(),
    operadorId: uuid("operador_id").references(() => operadores.id, {
      onDelete: "set null",
    }),
    autorRotulo: varchar("autor_rotulo", { length: 120 }).notNull(),
    observacaoPublica: text("observacao_publica"),
    observacaoInterna: text("observacao_interna"),
    criadoEm: timestamp("criado_em", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("historico_equipamento_criado_em_idx").on(
      table.equipamentoId,
      table.criadoEm,
    ),
    check(
      "historico_status_anterior_chk",
      sql.raw(
        `status_anterior IS NULL OR status_anterior IN (${STATUS_VALUES_SQL})`,
      ),
    ),
    check(
      "historico_status_novo_chk",
      sql.raw(`status_novo IN (${STATUS_VALUES_SQL})`),
    ),
  ],
);

export type OperadorRow = typeof operadores.$inferSelect;
export type NewOperadorRow = typeof operadores.$inferInsert;
export type SessaoRow = typeof sessoes.$inferSelect;
export type NewSessaoRow = typeof sessoes.$inferInsert;
export type EquipamentoRow = typeof equipamentos.$inferSelect;
export type NewEquipamentoRow = typeof equipamentos.$inferInsert;
export type HistoricoMovimentacaoRow = typeof historicoMovimentacoes.$inferSelect;
export type NewHistoricoMovimentacaoRow =
  typeof historicoMovimentacoes.$inferInsert;
