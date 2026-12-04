"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import type { AdminEquipmentDetailDTO } from "@/application/equipment-repository";
import { formatDateTimePtBr } from "@/components/format-date";
import {
  IconAlertCircle,
  IconArrowLeft,
  IconCheck,
  IconCopy,
  IconExternalLink,
  IconLock,
} from "@/components/icons";
import { StatusBadge } from "@/components/status-badge";
import {
  MIN_TRANSITION_REASON_LENGTH,
  validateTransitionInput,
} from "@/domain/equipment-schemas";
import {
  EQUIPMENT_STATUS_LABELS,
  requiresReasonOnTransition,
  type EquipmentStatus,
} from "@/domain/equipment-status";
import { DomainError } from "@/domain/errors";

interface AdminEquipmentDetailProps {
  initialEquipment: AdminEquipmentDetailDTO;
  backHref?: string;
}

const CONTROL_CLASS =
  "mt-1 block h-10 w-full rounded-[var(--r-ctrl)] border border-[var(--hairline-strong)] bg-[var(--surface)] px-3 text-sm text-[var(--text-1)] transition-colors duration-[140ms] ease-[var(--ease)] focus:border-[var(--accent)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]/20";

const TEXTAREA_CLASS =
  "mt-1 block w-full rounded-[var(--r-ctrl)] border border-[var(--hairline-strong)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--text-1)] placeholder:text-[var(--text-3)] transition-colors duration-[140ms] ease-[var(--ease)] focus:border-[var(--accent)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]/20";

