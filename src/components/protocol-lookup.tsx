"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { StatusBadge } from "@/components/status-badge";
import type { PublicProtocolDTO } from "@/domain/equipment-schemas";
import { EQUIPMENT_STATUS_PHASES } from "@/domain/equipment-status";

interface ProtocolLookupProps {
  initialCode?: string;
  initialResult?: PublicProtocolDTO | null;
  initialError?: string | null;
}

function formatDateTimePtBr(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) {
    return isoString;
  }
  return new Intl.DateTimeFormat("pt-BR", {
    dateStyle: "short",
    timeStyle: "short",
    timeZone: "America/Sao_Paulo",
  }).format(date);
}

export function ProtocolLookup({
  initialCode = "",
  initialResult = null,
  initialError = null,
}: ProtocolLookupProps) {
  const [code, setCode] = useState(initialCode);
  const [inputError, setInputError] = useState<string | null>(null);
  const [lookupError, setLookupError] = useState<string | null>(initialError);
  const [isLoading, setIsLoading] = useState(false);
  const [result, setResult] = useState<PublicProtocolDTO | null>(initialResult);
  const [hasSearched, setHasSearched] = useState(
    Boolean(initialResult || initialError),
  );

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isLoading) {
      return;
    }

    const normalized = code.trim().toUpperCase();
    if (!normalized) {
      setInputError("Informe o código do protocolo para consultar.");
      return;
    }

    setCode(normalized);
    setInputError(null);
    setLookupError(null);
    setIsLoading(true);
    setHasSearched(true);

    try {
      const response = await fetch(
        `/api/protocolos/${encodeURIComponent(normalized)}`,
        {
          method: "GET",
          cache: "no-store",
        },
      );

      const data = await response.json().catch(() => null);

      if (!response.ok) {
        setResult(null);
        setLookupError(
          data?.error?.message ??
            "Protocolo não encontrado. Verifique o código informado e tente novamente.",
        );
        return;
      }

      setResult((data?.protocol as PublicProtocolDTO) ?? null);
    } catch {
      setResult(null);
      setLookupError(
        "Não foi possível consultar o protocolo agora. Tente novamente em instantes.",
      );
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <div className="space-y-6">
      <form
        onSubmit={handleSubmit}
        noValidate
        className="rounded-2xl border border-stone-900/10 bg-white p-6"
      >
        <label
          htmlFor="protocoloCodigo"
          className="block text-sm font-medium text-stone-800"
        >
          Código do protocolo
        </label>
        <div className="mt-2 flex flex-col gap-3 sm:flex-row">
          <input
            id="protocoloCodigo"
            name="codigo"
            type="text"
            value={code}
            onChange={(e) => {
              setCode(e.target.value.toUpperCase());
              if (inputError) setInputError(null);
            }}
            aria-invalid={Boolean(inputError)}
            aria-describedby={
              inputError ? "protocoloCodigo-error" : "protocoloCodigo-hint"
            }
            placeholder="Ex.: ECO-2026-8F4K2M9A"
            className="block w-full flex-1 rounded-[10px] border border-stone-900/15 bg-white px-3.5 py-2.5 font-mono text-sm uppercase text-stone-900 placeholder:font-sans placeholder:normal-case placeholder:text-stone-400 focus:border-[#1b5e3f] focus:outline-none focus:ring-2 focus:ring-[#1b5e3f]/20"
          />
          <button
            type="submit"
            disabled={isLoading}
            className="inline-flex shrink-0 items-center justify-center rounded-[10px] bg-[#1b5e3f] px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#164b32] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1b5e3f] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isLoading ? "Consultando..." : "Consultar protocolo"}
          </button>
        </div>
        <p id="protocoloCodigo-hint" className="mt-2 text-xs text-stone-500">
          O código é exibido na tela de confirmação logo após o cadastro da
          intenção de doação.
        </p>
        {inputError && (
          <p id="protocoloCodigo-error" className="mt-1.5 text-xs text-red-700">
            {inputError}
          </p>
        )}
      </form>

      {!hasSearched && !isLoading && (
        <div className="rounded-2xl border border-dashed border-stone-900/15 bg-white/70 p-6 text-center">
          <p className="text-sm font-medium text-stone-700">
            Informe seu código acima para acompanhar o status do equipamento.
          </p>
          <p className="mt-1 text-xs text-stone-500">
            Ainda não cadastrou um item?{" "}
            <Link
              href="/doar"
              className="font-medium text-[#1b5e3f] hover:underline"
            >
              Registrar intenção de doação
            </Link>
          </p>
        </div>
      )}

      {isLoading && (
        <div
          role="status"
          aria-live="polite"
          className="rounded-2xl border border-stone-900/10 bg-white p-6 text-sm text-stone-600"
        >
          Buscando informações do protocolo...
        </div>
      )}

      {!isLoading && lookupError && (
        <div
          role="alert"
          className="rounded-2xl border border-amber-300/70 bg-amber-50/80 p-6"
        >
          <h2 className="text-base font-medium text-amber-950">
            Não foi possível localizar o protocolo
          </h2>
          <p className="mt-1 text-sm text-amber-900">{lookupError}</p>
        </div>
      )}

      {!isLoading && result && (
        <section
          aria-labelledby="protocol-result-heading"
          className="space-y-6 rounded-2xl border border-stone-900/10 bg-white p-6 sm:p-8"
        >
          <div className="flex flex-col gap-3 border-b border-stone-900/10 pb-5 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <p className="text-xs font-medium text-stone-500">Protocolo</p>
              <h2
                id="protocol-result-heading"
                className="mt-1 font-mono text-xl font-medium tabular-nums text-stone-900"
              >
                {result.protocolo}
              </h2>
              <p className="mt-1 text-sm text-stone-600">
                {EQUIPMENT_STATUS_PHASES[result.status]}
              </p>
            </div>
            <StatusBadge status={result.status} />
          </div>

          <dl className="grid gap-4 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-xs font-medium text-stone-500">Categoria</dt>
              <dd className="mt-1 font-medium text-stone-900">
                {result.categoriaLabel}
              </dd>
            </div>

            <div>
              <dt className="text-xs font-medium text-stone-500">
                Marca e modelo
              </dt>
              <dd className="mt-1 font-medium text-stone-900">
                {[result.marca, result.modelo].filter(Boolean).join(" · ") ||
                  "Não informado"}
              </dd>
            </div>

            <div>
              <dt className="text-xs font-medium text-stone-500">
                Data de registro
              </dt>
              <dd className="mt-1 tabular-nums text-stone-700">
                {formatDateTimePtBr(result.criadoEm)}
              </dd>
            </div>

            <div>
              <dt className="text-xs font-medium text-stone-500">
                Última atualização
              </dt>
              <dd className="mt-1 tabular-nums text-stone-700">
                {formatDateTimePtBr(result.atualizadoEm)}
              </dd>
            </div>
          </dl>

          <div className="border-t border-stone-900/10 pt-5">
            <h3 className="text-base font-medium text-stone-900">
              Linha do tempo pública
            </h3>

            {result.historico.length === 0 ? (
              <p className="mt-2 text-sm text-stone-500">
                Nenhuma movimentação pública registrada ainda.
              </p>
            ) : (
              <ol className="mt-4 space-y-4">
                {result.historico.map((item, index) => (
                  <li
                    key={`${item.statusNovo}-${item.criadoEm}-${index}`}
                    className="relative border-l-2 border-[#1b5e3f]/30 pl-4"
                  >
                    <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
                      <span className="text-sm font-medium text-stone-900">
                        {item.statusNovoLabel}
                      </span>
                      <time
                        dateTime={item.criadoEm}
                        className="font-mono text-xs tabular-nums text-stone-500"
                      >
                        {formatDateTimePtBr(item.criadoEm)}
                      </time>
                    </div>
                    {item.observacaoPublica && (
                      <p className="mt-1 text-sm leading-relaxed text-stone-600">
                        {item.observacaoPublica}
                      </p>
                    )}
                  </li>
                ))}
              </ol>
            )}
          </div>

          <div className="rounded-xl border border-stone-900/10 bg-[#f7f6f2] p-3.5 text-xs text-stone-600">
            Por privacidade (LGPD), dados pessoais do doador e anotações
            internas da organização não são exibidos nesta consulta pública.
          </div>
        </section>
      )}
    </div>
  );
}
