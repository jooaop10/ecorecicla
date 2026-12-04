import { describe, expect, it } from "vitest";
import nextConfig from "../../next.config";
import { ValidationError } from "@/domain/errors";
import {
  hashPassword,
  MAX_OPERATOR_PASSWORD_LENGTH,
  MIN_OPERATOR_PASSWORD_LENGTH,
  validateOperatorPassword,
  verifyPassword,
} from "@/infrastructure/security/password";
import { getClientRateLimitKeyFromHeaders } from "@/infrastructure/security/rate-limit";
import {
  generateSessionToken,
  getClearedSessionCookieOptions,
  getSessionCookieOptions,
  hashSessionToken,
  SESSION_COOKIE_NAME,
  verifyMutationOrigin,
} from "@/infrastructure/security/session";

describe("Segurança de senhas com scrypt e timingSafeEqual", () => {
  it("gera hashes salgados únicos e valida senha corretamente", async () => {
    const hashA = await hashPassword("SenhaForte#2026");
    const hashB = await hashPassword("SenhaForte#2026");

    expect(hashA).not.toBe(hashB);
    expect(hashA.startsWith("scrypt$16384$8$1$")).toBe(true);
    await expect(verifyPassword("SenhaForte#2026", hashA)).resolves.toBe(true);
    await expect(verifyPassword("SenhaForte#2026", hashB)).resolves.toBe(true);
    await expect(verifyPassword("SenhaErrada#2026", hashA)).resolves.toBe(
      false,
    );
  });

  it("rejeita hashes malformados ou vazios sem lançar exceção", async () => {
    await expect(verifyPassword("SenhaForte#2026", "")).resolves.toBe(false);
    await expect(
      verifyPassword("SenhaForte#2026", "scrypt$100$8$1$aa$bb"),
    ).resolves.toBe(false);
    await expect(
      verifyPassword("SenhaForte#2026", "bcrypt$invalido"),
    ).resolves.toBe(false);
    await expect(verifyPassword("", "scrypt$16384$8$1$aa$bb")).resolves.toBe(
      false,
    );
  });

  it("valida requisitos mínimos e máximos de senha de operador", () => {
    expect(validateOperatorPassword("SenhaValida#2026")).toBe(
      "SenhaValida#2026",
    );
    expect(() =>
      validateOperatorPassword("a".repeat(MIN_OPERATOR_PASSWORD_LENGTH - 1)),
    ).toThrow(ValidationError);
    expect(() =>
      validateOperatorPassword("a".repeat(MAX_OPERATOR_PASSWORD_LENGTH + 1)),
    ).toThrow(ValidationError);
    expect(() => validateOperatorPassword(" ".repeat(12))).toThrow(
      ValidationError,
    );
  });
});