export function AdminEquipmentDetail({
  initialEquipment,
  backHref = "/admin",
}: AdminEquipmentDetailProps) {
  const router = useRouter();
  const [equipment, setEquipment] =
    useState<AdminEquipmentDetailDTO>(initialEquipment);
  const [selectedStatus, setSelectedStatus] = useState<string>(
    initialEquipment.allowedNextStatuses[0] ?? "",
  );
  const [observacaoInterna, setObservacaoInterna] = useState("");
  const [observacaoPublica, setObservacaoPublica] = useState("");
  const [confirmedTerminal, setConfirmedTerminal] = useState(false);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [copiedProtocol, setCopiedProtocol] = useState(false);
  const copyTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimeoutRef.current) {
        clearTimeout(copyTimeoutRef.current);
      }
    };
  }, []);

  const targetStatus = selectedStatus as EquipmentStatus | "";
  const needsReasonAndConfirmation = Boolean(
    targetStatus && requiresReasonOnTransition(targetStatus),
  );

  async function handleCopyProtocol() {
    try {
      await navigator.clipboard.writeText(equipment.protocolo);
      setCopiedProtocol(true);
      if (copyTimeoutRef.current) {
        clearTimeout(copyTimeoutRef.current);
      }
      copyTimeoutRef.current = setTimeout(() => setCopiedProtocol(false), 3000);
    } catch {
      setCopiedProtocol(false);
    }
  }

  async function handleTransitionSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSubmitting || !selectedStatus) {
      return;
    }

    setErrorMessage(null);
    setSuccessMessage(null);

    if (needsReasonAndConfirmation && !confirmedTerminal) {
      setErrorMessage(
        "Marque a caixa de confirmação explícita antes de mover o equipamento para um estado final.",
      );
      return;
    }

    const payload = {
      novoStatus: selectedStatus,
      observacaoInterna: observacaoInterna || null,
      observacaoPublica: observacaoPublica || null,
    };

    try {
      validateTransitionInput(equipment.status, payload);
    } catch (error) {
      if (error instanceof DomainError) {
        setErrorMessage(error.message);
        return;
      }
      setErrorMessage("Verifique os dados da movimentação.");
      return;
    }

    setIsSubmitting(true);

    try {
      const response = await fetch(
        `/api/admin/equipamentos/${encodeURIComponent(equipment.id)}/status`,
        {
          method: "PATCH",
          headers: {
            "content-type": "application/json",
          },
          cache: "no-store",
          body: JSON.stringify(payload),
        },
      );

      if (response.status === 401) {
        router.push("/admin/login");
        router.refresh();
        return;
      }

      const data = await response.json().catch(() => null);
      if (!response.ok || !data?.equipment) {
        setErrorMessage(
          data?.error?.message ??
            "Não foi possível atualizar o status do equipamento.",
        );
        return;
      }

      const updated = data.equipment as AdminEquipmentDetailDTO;
      setEquipment(updated);
      setSelectedStatus(updated.allowedNextStatuses[0] ?? "");
      setObservacaoInterna("");
      setObservacaoPublica("");
      setConfirmedTerminal(false);
      setSuccessMessage(
        `Status atualizado para "${updated.statusLabel}" com registro gravado no histórico.`,
      );
    } catch {
      setErrorMessage(
        "Erro de conexão ao salvar a transição de status. Tente novamente.",
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <Link
          href={backHref}
          className="inline-flex h-8 items-center gap-2 rounded-[var(--r-ctrl)] px-2 text-sm font-medium text-[var(--text-2)] transition-colors duration-[140ms] ease-[var(--ease)] hover:bg-[var(--raised)] hover:text-[var(--text-1)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2"
        >
          <IconArrowLeft size={16} />
          <span>Voltar para a listagem administrativa</span>
        </Link>
      </div>

      {/* Cabeçalho do equipamento */}
      <section className="rounded-[var(--r-panel)] border border-[var(--hairline)] bg-[var(--surface)] p-6 shadow-[var(--shadow-sm)]">
        <div className="flex flex-col gap-4 border-b border-[var(--hairline)] pb-5 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex rounded-[4px] bg-[var(--raised)] px-2 py-0.5 text-xs font-medium text-[var(--text-2)]">
                Origem: {equipment.origemLabel}
              </span>
              <span className="font-mono-tabular text-xs text-[var(--text-3)]">
                ID: {equipment.id}
              </span>
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-3">
              <h1 className="font-mono-tabular text-2xl font-medium tracking-[-0.02em] text-[var(--text-1)]">
                {equipment.protocolo}
              </h1>
              <button
                type="button"
                onClick={handleCopyProtocol}
                className="inline-flex h-8 items-center gap-1.5 rounded-[var(--r-ctrl)] border border-[var(--hairline-strong)] bg-[var(--surface)] px-3 text-xs font-medium text-[var(--text-1)] transition-colors duration-[140ms] ease-[var(--ease)] hover:bg-[var(--raised)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2"
              >
                {copiedProtocol ? <IconCheck size={16} /> : <IconCopy size={16} />}
                <span>{copiedProtocol ? "Copiado" : "Copiar protocolo"}</span>
              </button>
              <span className="sr-only" role="status" aria-live="polite">
                {copiedProtocol ? "Código de protocolo copiado" : ""}
              </span>
            </div>
            <p className="mt-1 text-sm text-[var(--text-2)]">
              {equipment.statusPhase}
            </p>
          </div>

          <div className="flex flex-col items-start gap-2 sm:items-end">
            <StatusBadge status={equipment.status} />
            <Link
              href={`/consultar?codigo=${encodeURIComponent(equipment.protocolo)}`}
              className="inline-flex h-8 items-center gap-1.5 rounded-[var(--r-ctrl)] px-2 text-xs font-medium text-[var(--accent-ink)] transition-colors duration-[140ms] ease-[var(--ease)] hover:bg-[var(--accent-soft)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2"
            >
              <span>Ver visão pública do protocolo</span>
              <IconExternalLink size={16} />
            </Link>
          </div>
        </div>

        <dl className="mt-5 grid gap-4 text-sm sm:grid-cols-3">
          <div>
            <dt className="text-xs font-medium text-[var(--text-3)]">
              Cadastrado em
            </dt>
            <dd className="mt-1 font-mono-tabular text-[var(--text-1)]">
              {formatDateTimePtBr(equipment.criadoEm)}
            </dd>
          </div>
          <div>
            <dt className="text-xs font-medium text-[var(--text-3)]">
              Recebido fisicamente em
            </dt>
            <dd
              className={`mt-1 ${
                equipment.recebidoEm
                  ? "font-mono-tabular text-[var(--text-1)]"
                  : "text-[var(--text-3)]"
              }`}
            >
              {equipment.recebidoEm
                ? formatDateTimePtBr(equipment.recebidoEm)
                : "Ainda não recebido fisicamente"}
            </dd>
          </div>
          <div>
            <dt className="text-xs font-medium text-[var(--text-3)]">
              Última atualização
            </dt>
            <dd className="mt-1 font-mono-tabular text-[var(--text-1)]">
              {formatDateTimePtBr(equipment.atualizadoEm)}
            </dd>
          </div>
        </dl>
      </section>

      <div className="grid gap-5 lg:grid-cols-2">
        {/* Dados do equipamento */}
        <section className="rounded-[var(--r-panel)] border border-[var(--hairline)] bg-[var(--surface)] p-6 shadow-[var(--shadow-sm)]">
          <h2 className="text-base font-medium text-[var(--text-1)]">
            Dados do equipamento
          </h2>
          <dl className="mt-4 grid gap-4 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-xs font-medium text-[var(--text-3)]">
                Categoria
              </dt>
              <dd className="mt-1 font-medium text-[var(--text-1)]">
                {equipment.categoriaLabel}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-[var(--text-3)]">
                Marca e modelo
              </dt>
              <dd className="mt-1 font-medium text-[var(--text-1)]">
                {[equipment.marca, equipment.modelo]
                  .filter(Boolean)
                  .join(" · ") || "Não informado"}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-[var(--text-3)]">
                Condição de funcionamento
              </dt>
              <dd className="mt-1 text-[var(--text-2)]">
                {equipment.condicaoFuncionamentoLabel}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-[var(--text-3)]">
                Estado de conservação
              </dt>
              <dd className="mt-1 text-[var(--text-2)]">
                {equipment.estadoConservacaoLabel}
              </dd>
            </div>
            <div className="sm:col-span-2">
              <dt className="text-xs font-medium text-[var(--text-3)]">
                Descrição
              </dt>
              <dd className="mt-2 whitespace-pre-wrap rounded-[var(--r-ctrl)] border border-[var(--hairline)] bg-[var(--raised)] p-3 text-sm text-[var(--text-1)]">
                {equipment.descricao}
              </dd>
            </div>
          </dl>
        </section>

        {/* Dados do doador (uso exclusivo da equipe autenticada) */}
        <section className="rounded-[var(--r-panel)] border border-[var(--hairline)] bg-[var(--surface)] p-6 shadow-[var(--shadow-sm)]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-medium text-[var(--text-1)]">
              Contato do doador (restrito à equipe)
            </h2>
            <span className="inline-flex items-center gap-1.5 rounded-[var(--r-sm)] border border-[var(--st-wait-bd)] bg-[var(--st-wait-bg)] px-2.5 py-1 text-xs font-medium text-[var(--st-wait-tx)]">
              <IconLock size={16} />
              <span>LGPD · Sigiloso</span>
            </span>
          </div>

          {!equipment.doadorNome &&
          !equipment.doadorTelefone &&
          !equipment.doadorEmail &&
          !equipment.doadorBairro ? (
            <p className="mt-4 rounded-[var(--r-ctrl)] border border-[var(--hairline)] bg-[var(--raised)] p-4 text-sm text-[var(--text-2)]">
              Entrega presencial registrada sem identificação do doador.
            </p>
          ) : (
            <dl className="mt-4 grid gap-4 text-sm sm:grid-cols-2">
              <div>
                <dt className="text-xs font-medium text-[var(--text-3)]">
                  Nome
                </dt>
                <dd className="mt-1 font-medium text-[var(--text-1)]">
                  {equipment.doadorNome ?? "Não informado"}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-medium text-[var(--text-3)]">
                  Bairro ou região
                </dt>
                <dd className="mt-1 text-[var(--text-2)]">
                  {equipment.doadorBairro ?? "Não informado"}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-medium text-[var(--text-3)]">
                  Telefone / WhatsApp
                </dt>
                <dd className="mt-1 font-mono-tabular text-[var(--text-2)]">
                  {equipment.doadorTelefone ?? "Não informado"}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-medium text-[var(--text-3)]">
                  E-mail
                </dt>
                <dd className="mt-1 break-all text-[var(--text-2)]">
                  {equipment.doadorEmail ?? "Não informado"}
                </dd>
              </div>
            </dl>
          )}

          {equipment.origem === "COMUNIDADE" && (
            <p className="mt-4 text-xs text-[var(--text-3)]">
              Aceite do aviso de privacidade registrado no envio:{" "}
              <strong className="font-medium text-[var(--text-1)]">
                {equipment.consentimentoPrivacidade ? "Sim" : "Não"}
              </strong>
              .
            </p>
          )}
        </section>
      </div>

      {/* Formulário de transição controlada de status */}
      <section className="rounded-[var(--r-panel)] border border-[var(--hairline)] bg-[var(--surface)] p-6 shadow-[var(--shadow-sm)]">
        <h2 className="text-base font-medium text-[var(--text-1)]">
          Atualizar status e registrar movimentação
        </h2>

        {successMessage && (
          <div
            role="status"
            aria-live="polite"
            className="mt-4 flex items-start gap-2.5 rounded-[var(--r-ctrl)] border border-[var(--st-dona-bd)] bg-[var(--st-dona-bg)] p-4 text-sm font-medium text-[var(--st-dona-tx)]"
          >
            <IconCheck size={16} className="mt-0.5" />
            <span>{successMessage}</span>
          </div>
        )}

        {errorMessage && (
          <div
            role="alert"
            className="mt-4 flex items-start gap-2.5 rounded-[var(--r-ctrl)] border border-[var(--err-bd)] bg-[var(--err-bg)] p-4 text-sm font-medium text-[var(--err-tx)]"
          >
            <IconAlertCircle size={16} className="mt-0.5" />
            <span>{errorMessage}</span>
          </div>
        )}

        {equipment.isTerminal ? (
          <div className="mt-4 flex items-start gap-2.5 rounded-[var(--r-ctrl)] border border-[var(--hairline)] bg-[var(--raised)] p-4 text-sm text-[var(--text-2)]">
            <IconLock size={16} className="mt-0.5 text-[var(--text-3)]" />
            <p>
              Este equipamento encontra-se em estado final (
              <strong className="font-medium text-[var(--text-1)]">
                {equipment.statusLabel}
              </strong>
              ). Conforme as regras de rastreabilidade, estados finais são
              imutáveis e não permitem novas transições.
            </p>
          </div>
        ) : (
          <form onSubmit={handleTransitionSubmit} className="mt-4 space-y-5">
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label
                  htmlFor="novoStatus"
                  className="block text-sm font-medium text-[var(--text-1)]"
                >
                  Próximo status permitido{" "}
                  <span className="text-[var(--err-tx)]">*</span>
                </label>
                <span className="text-xs text-[var(--text-3)]">
                  Apenas transições válidas
                </span>
              </div>
              <select
                id="novoStatus"
                name="novoStatus"
                value={selectedStatus}
                onChange={(e) => {
                  setSelectedStatus(e.target.value);
                  setConfirmedTerminal(false);
                  setErrorMessage(null);
                }}
                className={CONTROL_CLASS}
              >
                {equipment.allowedNextStatuses.map((nextStatus) => (
                  <option key={nextStatus} value={nextStatus}>
                    {EQUIPMENT_STATUS_LABELS[nextStatus]}
                  </option>
                ))}
              </select>
              {selectedStatus === "RECEBIDO" && (
                <p className="mt-2 text-xs text-[var(--st-recv-tx)]">
                  Ao confirmar{" "}
                  <strong className="font-medium">Recebido fisicamente</strong>,
                  o sistema registrará a data/hora da posse física e liberará as
                  etapas de triagem e destinação final.
                </p>
              )}
            </div>

            <div className="grid gap-4 lg:grid-cols-2">
              <div className="rounded-[var(--r-card)] border border-[var(--hairline)] bg-[var(--raised)] p-4">
                <label
                  htmlFor="observacaoInterna"
                  className="block text-sm font-medium text-[var(--text-1)]"
                >
                  Observação interna{" "}
                  {needsReasonAndConfirmation ? (
                    <span className="text-xs font-medium text-[var(--err-tx)]">
                      (obrigatória se não houver mensagem pública — mín.{" "}
                      {MIN_TRANSITION_REASON_LENGTH} caracteres)
                    </span>
                  ) : (
                    <span className="text-xs font-normal text-[var(--text-3)]">
                      (opcional · sigilosa)
                    </span>
                  )}
                </label>
                <textarea
                  id="observacaoInterna"
                  name="observacaoInterna"
                  rows={3}
                  maxLength={1000}
                  value={observacaoInterna}
                  onChange={(e) => {
                    setObservacaoInterna(e.target.value);
                    if (errorMessage) setErrorMessage(null);
                  }}
                  aria-describedby="observacaoInterna-hint"
                  placeholder={
                    needsReasonAndConfirmation
                      ? "Descreva o destino final ou o motivo do cancelamento (ex.: Doado para escola municipal X / Equipamento sem reparo encaminhado à cooperativa Y)."
                      : "Anotação visível apenas para operadores do painel"
                  }
                  className={TEXTAREA_CLASS}
                />
                <p
                  id="observacaoInterna-hint"
                  className="mt-2 rounded-[var(--r-sm)] border border-[var(--st-wait-bd)] bg-[var(--st-wait-bg)] px-2.5 py-1.5 text-xs text-[var(--st-wait-tx)]"
                >
                  Restrita ao painel administrativo — nunca é exibida na
                  consulta pública por protocolo
                </p>
              </div>

              <div className="rounded-[var(--r-card)] border border-[var(--hairline)] bg-[var(--raised)] p-4">
                <label
                  htmlFor="observacaoPublica"
                  className="block text-sm font-medium text-[var(--text-1)]"
                >
                  Mensagem pública para o doador{" "}
                  <span className="text-xs font-normal text-[var(--text-3)]">
                    (opcional · visível no protocolo)
                  </span>
                </label>
                <textarea
                  id="observacaoPublica"
                  name="observacaoPublica"
                  rows={3}
                  maxLength={500}
                  value={observacaoPublica}
                  onChange={(e) => {
                    setObservacaoPublica(e.target.value);
                    if (errorMessage) setErrorMessage(null);
                  }}
                  aria-describedby="observacaoPublica-hint"
                  placeholder="Ex.: Equipamento recebido na sede e em avaliação técnica"
                  className={TEXTAREA_CLASS}
                />
                <p
                  id="observacaoPublica-hint"
                  className="mt-2 rounded-[var(--r-sm)] border border-[var(--st-dona-bd)] bg-[var(--st-dona-bg)] px-2.5 py-1.5 text-xs text-[var(--st-dona-tx)]"
                >
                  Se preenchida, ficará visível ao doador na consulta pública do
                  protocolo (não inclua dados pessoais)
                </p>
              </div>
            </div>

            {needsReasonAndConfirmation && (
              <div className="rounded-[var(--r-ctrl)] border border-[var(--st-wait-bd)] bg-[var(--st-wait-bg)] p-4">
                <label className="flex items-start gap-3">
                  <input
                    id="confirmacaoIrreversivel"
                    type="checkbox"
                    checked={confirmedTerminal}
                    onChange={(e) => {
                      setConfirmedTerminal(e.target.checked);
                      if (errorMessage) setErrorMessage(null);
                    }}
                    className="mt-1 h-4 w-4 rounded border-[var(--hairline-strong)] accent-[var(--accent)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2"
                  />
                  <span className="text-sm font-medium text-[var(--st-wait-tx)]">
                    Confirmo que esta movimentação para{" "}
                    <strong className="font-semibold">
                      {targetStatus ? EQUIPMENT_STATUS_LABELS[targetStatus] : ""}
                    </strong>{" "}
                    é definitiva e encerra o ciclo deste equipamento no sistema.
                  </span>
                </label>
              </div>
            )}

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={isSubmitting || !selectedStatus}
                className="inline-flex h-10 items-center justify-center rounded-[var(--r-ctrl)] bg-[var(--btn-primary-bg)] px-5 text-sm font-medium text-[var(--btn-primary-text)] transition-[background-color,transform] duration-[140ms] ease-[var(--ease)] hover:bg-[var(--btn-primary-hover)] active:scale-[0.98] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--surface)] disabled:cursor-not-allowed disabled:opacity-45 disabled:active:scale-100"
              >
                {isSubmitting ? "Salvando movimentação..." : "Salvar atualização"}
              </button>
            </div>
          </form>
        )}
      </section>

      {/* Histórico cronológico imutável */}
      <section className="rounded-[var(--r-panel)] border border-[var(--hairline)] bg-[var(--surface)] p-6 shadow-[var(--shadow-sm)]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-medium text-[var(--text-1)]">
            Histórico cronológico imutável
          </h2>
          <span className="font-mono-tabular text-xs text-[var(--text-3)]">
            {equipment.historico.length} evento(s)
          </span>
        </div>

        <ol className="mt-4 space-y-4">
          {equipment.historico.map((entry, idx) => {
            const isLatest = idx === equipment.historico.length - 1;
            return (
              <li
                key={entry.id}
                className={`border-l-2 pl-4 ${
                  isLatest
                    ? "border-[var(--accent)]"
                    : "border-[var(--hairline-strong)]"
                }`}
              >
                <div className="rounded-[var(--r-card)] border border-[var(--hairline)] bg-[var(--raised)] p-4">
                  <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
                    <p className="text-sm font-medium text-[var(--text-1)]">
                      {entry.statusAnteriorLabel
                        ? `${entry.statusAnteriorLabel} → ${entry.statusNovoLabel}`
                        : `Registro inicial → ${entry.statusNovoLabel}`}
                    </p>
                    <time
                      dateTime={entry.criadoEm}
                      className="font-mono-tabular text-xs text-[var(--text-3)]"
                    >
                      {formatDateTimePtBr(entry.criadoEm)}
                    </time>
                  </div>

                  <p className="mt-1 text-xs text-[var(--text-2)]">
                    Autor:{" "}
                    <strong className="font-medium text-[var(--text-1)]">
                      {entry.autorRotulo}
                    </strong>
                  </p>

                  {entry.observacaoPublica && (
                    <div className="mt-3 rounded-[var(--r-sm)] border border-[var(--st-dona-bd)] bg-[var(--st-dona-bg)] p-3 text-xs leading-4 text-[var(--st-dona-tx)]">
                      <span className="font-medium">Pública no protocolo:</span>{" "}
                      {entry.observacaoPublica}
                    </div>
                  )}

                  {entry.observacaoInterna && (
                    <div className="mt-2 rounded-[var(--r-sm)] border border-[var(--st-wait-bd)] bg-[var(--st-wait-bg)] p-3 text-xs leading-4 text-[var(--st-wait-tx)]">
                      <span className="font-medium">Interna (sigilosa):</span>{" "}
                      {entry.observacaoInterna}
                    </div>
                  )}
                </div>
              </li>
            );
          })}
        </ol>
      </section>
    </div>
  );
}
