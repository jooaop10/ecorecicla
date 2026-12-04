import { and, eq, gt, lte } from "drizzle-orm";
import type {
  AuthRepository,
  OperatorRecord,
  SessionRecord,
} from "@/application/auth-service";
import { getDb, type AppDatabase } from "@/infrastructure/db/client";
import { operadores, sessoes } from "@/infrastructure/db/schema";

/**
 * Repositório PostgreSQL (Drizzle) para autenticação, lockout e sessões opacas.
 */
export class DrizzleAuthRepository implements AuthRepository {
  private readonly getDatabase: () => AppDatabase;

  constructor(database?: AppDatabase) {
    this.getDatabase = () => database ?? getDb();
  }

  async findOperatorByEmail(email: string): Promise<OperatorRecord | null> {
    const db = this.getDatabase();
    const [row] = await db
      .select({
        id: operadores.id,
        nome: operadores.nome,
        email: operadores.email,
        senhaHash: operadores.senhaHash,
        ativo: operadores.ativo,
        tentativasFalhas: operadores.tentativasFalhas,
        bloqueadoAte: operadores.bloqueadoAte,
      })
      .from(operadores)
      .where(eq(operadores.email, email))
      .limit(1);

    return row ?? null;
  }

  async recordFailedLoginAttempt(params: {
    operatorId: string;
    maxAttempts: number;
    lockoutDurationMs: number;
    now: Date;
  }): Promise<{ tentativasFalhas: number; bloqueadoAte: Date | null }> {
    const db = this.getDatabase();

    return db.transaction(async (tx) => {
      const [current] = await tx
        .select({
          tentativasFalhas: operadores.tentativasFalhas,
          bloqueadoAte: operadores.bloqueadoAte,
        })
        .from(operadores)
        .where(eq(operadores.id, params.operatorId))
        .for("update");

      if (!current) {
        return { tentativasFalhas: 0, bloqueadoAte: null };
      }

      const lockExpired =
        current.bloqueadoAte !== null && current.bloqueadoAte <= params.now;
      const baseAttempts = lockExpired ? 0 : current.tentativasFalhas;
      const nextAttempts = baseAttempts + 1;
      const nextBlockedUntil =
        nextAttempts >= params.maxAttempts
          ? new Date(params.now.getTime() + params.lockoutDurationMs)
          : null;

      await tx
        .update(operadores)
        .set({
          tentativasFalhas: nextAttempts,
          bloqueadoAte: nextBlockedUntil,
          atualizadoEm: params.now,
        })
        .where(eq(operadores.id, params.operatorId));

      return {
        tentativasFalhas: nextAttempts,
        bloqueadoAte: nextBlockedUntil,
      };
    });
  }

  async resetLoginFailuresAndCreateSession(params: {
    operatorId: string;
    tokenHash: string;
    expiresAt: Date;
    now: Date;
  }): Promise<void> {
    const db = this.getDatabase();
    await db.transaction(async (tx) => {
      await tx
        .update(operadores)
        .set({
          tentativasFalhas: 0,
          bloqueadoAte: null,
          atualizadoEm: params.now,
        })
        .where(eq(operadores.id, params.operatorId));

      // Limpeza oportunista de sessões expiradas.
      await tx.delete(sessoes).where(lte(sessoes.expiraEm, params.now));

      await tx.insert(sessoes).values({
        operadorId: params.operatorId,
        tokenHash: params.tokenHash,
        expiraEm: params.expiresAt,
        criadoEm: params.now,
      });
    });
  }

  async findActiveSessionWithOperator(
    tokenHash: string,
    now: Date,
  ): Promise<{ session: SessionRecord; operator: OperatorRecord } | null> {
    const db = this.getDatabase();
    const [row] = await db
      .select({
        session: {
          id: sessoes.id,
          operadorId: sessoes.operadorId,
          tokenHash: sessoes.tokenHash,
          expiraEm: sessoes.expiraEm,
          criadoEm: sessoes.criadoEm,
        },
        operator: {
          id: operadores.id,
          nome: operadores.nome,
          email: operadores.email,
          senhaHash: operadores.senhaHash,
          ativo: operadores.ativo,
          tentativasFalhas: operadores.tentativasFalhas,
          bloqueadoAte: operadores.bloqueadoAte,
        },
      })
      .from(sessoes)
      .innerJoin(operadores, eq(sessoes.operadorId, operadores.id))
      .where(
        and(
          eq(sessoes.tokenHash, tokenHash),
          gt(sessoes.expiraEm, now),
          eq(operadores.ativo, true),
        ),
      )
      .limit(1);

    return row ?? null;
  }

  async deleteSessionByTokenHash(tokenHash: string): Promise<void> {
    const db = this.getDatabase();
    await db.delete(sessoes).where(eq(sessoes.tokenHash, tokenHash));
  }
}
