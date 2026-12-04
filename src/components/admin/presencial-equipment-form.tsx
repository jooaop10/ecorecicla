"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import type { AdminEquipmentDetailDTO } from "@/application/equipment-repository";
import {
  IconAlertCircle,
  IconBox,
  IconCheck,
  IconCopy,
} from "@/components/icons";
import { StatusBadge } from "@/components/status-badge";
import {
  CONSERVATION_STATES,
  CONSERVATION_STATE_LABELS,
  EQUIPMENT_CATEGORIES,
  EQUIPMENT_CATEGORY_LABELS,
  presencialEquipmentSchema,
  WORKING_CONDITIONS,
  WORKING_CONDITION_LABELS,
  zodErrorToFieldErrors,
} from "@/domain/equipment-schemas";
import type { FieldErrors } from "@/domain/errors";

interface FormState {
  doadorNome: string;
  doadorTelefone: string;
  doadorEmail: string;
  doadorBairro: string;
  categoria: string;
  marca: string;
  modelo: string;
  condicaoFuncionamento: string;
  estadoConservacao: string;
  descricao: string;
  observacaoPublica: string;
  observacaoInterna: string;
}

const INITIAL_STATE: FormState = {
  doadorNome: "",
  doadorTelefone: "",
  doadorEmail: "",
  doadorBairro: "",
  categoria: "",
  marca: "",
  modelo: "",
  condicaoFuncionamento: "",
  estadoConservacao: "",
  descricao: "",
  observacaoPublica: "",
  observacaoInterna: "",
};

const CONTROL_BASE =
  "mt-1 block w-full rounded-[var(--r-ctrl)] border bg-[var(--surface)] px-3 text-sm text-[var(--text-1)] placeholder:text-[var(--text-3)] transition-colors duration-[140ms] ease-[var(--ease)] focus:outline-none focus-visible:ring-2";

const INPUT_CLASS = `${CONTROL_BASE} h-10 border-[var(--hairline-strong)] focus:border-[var(--accent)] focus-visible:ring-[var(--accent)]/20`;

const ERROR_INPUT_CLASS = `${CONTROL_BASE} h-10 border-[var(--err-bd)] focus:border-[var(--err-tx)] focus-visible:ring-[var(--err-tx)]/20`;

const TEXTAREA_CLASS = `${CONTROL_BASE} py-2 border-[var(--hairline-strong)] focus:border-[var(--accent)] focus-visible:ring-[var(--accent)]/20`;

const ERROR_TEXTAREA_CLASS = `${CONTROL_BASE} py-2 border-[var(--err-bd)] focus:border-[var(--err-tx)] focus-visible:ring-[var(--err-tx)]/20`;

