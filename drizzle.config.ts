import { existsSync } from "node:fs";
import path from "node:path";
import { defineConfig } from "drizzle-kit";

if (typeof process.loadEnvFile === "function") {
  // `.env.local` é carregado primeiro para ter precedência sobre `.env` sem sobrescrever variáveis já definidas no ambiente.
  for (const filename of [".env.local", ".env"]) {
    const filePath = path.resolve(process.cwd(), filename);
    if (existsSync(filePath)) {
      process.loadEnvFile(filePath);
    }
  }
}

export default defineConfig({
  schema: "./src/infrastructure/db/schema.ts",
  out: "./drizzle",
  dialect: "postgresql",
  dbCredentials: {
    url:
      process.env.DATABASE_URL_DIRECT?.trim() ||
      process.env.DATABASE_URL?.trim() ||
      "",
  },
});
