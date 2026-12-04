import { existsSync } from "node:fs";
import path from "node:path";
import { createInterface } from "node:readline/promises";
import { Writable } from "node:stream";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { createDbClient } from "../src/infrastructure/db/client";
import { operadores, sessoes } from "../src/infrastructure/db/schema";
import {
  hashPassword,
  validateOperatorPassword,
} from "../src/infrastructure/security/password";

function loadEnvFiles(): void {
  if (typeof process.loadEnvFile !== "function") {
    return;
  }

  // Node.js `process.loadEnvFile` não sobrescreve chaves já definidas;
  // portanto `.env.local` é carregado primeiro para manter precedência sobre `.env`.
  for (const filename of [".env.local", ".env"]) {
    const filePath = path.resolve(process.cwd(), filename);
    if (existsSync(filePath)) {
      process.loadEnvFile(filePath);
    }
  }
}

interface CliOptions {
  name?: string;
  email?: string;
  password?: string;
  updatePassword: boolean;
}

function parseArgs(argv: string[]): CliOptions {
  const options: CliOptions = {
    updatePassword: false,
  };

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (!arg) continue;

    if (arg === "--update-password") {
      options.updatePassword = true;
      continue;
    }

    const [flag, inlineValue] = arg.includes("=")
      ? [arg.slice(0, arg.indexOf("=")), arg.slice(arg.indexOf("=") + 1)]
      : [arg, undefined];

    const nextValue = inlineValue ?? argv[i + 1];
    const advance = inlineValue === undefined && nextValue !== undefined;

    if ((flag === "--name" || flag === "--nome") && nextValue !== undefined) {
      options.name = nextValue;
      if (advance) i += 1;
    } else if (flag === "--email" && nextValue !== undefined) {
      options.email = nextValue;
      if (advance) i += 1;
    } else if (
      (flag === "--password" || flag === "--senha") &&
      nextValue !== undefined
    ) {
      options.password = nextValue;
      if (advance) i += 1;
    }
  }

  return options;
}

const operatorInputSchema = z.object({
  nome: z
    .string()
    .trim()
    .min(2, "O nome deve ter pelo menos 2 caracteres.")
    .max(120, "O nome deve ter no máximo 120 caracteres."),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .email("Informe um e-mail válido.")
    .max(160, "O e-mail deve ter no máximo 160 caracteres."),
});

async function promptHiddenPassword(promptLabel: string): Promise<string> {
  if (!process.stdin.isTTY || !process.stdout.isTTY) {
    const rl = createInterface({
      input: process.stdin,
      output: process.stdout,
    });
    try {
      return await rl.question(promptLabel);
    } finally {
      rl.close();
    }
  }

  let muted = false;
  const mutableStdout = new Writable({
    write(chunk, encoding, callback) {
      if (!muted) {
        process.stdout.write(chunk, encoding);
      }
      callback();
    },
  });

  const rl = createInterface({
    input: process.stdin,
    output: mutableStdout,
    terminal: true,
  });

  try {
    process.stdout.write(promptLabel);
    muted = true;
    const answer = await rl.question("");
    process.stdout.write("\n");
    return answer;
  } finally {
    muted = false;
    rl.close();
  }
}

async function promptMissingFields(options: CliOptions): Promise<{
  name: string;
  email: string;
  password: string;
}> {
  if (options.name && options.email && options.password) {
    return {
      name: options.name,
      email: options.email,
      password: options.password,
    };
  }

  const rl = createInterface({
    input: process.stdin,
    output: process.stdout,
  });

  let name = options.name;
  let email = options.email;

  try {
    name ??= await rl.question("Nome completo do operador: ");
    email ??= await rl.question("E-mail do operador: ");
  } finally {
    rl.close();
  }

  const password =
    options.password ??
    (await promptHiddenPassword("Senha inicial (mínimo 10 caracteres): "));

  return { name, email, password };
}

async function main(): Promise<void> {
  loadEnvFiles();

  const connectionString =
    process.env.DATABASE_URL_DIRECT?.trim() || process.env.DATABASE_URL?.trim();

  if (!connectionString) {
    throw new Error(
      "Defina DATABASE_URL_DIRECT ou DATABASE_URL (ex.: em .env.local) antes de executar operator:create.",
    );
  }

  const cliOptions = parseArgs(process.argv.slice(2));
  const rawInput = await promptMissingFields(cliOptions);

  const parsed = operatorInputSchema.safeParse({
    nome: rawInput.name,
    email: rawInput.email,
  });

  if (!parsed.success) {
    const messages = parsed.error.issues.map((issue) => issue.message).join(" ");
    throw new Error(`Dados inválidos: ${messages}`);
  }

  const validatedPassword = validateOperatorPassword(rawInput.password);
  const senhaHash = await hashPassword(validatedPassword);

  const { pool, db } = createDbClient(connectionString);

  try {
    const [existing] = await db
      .select({
        id: operadores.id,
        email: operadores.email,
      })
      .from(operadores)
      .where(eq(operadores.email, parsed.data.email))
      .limit(1);

    if (existing) {
      if (!cliOptions.updatePassword) {
        throw new Error(
          `Já existe um operador cadastrado com o e-mail "${parsed.data.email}". Use --update-password para atualizar a senha e reativar a conta.`,
        );
      }

      await db.transaction(async (tx) => {
        await tx
          .update(operadores)
          .set({
            nome: parsed.data.nome,
            senhaHash,
            ativo: true,
            tentativasFalhas: 0,
            bloqueadoAte: null,
            atualizadoEm: new Date(),
          })
          .where(eq(operadores.id, existing.id));

        // Revoga todas as sessões ativas ao redefinir a senha do operador.
        await tx.delete(sessoes).where(eq(sessoes.operadorId, existing.id));
      });

      console.log(
        `Operador atualizado e sessões anteriores revogadas com sucesso: ${parsed.data.nome} <${parsed.data.email}>`,
      );
      return;
    }

    await db.insert(operadores).values({
      nome: parsed.data.nome,
      email: parsed.data.email,
      senhaHash,
      ativo: true,
      tentativasFalhas: 0,
    });

    console.log(
      `Operador criado com sucesso: ${parsed.data.nome} <${parsed.data.email}>`,
    );
  } finally {
    await pool.end();
  }
}

main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : String(error);
  console.error(`Erro ao provisionar operador: ${message}`);
  process.exitCode = 1;
});
