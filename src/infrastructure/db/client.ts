import { Pool } from "@neondatabase/serverless";
import { drizzle, type NeonDatabase } from "drizzle-orm/neon-serverless";
import { requireDatabaseUrl } from "@/infrastructure/config/env";
import * as schema from "./schema";

export type AppDatabase = NeonDatabase<typeof schema>;

let cachedPool: Pool | null = null;
let cachedDb: AppDatabase | null = null;

/**
 * Cria uma instância isolada de pool + Drizzle ORM para PostgreSQL/Neon Serverless.
 */
export function createDbClient(connectionString: string): {
  pool: Pool;
  db: AppDatabase;
} {
  const pool = new Pool({
    connectionString,
    max: 5,
    idleTimeoutMillis: 10_000,
    connectionTimeoutMillis: 10_000,
  });

  // Evita exceção não tratada quando conexões ociosas são encerradas após scale-to-zero do Neon.
  pool.on("error", (err: unknown) => {
    const dbErr =
      err instanceof Error ? (err as Error & { code?: string }) : undefined;
    console.error("[EcoRecicla DB] Erro em conexão ociosa do pool:", {
      name: dbErr?.name ?? "UnknownError",
      code: dbErr?.code,
    });
  });

  const db = drizzle({ client: pool, schema });
  return { pool, db };
}

/**
 * Retorna a instância compartilhada de banco para o runtime serverless/Next.js.
 */
export function getDb(): AppDatabase {
  if (cachedDb) {
    return cachedDb;
  }

  const connectionString = requireDatabaseUrl();
  const { pool, db } = createDbClient(connectionString);
  cachedPool = pool;
  cachedDb = db;
  return cachedDb;
}

/**
 * Encerra o pool compartilhado, útil em scripts CLI após execução pontual.
 */
export async function closeDb(): Promise<void> {
  if (cachedPool) {
    await cachedPool.end();
    cachedPool = null;
    cachedDb = null;
  }
}
