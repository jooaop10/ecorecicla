import { z } from "zod";

const emptyToUndefined = (val: unknown) => {
  if (typeof val !== "string") {
    return val;
  }
  const trimmed = val.trim();
  return trimmed.length > 0 ? trimmed : undefined;
};

const envSchema = z.object({
  NODE_ENV: z
    .enum(["development", "test", "production"])
    .default("development"),
  DATABASE_URL: z.preprocess(
    emptyToUndefined,
    z.string().url("DATABASE_URL deve ser uma URL PostgreSQL válida.").optional(),
  ),
  DATABASE_URL_DIRECT: z.preprocess(
    emptyToUndefined,
    z
      .string()
      .url("DATABASE_URL_DIRECT deve ser uma URL PostgreSQL válida.")
      .optional(),
  ),
  APP_URL: z.preprocess(
    emptyToUndefined,
    z
      .string()
      .url("APP_URL deve ser uma URL válida (ex.: http://localhost:3000).")
      .default("http://localhost:3000"),
  ),
  PARTNER_ORG_NAME: z.preprocess(
    emptyToUndefined,
    z.string().min(2).max(120).optional(),
  ),
  PARTNER_ORG_DESCRIPTION: z.preprocess(
    emptyToUndefined,
    z.string().min(5).max(500).optional(),
  ),
  PARTNER_ORG_CONTACT: z.preprocess(
    emptyToUndefined,
    z.string().min(3).max(240).optional(),
  ),
});

export type AppEnv = z.infer<typeof envSchema>;

/**
 * Faz parsing e validação das variáveis de ambiente fornecidas.
 */
export function parseEnv(
  rawEnv: Record<string, string | undefined> = process.env,
): AppEnv {
  const result = envSchema.safeParse(rawEnv);
  if (!result.success) {
    const details = result.error.issues
      .map((issue) => `${issue.path.join(".") || "env"}: ${issue.message}`)
      .join("; ");
    throw new Error(`Configuração de ambiente inválida: ${details}`);
  }
  return result.data;
}

/**
 * Retorna a configuração de ambiente validada para o runtime atual.
 */
export function getEnv(): AppEnv {
  return parseEnv(process.env);
}

/**
 * Garante a existência da URL de conexão de banco para operações de persistência.
 */
export function requireDatabaseUrl(
  rawEnv: Record<string, string | undefined> = process.env,
): string {
  const env = parseEnv(rawEnv);
  if (!env.DATABASE_URL) {
    throw new Error(
      "Variável DATABASE_URL não configurada. Consulte o arquivo .env.example.",
    );
  }
  return env.DATABASE_URL;
}
