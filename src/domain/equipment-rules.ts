import { createHash, randomBytes } from "node:crypto";
import {
  normalizePhoneDigits,
  PROTOCOL_ALPHABET,
  PROTOCOL_RANDOM_LENGTH,
  type EquipmentCategory,
} from "./equipment-schemas";

export * from "./equipment-schemas";

/**
 * Gera um código de protocolo não sequencial de alta entropia.
 * Formato: `ECO-AAAA-XXXXXXXX`.
 */
export function generateProtocolCode(now: Date = new Date()): string {
  const year = now.getUTCFullYear();
  const bytes = randomBytes(PROTOCOL_RANDOM_LENGTH);
  let suffix = "";

  for (let i = 0; i < PROTOCOL_RANDOM_LENGTH; i += 1) {
    const byte = bytes[i] ?? 0;
    // 256 % 32 === 0, evitando viés modular ao mapear bytes aleatórios.
    suffix += PROTOCOL_ALPHABET[byte % PROTOCOL_ALPHABET.length];
  }

  return `ECO-${year}-${suffix}`;
}

function normalizeForSignature(value: string | null | undefined): string {
  if (!value) {
    return "";
  }
  return value.trim().toLowerCase().replace(/\s+/g, " ");
}

export interface DuplicateSignatureInput {
  doadorTelefone?: string | null;
  doadorEmail?: string | null;
  categoria: EquipmentCategory;
  marca?: string | null;
  modelo?: string | null;
  descricao: string;
}

/**
 * Gera assinatura determinística (SHA-256) para detectar reenvios idênticos na janela de 5 min.
 */
export function buildDuplicateSignature(
  input: DuplicateSignatureInput,
): string {
  const phoneNormalized = input.doadorTelefone
    ? normalizePhoneDigits(input.doadorTelefone)
    : "";
  const emailNormalized = normalizeForSignature(input.doadorEmail);

  const payload = [
    phoneNormalized,
    emailNormalized,
    input.categoria,
    normalizeForSignature(input.marca),
    normalizeForSignature(input.modelo),
    normalizeForSignature(input.descricao),
  ].join("|");

  return createHash("sha256").update(payload).digest("hex");
}
