import { and, asc, desc, eq, gte, ilike, or, sql, type SQL } from "drizzle-orm";
import {
  createEmptyStatusCounts,
  ProtocolCollisionError,
  type AdminEquipmentListFilters,
  type AdminEquipmentListResult,
  type AdminEquipmentRecord,
  type AdminHistoryRecord,
  type CreatedPublicDonationRecord,
  type CreatePresencialEquipmentRecord,
  type CreatePublicDonationRecord,
  type EquipmentAdminRepository,
  type EquipmentPublicRepository,
  type PublicProtocolLookupSource,
  type TransitionEquipmentStatusParams,
} from "@/application/equipment-repository";
import type {
  ConservationState,
  EquipmentCategory,
  WorkingCondition,
} from "@/domain/equipment-schemas";
import type {
  EquipmentOrigin,
  EquipmentStatus,
} from "@/domain/equipment-status";
import { DuplicateDonationError, NotFoundError } from "@/domain/errors";
import { getDb, type AppDatabase } from "@/infrastructure/db/client";
import {
  equipamentos,
  historicoMovimentacoes,
  type EquipamentoRow,
  type HistoricoMovimentacaoRow,
} from "@/infrastructure/db/schema";

function isProtocolUniqueViolation(error: unknown): boolean {
  if (!error || typeof error !== "object") {
    return false;
  }

  const candidate = error as {
    code?: unknown;
    constraint?: unknown;
    cause?: unknown;
  };

  if (candidate.code === "23505") {
    if (
      typeof candidate.constraint !== "string" ||
      candidate.constraint === "equipamentos_protocolo_uidx"
    ) {
      return true;
    }
  }

  if (candidate.cause && typeof candidate.cause === "object") {
    return isProtocolUniqueViolation(candidate.cause);
  }

  return false;
}

function escapeIlikePattern(raw: string): string {
  return raw.replace(/[\\%_]/g, "\\$&");
}

function mapEquipmentRowToAdminRecord(
  row: EquipamentoRow,
): AdminEquipmentRecord {
  return {
    id: row.id,
    protocolo: row.protocolo,
    origem: row.origem as EquipmentOrigin,
    status: row.status as EquipmentStatus,
    doadorNome: row.doadorNome,
    doadorTelefone: row.doadorTelefone,
    doadorEmail: row.doadorEmail,
    doadorBairro: row.doadorBairro,
    categoria: row.categoria as EquipmentCategory,
    marca: row.marca,
    modelo: row.modelo,
    condicaoFuncionamento: row.condicaoFuncionamento as WorkingCondition,
    estadoConservacao: row.estadoConservacao as ConservationState,
    descricao: row.descricao,
    consentimentoPrivacidade: row.consentimentoPrivacidade,
    recebidoEm: row.recebidoEm,
    criadoEm: row.criadoEm,
    atualizadoEm: row.atualizadoEm,
  };
}

function mapHistoryRowToAdminRecord(
  row: HistoricoMovimentacaoRow,
): AdminHistoryRecord {
  return {
    id: row.id,
    statusAnterior: row.statusAnterior as EquipmentStatus | null,
    statusNovo: row.statusNovo as EquipmentStatus,
    operadorId: row.operadorId,
    autorRotulo: row.autorRotulo,
    observacaoPublica: row.observacaoPublica,
    observacaoInterna: row.observacaoInterna,
    criadoEm: row.criadoEm,
  };
}

/**
 * Repositório PostgreSQL (Drizzle) para operações públicas e administrativas de equipamentos
 * com transações atômicas, locks e projeções estritas sem exposição de PII no fluxo público.
 */