describe("Segurança de sessão opaca, cookies e validação de origem", () => {
  it("gera tokens aleatórios de alta entropia e hash SHA-256 determinístico", () => {
    const tokenA = generateSessionToken();
    const tokenB = generateSessionToken();

    expect(tokenA).not.toBe(tokenB);
    expect(tokenA.length).toBeGreaterThanOrEqual(40);

    const hashA1 = hashSessionToken(tokenA);
    const hashA2 = hashSessionToken(tokenA);
    const hashB = hashSessionToken(tokenB);

    expect(hashA1).toMatch(/^[0-9a-f]{64}$/);
    expect(hashA1).toBe(hashA2);
    expect(hashA1).not.toBe(hashB);
    expect(hashA1).not.toContain(tokenA);
  });

  it("configura atributos seguros de cookie HttpOnly/SameSite/Secure", () => {
    const expiresAt = new Date("2026-11-26T12:00:00.000Z");

    const devCookie = getSessionCookieOptions(expiresAt, false);
    expect(devCookie).toMatchObject({
      name: SESSION_COOKIE_NAME,
      httpOnly: true,
      secure: false,
      sameSite: "lax",
      path: "/",
      expires: expiresAt,
    });

    const prodCookie = getSessionCookieOptions(expiresAt, true);
    expect(prodCookie.secure).toBe(true);

    const cleared = getClearedSessionCookieOptions(true);
    expect(cleared.maxAge).toBe(0);
    expect(cleared.secure).toBe(true);
  });

  it("valida origem em mutações contra CSRF", () => {
    const sameOriginHeaders = new Headers({
      host: "localhost:3000",
      origin: "http://localhost:3000",
      "sec-fetch-site": "same-origin",
    });
    expect(
      verifyMutationOrigin(sameOriginHeaders, {
        requestUrl: "http://localhost:3000/api/auth/logout",
        appUrl: "http://localhost:3000",
      }),
    ).toBe(true);

    const crossOriginHeaders = new Headers({
      host: "ecorecicla.vercel.app",
      origin: "https://atacante.exemplo",
    });
    expect(
      verifyMutationOrigin(crossOriginHeaders, {
        requestUrl: "https://ecorecicla.vercel.app/api/auth/logout",
        appUrl: "https://ecorecicla.vercel.app",
      }),
    ).toBe(false);

    const crossSiteFetchHeaders = new Headers({
      host: "ecorecicla.vercel.app",
      "sec-fetch-site": "cross-site",
    });
    expect(
      verifyMutationOrigin(crossSiteFetchHeaders, {
        requestUrl: "https://ecorecicla.vercel.app/api/auth/logout",
        appUrl: "https://ecorecicla.vercel.app",
      }),
    ).toBe(false);

    const refererCrossHeaders = new Headers({
      host: "localhost:3000",
      referer: "https://outro-site.exemplo/form",
    });
    expect(
      verifyMutationOrigin(refererCrossHeaders, {
        requestUrl: "http://localhost:3000/api/auth/logout",
        appUrl: "http://localhost:3000",
      }),
    ).toBe(false);

    // Fail-closed quando Origin e Referer estão ambos ausentes
    const missingOriginAndReferer = new Headers({
      host: "localhost:3000",
    });
    expect(
      verifyMutationOrigin(missingOriginAndReferer, {
        requestUrl: "http://localhost:3000/api/auth/logout",
        appUrl: "http://localhost:3000",
      }),
    ).toBe(false);

    // Rejeita sec-fetch-site: same-site (ex.: subdomínio irmão não confiável)
    const sameSiteHeaders = new Headers({
      host: "ecorecicla.vercel.app",
      origin: "https://ecorecicla.vercel.app",
      "sec-fetch-site": "same-site",
    });
    expect(
      verifyMutationOrigin(sameSiteHeaders, {
        requestUrl: "https://ecorecicla.vercel.app/api/auth/logout",
        appUrl: "https://ecorecicla.vercel.app",
      }),
    ).toBe(false);

    // Em produção sem APP_URL configurada, não aceita fallback http://localhost:3000
    const prevNodeEnv = process.env.NODE_ENV;
    const prevAppUrl = process.env.APP_URL;
    try {
      (process.env as Record<string, string | undefined>).NODE_ENV =
        "production";
      delete process.env.APP_URL;
      const prodLocalhostOrigin = new Headers({
        host: "ecorecicla.vercel.app",
        "x-forwarded-proto": "https",
        origin: "http://localhost:3000",
      });
      expect(
        verifyMutationOrigin(prodLocalhostOrigin, {
          requestUrl: "https://ecorecicla.vercel.app/api/auth/logout",
        }),
      ).toBe(false);
    } finally {
      (process.env as Record<string, string | undefined>).NODE_ENV = prevNodeEnv;
      if (prevAppUrl === undefined) {
        delete process.env.APP_URL;
      } else {
        process.env.APP_URL = prevAppUrl;
      }
    }
  });

  it("valida formato de IP no rate limiter e configura cabeçalhos de segurança e no-store em next.config.ts", async () => {
    expect(
      getClientRateLimitKeyFromHeaders(
        new Headers({ "x-forwarded-for": "chave-forjada-nao-ip" }),
      ),
    ).toBe("local");

    expect(
      getClientRateLimitKeyFromHeaders(
        new Headers({ "x-vercel-forwarded-for": "203.0.113.5, 10.0.0.1" }),
      ),
    ).toBe("203.0.113.5");

    const rules = await nextConfig.headers?.();
    expect(rules).toBeDefined();
    const globalRule = rules?.find((rule) => rule.source === "/(.*)");
    const adminRule = rules?.find((rule) => rule.source === "/admin/:path*");
    const lookupRule = rules?.find((rule) => rule.source === "/consultar");
    const apiRule = rules?.find((rule) => rule.source === "/api/:path*");

    expect(globalRule?.headers).toEqual(
      expect.arrayContaining([
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "X-Frame-Options", value: "DENY" },
        {
          key: "Referrer-Policy",
          value: "strict-origin-when-cross-origin",
        },
      ]),
    );
    expect(adminRule?.headers).toContainEqual({
      key: "Cache-Control",
      value: "no-store, max-age=0",
    });
    expect(lookupRule?.headers).toContainEqual({
      key: "Cache-Control",
      value: "no-store, max-age=0",
    });
    expect(apiRule?.headers).toContainEqual({
      key: "Cache-Control",
      value: "no-store, max-age=0",
    });
  });
});