export function PresencialEquipmentForm() {
  const router = useRouter();
  const [form, setForm] = useState<FormState>(INITIAL_STATE);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [created, setCreated] = useState<AdminEquipmentDetailDTO | null>(null);
  const [copied, setCopied] = useState(false);
  const copyTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const confirmationHeadingRef = useRef<HTMLHeadingElement | null>(null);

  useEffect(() => {
    if (created) {
      confirmationHeadingRef.current?.focus();
    }
  }, [created]);

  useEffect(() => {
    return () => {
      if (copyTimeoutRef.current) {
        clearTimeout(copyTimeoutRef.current);
      }
    };
  }, []);

  function updateField<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((prev) => ({ ...prev, [key]: value }));
    setFieldErrors((prev) => {
      if (!prev[key]) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
    if (formError) {
      setFormError(null);
    }
  }

  async function handleCopyProtocol(protocolo: string) {
    try {
      await navigator.clipboard.writeText(protocolo);
      setCopied(true);
      if (copyTimeoutRef.current) {
        clearTimeout(copyTimeoutRef.current);
      }
      copyTimeoutRef.current = setTimeout(() => setCopied(false), 3000);
    } catch {
      setCopied(false);
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSubmitting) {
      return;
    }

    setFormError(null);

    const payload = {
      doadorNome: form.doadorNome || null,
      doadorTelefone: form.doadorTelefone || null,
      doadorEmail: form.doadorEmail || null,
      doadorBairro: form.doadorBairro || null,
      categoria: form.categoria,
      marca: form.marca || null,
      modelo: form.modelo || null,
      condicaoFuncionamento: form.condicaoFuncionamento,
      estadoConservacao: form.estadoConservacao,
      descricao: form.descricao,
      observacaoPublica: form.observacaoPublica || null,
      observacaoInterna: form.observacaoInterna || null,
    };

    const parsed = presencialEquipmentSchema.safeParse(payload);
    if (!parsed.success) {
      setFieldErrors(zodErrorToFieldErrors(parsed.error));
      setFormError(
        "Revise os campos destacados antes de concluir o registro presencial.",
      );
      return;
    }

    setFieldErrors({});
    setIsSubmitting(true);

    try {
      const response = await fetch("/api/admin/equipamentos", {
        method: "POST",
        headers: {
          "content-type": "application/json",
        },
        cache: "no-store",
        body: JSON.stringify(payload),
      });

      if (response.status === 401) {
        router.push("/admin/login");
        router.refresh();
        return;
      }

      const data = await response.json().catch(() => null);
      if (!response.ok || !data?.equipment) {
        if (data?.error?.fieldErrors) {
          setFieldErrors(data.error.fieldErrors);
        }
        setFormError(
          data?.error?.message ??
            "Não foi possível registrar o equipamento presencial.",
        );
        return;
      }

      setCreated(data.equipment as AdminEquipmentDetailDTO);
      setCopied(false);
    } catch {
      setFormError(
        "Erro de conexão ao registrar recebimento presencial. Tente novamente.",
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  if (created) {
    return (
      <section
        role="status"
        aria-live="polite"
        className="rounded-[var(--r-panel)] border border-[var(--hairline)] bg-[var(--surface)] p-6 shadow-[var(--shadow-sm)] sm:p-8"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <StatusBadge status={created.status} />
          <span className="inline-flex rounded-[4px] bg-[var(--raised)] px-2 py-0.5 text-xs font-medium text-[var(--text-2)]">
            Origem: {created.origemLabel}
          </span>
        </div>

        <h2
          ref={confirmationHeadingRef}
          tabIndex={-1}
          className="mt-4 text-2xl font-medium tracking-[-0.02em] text-[var(--text-1)] focus:outline-none"
        >
          Recebimento presencial registrado
        </h2>
        <p className="mt-2 text-sm leading-5 text-[var(--text-2)]">
          O equipamento já foi incluído diretamente com posse física confirmada
          e protocolo pronto para acompanhamento.
        </p>

        <div className="mt-6 rounded-[var(--r-card)] border border-[var(--hairline)] bg-[var(--raised)] p-5">
          <p className="text-xs font-medium text-[var(--text-3)]">
            Código de protocolo gerado
          </p>
          <div className="mt-2 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="font-mono-tabular text-2xl font-medium text-[var(--text-1)]">
              {created.protocolo}
            </p>
            <button
              type="button"
              onClick={() => handleCopyProtocol(created.protocolo)}
              className="inline-flex h-10 items-center justify-center gap-2 rounded-[var(--r-ctrl)] border border-[var(--hairline-strong)] bg-[var(--surface)] px-4 text-sm font-medium text-[var(--text-1)] transition-colors duration-[140ms] ease-[var(--ease)] hover:bg-[var(--raised)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2"
            >
              {copied ? <IconCheck size={16} /> : <IconCopy size={16} />}
              <span>{copied ? "Protocolo copiado" : "Copiar protocolo"}</span>
            </button>
          </div>
        </div>

        <div className="mt-6 flex flex-col gap-3 sm:flex-row">
          <Link
            href={`/admin/equipamentos/${created.id}`}
            className="inline-flex h-10 items-center justify-center rounded-[var(--r-ctrl)] bg-[var(--btn-primary-bg)] px-5 text-sm font-medium text-[var(--btn-primary-text)] transition-colors duration-[140ms] ease-[var(--ease)] hover:bg-[var(--btn-primary-hover)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2"
          >
            Gerenciar este equipamento
          </Link>
          <button
            type="button"
            onClick={() => {
              setCreated(null);
              setForm(INITIAL_STATE);
              setFieldErrors({});
              setFormError(null);
            }}
            className="inline-flex h-10 items-center justify-center rounded-[var(--r-ctrl)] border border-[var(--hairline-strong)] bg-[var(--surface)] px-5 text-sm font-medium text-[var(--text-1)] transition-colors duration-[140ms] ease-[var(--ease)] hover:bg-[var(--raised)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2"
          >
            Registrar outro recebimento
          </button>
          <Link
            href="/admin"
            className="inline-flex h-10 items-center justify-center rounded-[var(--r-ctrl)] px-4 text-sm font-medium text-[var(--text-2)] transition-colors duration-[140ms] ease-[var(--ease)] hover:bg-[var(--raised)] hover:text-[var(--text-1)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2"
          >
            Voltar ao painel
          </Link>
        </div>
      </section>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      className="space-y-6 rounded-[var(--r-panel)] border border-[var(--hairline)] bg-[var(--surface)] p-6 shadow-[var(--shadow-sm)] sm:p-8"
    >
      <div className="flex items-start gap-2.5 rounded-[var(--r-ctrl)] border border-[var(--hairline)] bg-[var(--raised)] p-4 text-sm text-[var(--text-2)]">
        <IconBox size={16} className="mt-0.5 text-[var(--text-3)]" />
        <p>
          <strong className="font-medium text-[var(--text-1)]">
            Cadastro presencial:
          </strong>{" "}
          este registro é criado diretamente com origem{" "}
          <strong className="font-medium text-[var(--text-1)]">
            Presencial
          </strong>{" "}
          e status{" "}
          <strong className="font-medium text-[var(--text-1)]">
            Recebido fisicamente
          </strong>
          . Dados do doador são opcionais caso a entrega tenha sido anônima no
          local.
        </p>
      </div>

      {formError && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-[var(--r-ctrl)] border border-[var(--err-bd)] bg-[var(--err-bg)] p-4 text-sm font-medium text-[var(--err-tx)]"
        >
          <IconAlertCircle size={16} className="mt-0.5" />
          <span>{formError}</span>
        </div>
      )}

      <fieldset className="space-y-4">
        <legend className="text-base font-medium text-[var(--text-1)]">
          1. Identificação do doador (opcional)
        </legend>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label
              htmlFor="presencial-doadorNome"
              className="block text-sm font-medium text-[var(--text-1)]"
            >
              Nome do doador
            </label>
            <input
              id="presencial-doadorNome"
              name="doadorNome"
              type="text"
              maxLength={120}
              value={form.doadorNome}
              onChange={(e) => updateField("doadorNome", e.target.value)}
              aria-invalid={Boolean(fieldErrors.doadorNome?.[0])}
              aria-describedby={
                fieldErrors.doadorNome?.[0]
                  ? "presencial-doadorNome-error"
                  : undefined
              }
              placeholder="Opcional (deixe vazio se entrega anônima)"
              className={
                fieldErrors.doadorNome ? ERROR_INPUT_CLASS : INPUT_CLASS
              }
            />
            {fieldErrors.doadorNome?.[0] && (
              <p
                id="presencial-doadorNome-error"
                className="mt-1 text-xs text-[var(--err-tx)]"
              >
                {fieldErrors.doadorNome[0]}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="presencial-doadorTelefone"
              className="block text-sm font-medium text-[var(--text-1)]"
            >
              Telefone / WhatsApp
            </label>
            <input
              id="presencial-doadorTelefone"
              name="doadorTelefone"
              type="tel"
              maxLength={30}
              value={form.doadorTelefone}
              onChange={(e) => updateField("doadorTelefone", e.target.value)}
              aria-invalid={Boolean(fieldErrors.doadorTelefone?.[0])}
              aria-describedby={
                fieldErrors.doadorTelefone?.[0]
                  ? "presencial-doadorTelefone-error"
                  : undefined
              }
              placeholder="Opcional · Ex.: (11) 98765-4321"
              className={
                fieldErrors.doadorTelefone ? ERROR_INPUT_CLASS : INPUT_CLASS
              }
            />
            {fieldErrors.doadorTelefone?.[0] && (
              <p
                id="presencial-doadorTelefone-error"
                className="mt-1 text-xs text-[var(--err-tx)]"
              >
                {fieldErrors.doadorTelefone[0]}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="presencial-doadorEmail"
              className="block text-sm font-medium text-[var(--text-1)]"
            >
              E-mail
            </label>
            <input
              id="presencial-doadorEmail"
              name="doadorEmail"
              type="email"
              maxLength={160}
              value={form.doadorEmail}
              onChange={(e) => updateField("doadorEmail", e.target.value)}
              aria-invalid={Boolean(fieldErrors.doadorEmail?.[0])}
              aria-describedby={
                fieldErrors.doadorEmail?.[0]
                  ? "presencial-doadorEmail-error"
                  : undefined
              }
              placeholder="Opcional · Ex.: pessoa@exemplo.org"
              className={
                fieldErrors.doadorEmail ? ERROR_INPUT_CLASS : INPUT_CLASS
              }
            />
            {fieldErrors.doadorEmail?.[0] && (
              <p
                id="presencial-doadorEmail-error"
                className="mt-1 text-xs text-[var(--err-tx)]"
              >
                {fieldErrors.doadorEmail[0]}
              </p>
            )}
          </div>

          <div className="sm:col-span-2">
            <label
              htmlFor="presencial-doadorBairro"
              className="block text-sm font-medium text-[var(--text-1)]"
            >
              Bairro ou região
            </label>
            <input
              id="presencial-doadorBairro"
              name="doadorBairro"
              type="text"
              maxLength={120}
              value={form.doadorBairro}
              onChange={(e) => updateField("doadorBairro", e.target.value)}
              aria-invalid={Boolean(fieldErrors.doadorBairro?.[0])}
              aria-describedby={
                fieldErrors.doadorBairro?.[0]
                  ? "presencial-doadorBairro-error"
                  : undefined
              }
              placeholder="Opcional"
              className={
                fieldErrors.doadorBairro ? ERROR_INPUT_CLASS : INPUT_CLASS
              }
            />
            {fieldErrors.doadorBairro?.[0] && (
              <p
                id="presencial-doadorBairro-error"
                className="mt-1 text-xs text-[var(--err-tx)]"
              >
                {fieldErrors.doadorBairro[0]}
              </p>
            )}
          </div>
        </div>
      </fieldset>

      <div className="border-t border-[var(--hairline)] pt-6">
        <fieldset className="space-y-4">
          <legend className="text-base font-medium text-[var(--text-1)]">
            2. Dados do equipamento recebido
          </legend>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label
              htmlFor="presencial-categoria"
              className="block text-sm font-medium text-[var(--text-1)]"
            >
              Categoria <span className="text-[var(--err-tx)]">*</span>
            </label>
            <select
              id="presencial-categoria"
              name="categoria"
              required
              value={form.categoria}
              onChange={(e) => updateField("categoria", e.target.value)}
              aria-invalid={Boolean(fieldErrors.categoria?.[0])}
              aria-describedby={
                fieldErrors.categoria?.[0]
                  ? "presencial-categoria-error"
                  : undefined
              }
              className={fieldErrors.categoria ? ERROR_INPUT_CLASS : INPUT_CLASS}
            >
              <option value="">Selecione uma categoria</option>
              {EQUIPMENT_CATEGORIES.map((category) => (
                <option key={category} value={category}>
                  {EQUIPMENT_CATEGORY_LABELS[category]}
                </option>
              ))}
            </select>
            {fieldErrors.categoria?.[0] && (
              <p
                id="presencial-categoria-error"
                className="mt-1 text-xs text-[var(--err-tx)]"
              >
                {fieldErrors.categoria[0]}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="presencial-marca"
              className="block text-sm font-medium text-[var(--text-1)]"
            >
              Marca
            </label>
            <input
              id="presencial-marca"
              name="marca"
              type="text"
              maxLength={80}
              value={form.marca}
              onChange={(e) => updateField("marca", e.target.value)}
              aria-invalid={Boolean(fieldErrors.marca?.[0])}
              aria-describedby={
                fieldErrors.marca?.[0] ? "presencial-marca-error" : undefined
              }
              placeholder="Opcional"
              className={fieldErrors.marca ? ERROR_INPUT_CLASS : INPUT_CLASS}
            />
            {fieldErrors.marca?.[0] && (
              <p
                id="presencial-marca-error"
                className="mt-1 text-xs text-[var(--err-tx)]"
              >
                {fieldErrors.marca[0]}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="presencial-modelo"
              className="block text-sm font-medium text-[var(--text-1)]"
            >
              Modelo
            </label>
            <input
              id="presencial-modelo"
              name="modelo"
              type="text"
              maxLength={80}
              value={form.modelo}
              onChange={(e) => updateField("modelo", e.target.value)}
              aria-invalid={Boolean(fieldErrors.modelo?.[0])}
              aria-describedby={
                fieldErrors.modelo?.[0] ? "presencial-modelo-error" : undefined
              }
              placeholder="Opcional"
              className={fieldErrors.modelo ? ERROR_INPUT_CLASS : INPUT_CLASS}
            />
            {fieldErrors.modelo?.[0] && (
              <p
                id="presencial-modelo-error"
                className="mt-1 text-xs text-[var(--err-tx)]"
              >
                {fieldErrors.modelo[0]}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="presencial-condicao"
              className="block text-sm font-medium text-[var(--text-1)]"
            >
              Condição de funcionamento{" "}
              <span className="text-[var(--err-tx)]">*</span>
            </label>
            <select
              id="presencial-condicao"
              name="condicaoFuncionamento"
              required
              value={form.condicaoFuncionamento}
              onChange={(e) =>
                updateField("condicaoFuncionamento", e.target.value)
              }
              aria-invalid={Boolean(fieldErrors.condicaoFuncionamento?.[0])}
              aria-describedby={
                fieldErrors.condicaoFuncionamento?.[0]
                  ? "presencial-condicao-error"
                  : undefined
              }
              className={
                fieldErrors.condicaoFuncionamento
                  ? ERROR_INPUT_CLASS
                  : INPUT_CLASS
              }
            >
              <option value="">Selecione a condição</option>
              {WORKING_CONDITIONS.map((condition) => (
                <option key={condition} value={condition}>
                  {WORKING_CONDITION_LABELS[condition]}
                </option>
              ))}
            </select>
            {fieldErrors.condicaoFuncionamento?.[0] && (
              <p
                id="presencial-condicao-error"
                className="mt-1 text-xs text-[var(--err-tx)]"
              >
                {fieldErrors.condicaoFuncionamento[0]}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="presencial-conservacao"
              className="block text-sm font-medium text-[var(--text-1)]"
            >
              Estado de conservação{" "}
              <span className="text-[var(--err-tx)]">*</span>
            </label>
            <select
              id="presencial-conservacao"
              name="estadoConservacao"
              required
              value={form.estadoConservacao}
              onChange={(e) => updateField("estadoConservacao", e.target.value)}
              aria-invalid={Boolean(fieldErrors.estadoConservacao?.[0])}
              aria-describedby={
                fieldErrors.estadoConservacao?.[0]
                  ? "presencial-conservacao-error"
                  : undefined
              }
              className={
                fieldErrors.estadoConservacao ? ERROR_INPUT_CLASS : INPUT_CLASS
              }
            >
              <option value="">Selecione o estado físico</option>
              {CONSERVATION_STATES.map((state) => (
                <option key={state} value={state}>
                  {CONSERVATION_STATE_LABELS[state]}
                </option>
              ))}
            </select>
            {fieldErrors.estadoConservacao?.[0] && (
              <p
                id="presencial-conservacao-error"
                className="mt-1 text-xs text-[var(--err-tx)]"
              >
                {fieldErrors.estadoConservacao[0]}
              </p>
            )}
          </div>

          <div className="sm:col-span-2">
            <label
              htmlFor="presencial-descricao"
              className="block text-sm font-medium text-[var(--text-1)]"
            >
              Descrição breve <span className="text-[var(--err-tx)]">*</span>
            </label>
            <textarea
              id="presencial-descricao"
              name="descricao"
              rows={3}
              required
              maxLength={1000}
              value={form.descricao}
              onChange={(e) => updateField("descricao", e.target.value)}
              aria-invalid={Boolean(fieldErrors.descricao?.[0])}
              aria-describedby={
                fieldErrors.descricao?.[0]
                  ? "presencial-descricao-error"
                  : undefined
              }
              placeholder="Descreva o item entregue presencialmente e acessórios inclusos (mínimo 10 caracteres)"
              className={
                fieldErrors.descricao ? ERROR_TEXTAREA_CLASS : TEXTAREA_CLASS
              }
            />
            {fieldErrors.descricao?.[0] && (
              <p
                id="presencial-descricao-error"
                className="mt-1 text-xs text-[var(--err-tx)]"
              >
                {fieldErrors.descricao[0]}
              </p>
            )}
          </div>

          <div className="rounded-[var(--r-card)] border border-[var(--hairline)] bg-[var(--raised)] p-4">
            <label
              htmlFor="presencial-observacaoInterna"
              className="block text-sm font-medium text-[var(--text-1)]"
            >
              Observação interna{" "}
              <span className="text-xs font-normal text-[var(--text-3)]">
                (opcional)
              </span>
            </label>
            <textarea
              id="presencial-observacaoInterna"
              name="observacaoInterna"
              rows={2}
              maxLength={1000}
              value={form.observacaoInterna}
              onChange={(e) => updateField("observacaoInterna", e.target.value)}
              aria-invalid={Boolean(fieldErrors.observacaoInterna?.[0])}
              aria-describedby={
                fieldErrors.observacaoInterna?.[0]
                  ? "presencial-observacaoInterna-hint presencial-observacaoInterna-error"
                  : "presencial-observacaoInterna-hint"
              }
              placeholder="Anotação restrita à equipe"
              className={
                fieldErrors.observacaoInterna
                  ? ERROR_TEXTAREA_CLASS
                  : TEXTAREA_CLASS
              }
            />
            <p
              id="presencial-observacaoInterna-hint"
              className="mt-2 rounded-[var(--r-sm)] border border-[var(--st-wait-bd)] bg-[var(--st-wait-bg)] px-2.5 py-1.5 text-xs text-[var(--st-wait-tx)]"
            >
              Restrita ao painel administrativo — nunca exibida no protocolo
            </p>
            {fieldErrors.observacaoInterna?.[0] && (
              <p
                id="presencial-observacaoInterna-error"
                className="mt-1 text-xs text-[var(--err-tx)]"
              >
                {fieldErrors.observacaoInterna[0]}
              </p>
            )}
          </div>

          <div className="rounded-[var(--r-card)] border border-[var(--hairline)] bg-[var(--raised)] p-4">
            <label
              htmlFor="presencial-observacaoPublica"
              className="block text-sm font-medium text-[var(--text-1)]"
            >
              Observação pública inicial{" "}
              <span className="text-xs font-normal text-[var(--text-3)]">
                (opcional)
              </span>
            </label>
            <textarea
              id="presencial-observacaoPublica"
              name="observacaoPublica"
              rows={2}
              maxLength={500}
              value={form.observacaoPublica}
              onChange={(e) => updateField("observacaoPublica", e.target.value)}
              aria-invalid={Boolean(fieldErrors.observacaoPublica?.[0])}
              aria-describedby={
                fieldErrors.observacaoPublica?.[0]
                  ? "presencial-observacaoPublica-hint presencial-observacaoPublica-error"
                  : "presencial-observacaoPublica-hint"
              }
              placeholder="Ex.: Recebido na sede para triagem técnica"
              className={
                fieldErrors.observacaoPublica
                  ? ERROR_TEXTAREA_CLASS
                  : TEXTAREA_CLASS
              }
            />
            <p
              id="presencial-observacaoPublica-hint"
              className="mt-2 rounded-[var(--r-sm)] border border-[var(--st-dona-bd)] bg-[var(--st-dona-bg)] px-2.5 py-1.5 text-xs text-[var(--st-dona-tx)]"
            >
              Visível na consulta pública do protocolo (não inclua dados
              pessoais)
            </p>
            {fieldErrors.observacaoPublica?.[0] && (
              <p
                id="presencial-observacaoPublica-error"
                className="mt-1 text-xs text-[var(--err-tx)]"
              >
                {fieldErrors.observacaoPublica[0]}
              </p>
            )}
          </div>
        </div>
        </fieldset>
      </div>

      <div className="flex flex-col-reverse gap-3 border-t border-[var(--hairline)] pt-6 sm:flex-row sm:items-center sm:justify-between">
        <Link
          href="/admin"
          className="inline-flex h-10 items-center justify-center rounded-[var(--r-ctrl)] border border-[var(--hairline-strong)] bg-[var(--surface)] px-5 text-sm font-medium text-[var(--text-1)] transition-colors duration-[140ms] ease-[var(--ease)] hover:bg-[var(--raised)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2"
        >
          Cancelar
        </Link>
        <button
          type="submit"
          disabled={isSubmitting}
          className="inline-flex h-10 items-center justify-center rounded-[var(--r-ctrl)] bg-[var(--btn-primary-bg)] px-6 text-sm font-medium text-[var(--btn-primary-text)] transition-[background-color,transform] duration-[140ms] ease-[var(--ease)] hover:bg-[var(--btn-primary-hover)] active:scale-[0.98] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--surface)] disabled:cursor-not-allowed disabled:opacity-45 disabled:active:scale-100"
        >
          {isSubmitting
            ? "Registrando recebimento..."
            : "Registrar recebimento presencial"}
        </button>
      </div>
    </form>
  );
}
