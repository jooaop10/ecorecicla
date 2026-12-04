import type { Metadata } from "next";
import { headers } from "next/headers";
import { lookupProtocol } from "@/application/lookup-protocol";
import { ProtocolLookup } from "@/components/protocol-lookup";
import type { PublicProtocolDTO } from "@/domain/equipment-schemas";
import { NotFoundError } from "@/domain/errors";
import { getEquipmentRepository } from "@/infrastructure/db/equipment-repository";
import {
  defaultProtocolRateLimiter,
  getClientRateLimitKeyFromHeaders,
  type RateLimiter,
} from "@/infrastructure/security/rate-limit";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Consultar Protocolo — EcoRecicla",
  description:
    "Acompanhe o status e a linha do tempo pública da sua doação de equipamento eletrônico pelo código de protocolo.",
};

interface ConsultarPageProps {
  searchParams: Promise<{ codigo?: string }>;
}

const MAX_QUERY_CODE_LENGTH = 64;

export async function loadInitialProtocolLookup(
  rawCode: string | undefined,
  requestHeaders: Headers,
  options?: {
    rateLimiter?: RateLimiter;
    lookup?: (code: string) => Promise<PublicProtocolDTO>;
  },
): Promise<{
  initialCode: string;
  initialResult: PublicProtocolDTO | null;
  initialError: string | null;
}> {
  const initialCode =
    typeof rawCode === "string"
      ? rawCode.trim().slice(0, MAX_QUERY_CODE_LENGTH).toUpperCase()
      : "";

  if (!initialCode) {
    return {
      initialCode: "",
      initialResult: null,
      initialError: null,
    };
  }

  const limiter = options?.rateLimiter ?? defaultProtocolRateLimiter;
  const rateDecision = limiter.consume(
    `protocolo:${getClientRateLimitKeyFromHeaders(requestHeaders)}`,
  );

  if (!rateDecision.allowed) {
    return {
      initialCode,
      initialResult: null,
      initialError:
        "Muitas solicitações em sequência. Aguarde alguns instantes e tente novamente.",
    };
  }

  const performLookup =
    options?.lookup ??
    ((code: string) =>
      lookupProtocol(code, { repo: getEquipmentRepository() }));

  try {
    const initialResult = await performLookup(initialCode);
    return {
      initialCode,
      initialResult,
      initialError: null,
    };
  } catch (error) {
    if (error instanceof NotFoundError) {
      return {
        initialCode,
        initialResult: null,
        initialError: error.message,
      };
    }

    return {
      initialCode,
      initialResult: null,
      initialError:
        "Não foi possível consultar o protocolo agora. Tente novamente em instantes.",
    };
  }
}

export default async function ConsultarPage({
  searchParams,
}: ConsultarPageProps) {
  const params = await searchParams;
  const requestHeaders = await headers();
  const { initialCode, initialResult, initialError } =
    await loadInitialProtocolLookup(params.codigo, requestHeaders);

  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6 sm:py-12">
      <div className="mb-8">
        <p className="text-xs font-medium text-[#1b5e3f]">
          Acompanhamento em duas vias · Privacidade LGPD
        </p>
        <h1 className="mt-1.5 font-serif text-3xl font-medium tracking-tight text-stone-900">
          Consultar protocolo
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-stone-600">
          Digite o código de protocolo recebido ao cadastrar sua intenção de
          doação para visualizar a situação atual e o histórico público de
          atualizações.
        </p>
      </div>

      <ProtocolLookup
        key={initialCode || "empty"}
        initialCode={initialCode}
        initialResult={initialResult}
        initialError={initialError}
      />
    </div>
  );
}
