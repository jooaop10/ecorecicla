import {
  randomBytes,
  scrypt as nodeScrypt,
  timingSafeEqual,
  type ScryptOptions,
} from "node:crypto";
import { ValidationError } from "@/domain/errors";

const SCRYPT_N = 16384;
const SCRYPT_R = 8;
const SCRYPT_P = 1;
const SCRYPT_KEYLEN = 64;
const SALT_BYTES = 16;

export const MIN_OPERATOR_PASSWORD_LENGTH = 10;
export const MAX_OPERATOR_PASSWORD_LENGTH = 128;

// Hash dummy sintaticamente válido para equalizar tempo de resposta quando e-mail não existe ou está inativo.
const DUMMY_PASSWORD_HASH =
  "scrypt$16384$8$1$000102030405060708090a0b0c0d0e0f$" + "00".repeat(64);

function scryptAsync(
  password: string,
  salt: Buffer,
  keylen: number,
  options: ScryptOptions,
): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    nodeScrypt(password, salt, keylen, options, (err, derivedKey) => {
      if (err) {
        reject(err);
        return;
      }
      resolve(derivedKey);
    });
  });
}

/**
 * Valida requisitos mínimos de senha para provisionamento de operadores via CLI.
 */
export function validateOperatorPassword(password: string): string {
  if (
    typeof password !== "string" ||
    password.trim().length === 0 ||
    password.length < MIN_OPERATOR_PASSWORD_LENGTH ||
    password.length > MAX_OPERATOR_PASSWORD_LENGTH
  ) {
    throw new ValidationError(
      `A senha do operador deve ter entre ${MIN_OPERATOR_PASSWORD_LENGTH} e ${MAX_OPERATOR_PASSWORD_LENGTH} caracteres.`,
      {
        senha: [
          `Informe uma senha com pelo menos ${MIN_OPERATOR_PASSWORD_LENGTH} e no máximo ${MAX_OPERATOR_PASSWORD_LENGTH} caracteres.`,
        ],
      },
    );
  }

  return password;
}

/**
 * Gera hash salgado com `crypto.scrypt` nativo.
 * Formato persistido: `scrypt$<N>$<r>$<p>$<saltHex>$<hashHex>`.
 */
export async function hashPassword(password: string): Promise<string> {
  if (typeof password !== "string" || password.length === 0) {
    throw new ValidationError("A senha não pode ser vazia.");
  }

  const salt = randomBytes(SALT_BYTES);
  const derivedKey = await scryptAsync(password, salt, SCRYPT_KEYLEN, {
    N: SCRYPT_N,
    r: SCRYPT_R,
    p: SCRYPT_P,
  });

  return [
    "scrypt",
    String(SCRYPT_N),
    String(SCRYPT_R),
    String(SCRYPT_P),
    salt.toString("hex"),
    derivedKey.toString("hex"),
  ].join("$");
}

/**
 * Verifica senha contra hash `scrypt` utilizando comparação em tempo constante (`timingSafeEqual`).
 */
export async function verifyPassword(
  password: string,
  storedHash: string,
): Promise<boolean> {
  if (
    typeof password !== "string" ||
    password.length === 0 ||
    typeof storedHash !== "string"
  ) {
    return false;
  }

  const parts = storedHash.split("$");
  if (parts.length !== 6 || parts[0] !== "scrypt") {
    return false;
  }

  const n = Number(parts[1]);
  const r = Number(parts[2]);
  const p = Number(parts[3]);
  const saltHex = parts[4];
  const hashHex = parts[5];

  if (
    !Number.isInteger(n) ||
    !Number.isInteger(r) ||
    !Number.isInteger(p) ||
    n < 1024 ||
    r < 1 ||
    p < 1 ||
    !saltHex ||
    !hashHex ||
    !/^[0-9a-f]+$/i.test(saltHex) ||
    !/^[0-9a-f]+$/i.test(hashHex) ||
    saltHex.length % 2 !== 0 ||
    hashHex.length % 2 !== 0
  ) {
    return false;
  }

  const salt = Buffer.from(saltHex, "hex");
  const expectedHash = Buffer.from(hashHex, "hex");

  if (salt.length < 8 || expectedHash.length < 16) {
    return false;
  }

  try {
    const derivedKey = await scryptAsync(password, salt, expectedHash.length, {
      N: n,
      r: r,
      p: p,
    });

    if (derivedKey.length !== expectedHash.length) {
      return false;
    }

    return timingSafeEqual(derivedKey, expectedHash);
  } catch {
    return false;
  }
}

/**
 * Executa uma verificação dummy para evitar enumeração de e-mail por canal lateral de tempo.
 */
export async function simulatePasswordCheck(password: string): Promise<void> {
  await verifyPassword(password, DUMMY_PASSWORD_HASH);
}