export class DrizzleEquipmentRepository
  implements EquipmentPublicRepository, EquipmentAdminRepository
{
  private readonly getDatabase: () => AppDatabase;

  constructor(database?: AppDatabase) {
    this.getDatabase = () => database ?? getDb();
  }

  async createPublicDonation(
    data: CreatePublicDonationRecord,
  ): Promise<CreatedPublicDonationRecord> {
    const db = this.getDatabase();

    try {
      return await db.transaction(async (tx) => {
        // Serializa envios concorrentes com mesma assinatura anti-duplicidade sob READ COMMITTED.
        await tx.execute(
          sql`SELECT pg_advisory_xact_lock(hashtext(${data.assinaturaDedup}))`,
        );

        const [duplicate] = await tx
          .select({ id: equipamentos.id })
          .from(equipamentos)
          .where(
            and(
              eq(equipamentos.assinaturaDedup, data.assinaturaDedup),
              gte(equipamentos.criadoEm, data.dedupSince),
            ),
          )
          .limit(1);

        if (duplicate) {
          throw new DuplicateDonationError();
        }

        const [inserted] = await tx
          .insert(equipamentos)
          .values({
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
          })
          .returning({
            id: equipamentos.id,
            protocolo: equipamentos.protocolo,
            status: equipamentos.status,
            criadoEm: equipamentos.criadoEm,
          });

        if (!inserted) {
          throw new Error("Falha ao inserir equipamento.");
        }

        await tx.insert(historicoMovimentacoes).values({
          equipamentoId: inserted.id,
          statusAnterior: null,
          statusNovo: "AGUARDANDO_AVALIACAO",
          operadorId: null,
          autorRotulo: "Comunidade",
          observacaoPublica: data.initialHistoryObservacaoPublica,
          observacaoInterna: null,
          criadoEm: data.criadoEm,
        });

        return {
          protocolo: inserted.protocolo,
          status: inserted.status as EquipmentStatus,
          criadoEm: inserted.criadoEm,
        };
      });
    } catch (error) {
      if (isProtocolUniqueViolation(error)) {
        throw new ProtocolCollisionError();
      }
      throw error;
    }
  }

  async findPublicProtocolSource(
    protocolo: string,
  ): Promise<PublicProtocolLookupSource | null> {
    const db = this.getDatabase();

    // Projeção explícita: nunca seleciona campos `doador_*` ou `observacao_interna`.
    const [equipment] = await db
      .select({
        id: equipamentos.id,
        protocolo: equipamentos.protocolo,
        status: equipamentos.status,
        categoria: equipamentos.categoria,
        marca: equipamentos.marca,
        modelo: equipamentos.modelo,
        criadoEm: equipamentos.criadoEm,
        atualizadoEm: equipamentos.atualizadoEm,
      })
      .from(equipamentos)
      .where(eq(equipamentos.protocolo, protocolo))
      .limit(1);

    if (!equipment) {
      return null;
    }

    const history = await db
      .select({
        statusAnterior: historicoMovimentacoes.statusAnterior,
        statusNovo: historicoMovimentacoes.statusNovo,
        observacaoPublica: historicoMovimentacoes.observacaoPublica,
        criadoEm: historicoMovimentacoes.criadoEm,
      })
      .from(historicoMovimentacoes)
      .where(eq(historicoMovimentacoes.equipamentoId, equipment.id))
      .orderBy(
        asc(historicoMovimentacoes.criadoEm),
        asc(historicoMovimentacoes.id),
      );

    return {
      equipment: {
        protocolo: equipment.protocolo,
        status: equipment.status as EquipmentStatus,
        categoria: equipment.categoria as EquipmentCategory,
        marca: equipment.marca,
        modelo: equipment.modelo,
        criadoEm: equipment.criadoEm,
        atualizadoEm: equipment.atualizadoEm,
      },
      history: history.map((item) => ({
        statusAnterior: item.statusAnterior as EquipmentStatus | null,
        statusNovo: item.statusNovo as EquipmentStatus,
        observacaoPublica: item.observacaoPublica,
        criadoEm: item.criadoEm,
      })),
    };
  }

  async listAdminEquipments(
    filters: AdminEquipmentListFilters,
  ): Promise<AdminEquipmentListResult> {
    const db = this.getDatabase();
    const conditions: SQL[] = [];

    if (filters.status) {
      conditions.push(eq(equipamentos.status, filters.status));
    }

    if (filters.categoria) {
      conditions.push(eq(equipamentos.categoria, filters.categoria));
    }

    if (filters.q) {
      const pattern = `%${escapeIlikePattern(filters.q)}%`;
      const searchCondition = or(
        ilike(equipamentos.protocolo, pattern),
        ilike(equipamentos.marca, pattern),
        ilike(equipamentos.modelo, pattern),
        ilike(equipamentos.doadorNome, pattern),
      );
      if (searchCondition) {
        conditions.push(searchCondition);
      }
    }

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    const [groupedCounts, totalRows, rows] = await Promise.all([
      db
        .select({
          status: equipamentos.status,
          total: sql<number>`count(*)::int`,
        })
        .from(equipamentos)
        .groupBy(equipamentos.status),
      db
        .select({ total: sql<number>`count(*)::int` })
        .from(equipamentos)
        .where(whereClause),
      db
        .select()
        .from(equipamentos)
        .where(whereClause)
        .orderBy(desc(equipamentos.criadoEm), desc(equipamentos.id))
        .limit(filters.pageSize)
        .offset((filters.page - 1) * filters.pageSize),
    ]);

    const countsByStatus = createEmptyStatusCounts();
    for (const row of groupedCounts) {
      const status = row.status as EquipmentStatus;
      if (status in countsByStatus) {
        countsByStatus[status] = row.total;
      }
    }

    return {
      items: rows.map(mapEquipmentRowToAdminRecord),
      totalItems: totalRows[0]?.total ?? 0,
      countsByStatus,
    };
  }

  async findAdminEquipmentById(id: string): Promise<{
    equipment: AdminEquipmentRecord;
    history: AdminHistoryRecord[];
  } | null> {
    const db = this.getDatabase();

    const [equipment] = await db
      .select()
      .from(equipamentos)
      .where(eq(equipamentos.id, id))
      .limit(1);

    if (!equipment) {
      return null;
    }

    const history = await db
      .select()
      .from(historicoMovimentacoes)
      .where(eq(historicoMovimentacoes.equipamentoId, equipment.id))
      .orderBy(
        asc(historicoMovimentacoes.criadoEm),
        asc(historicoMovimentacoes.id),
      );

    return {
      equipment: mapEquipmentRowToAdminRecord(equipment),
      history: history.map(mapHistoryRowToAdminRecord),
    };
  }

  async transitionEquipmentStatus(
    params: TransitionEquipmentStatusParams,
  ): Promise<{
    equipment: AdminEquipmentRecord;
    history: AdminHistoryRecord[];
  }> {
    const db = this.getDatabase();

    return db.transaction(async (tx) => {
      const [current] = await tx
        .select()
        .from(equipamentos)
        .where(eq(equipamentos.id, params.equipmentId))
        .for("update");

      if (!current) {
        throw new NotFoundError("Equipamento não encontrado.");
      }

      const currentStatus = current.status as EquipmentStatus;
      params.validateForCurrentStatus(currentStatus);
      const { novoStatus, observacaoPublica, observacaoInterna } = params.input;
      const nextRecebidoEm =
        novoStatus === "RECEBIDO"
          ? (current.recebidoEm ?? params.now)
          : current.recebidoEm;

      const [updated] = await tx
        .update(equipamentos)
        .set({
          status: novoStatus,
          recebidoEm: nextRecebidoEm,
          atualizadoEm: params.now,
        })
        .where(eq(equipamentos.id, current.id))
        .returning();

      if (!updated) {
        throw new NotFoundError("Equipamento não encontrado.");
      }

      await tx.insert(historicoMovimentacoes).values({
        equipamentoId: current.id,
        statusAnterior: currentStatus,
        statusNovo: novoStatus,
        operadorId: params.operator.id,
        autorRotulo: params.operator.nome,
        observacaoPublica,
        observacaoInterna,
        criadoEm: params.now,
      });

      const history = await tx
        .select()
        .from(historicoMovimentacoes)
        .where(eq(historicoMovimentacoes.equipamentoId, current.id))
        .orderBy(
          asc(historicoMovimentacoes.criadoEm),
          asc(historicoMovimentacoes.id),
        );

      return {
        equipment: mapEquipmentRowToAdminRecord(updated),
        history: history.map(mapHistoryRowToAdminRecord),
      };
    });
  }

  async createPresencialEquipment(
    data: CreatePresencialEquipmentRecord,
  ): Promise<{
    equipment: AdminEquipmentRecord;
    history: AdminHistoryRecord[];
  }> {
    const db = this.getDatabase();

    try {
      return await db.transaction(async (tx) => {
        const [inserted] = await tx
          .insert(equipamentos)
          .values({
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
          })
          .returning();

        if (!inserted) {
          throw new Error("Falha ao registrar equipamento presencial.");
        }

        const [insertedHistory] = await tx
          .insert(historicoMovimentacoes)
          .values({
            equipamentoId: inserted.id,
            statusAnterior: null,
            statusNovo: "RECEBIDO",
            operadorId: data.operadorId,
            autorRotulo: data.autorRotulo,
            observacaoPublica: data.observacaoPublica,
            observacaoInterna: data.observacaoInterna,
            criadoEm: data.criadoEm,
          })
          .returning();

        return {
          equipment: mapEquipmentRowToAdminRecord(inserted),
          history: insertedHistory
            ? [mapHistoryRowToAdminRecord(insertedHistory)]
            : [],
        };
      });
    } catch (error) {
      if (isProtocolUniqueViolation(error)) {
        throw new ProtocolCollisionError();
      }
      throw error;
    }
  }
}

let defaultRepository: DrizzleEquipmentRepository | null = null;

export function getEquipmentRepository(): DrizzleEquipmentRepository {
  if (!defaultRepository) {
    defaultRepository = new DrizzleEquipmentRepository();
  }
  return defaultRepository;
}
