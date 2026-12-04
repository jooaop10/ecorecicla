"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import {
  CONSERVATION_STATES,
  CONSERVATION_STATE_LABELS,
  EQUIPMENT_CATEGORIES,
  EQUIPMENT_CATEGORY_LABELS,
  publicDonationSchema,
  WORKING_CONDITIONS,
  WORKING_CONDITION_LABELS,
  zodErrorToFieldErrors,
} from "@/domain/equipment-schemas";
import type { FieldErrors } from "@/domain/errors";

interface DonationConfirmation {
  protocolo: string;
  status: string;
  statusLabel: string;
  criadoEm: string;
  mensagem: string;
}

interface DonationFormProps {
  partnerName: string;
  partnerContact: string;
}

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
  consentimentoPrivacidade: boolean;
}

const INITIAL_FORM_STATE: FormState = {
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
  consentimentoPrivacidade: false,
};

function getFieldError(fieldErrors: FieldErrors, name: string): string | null {
  return fieldErrors[name]?.[0] ?? null;
}

const INPUT_CLASS =
  "mt-1.5 block w-full rounded-[10px] border border-stone-900/15 bg-white px-3.5 py-2.5 text-sm text-stone-900 placeholder:text-stone-400 focus:border-[#1b5e3f] focus:outline-none focus:ring-2 focus:ring-[#1b5e3f]/20";

const ERROR_INPUT_CLASS =
  "mt-1.5 block w-full rounded-[10px] border border-red-400 bg-white px-3.5 py-2.5 text-sm text-stone-900 placeholder:text-stone-400 focus:border-red-600 focus:outline-none focus:ring-2 focus:ring-red-600/20";

export function DonationForm({
  partnerName,
  partnerContact,
}: DonationFormProps) {
  const [form, setForm] = useState<FormState>(INITIAL_FORM_STATE);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [confirmation, setConfirmation] = useState<DonationConfirmation | null>(
    null,
  );
  const [copied, setCopied] = useState(false);

  function updateField<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((prev) => ({ ...prev, [key]: value }));
    setFieldErrors((prev) => {
      const next = { ...prev };
      let changed = false;

      if (next[key]) {
        delete next[key];
        changed = true;
      }

      if (
        (key === "doadorTelefone" || key === "doadorEmail") &&
        typeof value === "string" &&
        value.trim().length > 0
      ) {
        const sibling =
          key === "doadorTelefone" ? "doadorEmail" : "doadorTelefone";
        if (next[sibling]?.some((msg) => msg.includes("pelo menos um meio"))) {
          delete next[sibling];
          changed = true;
        }
      }

      return changed ? next : prev;
    });
    if (formError) {
      setFormError(null);
    }
  }

  async function handleCopyProtocol(protocolo: string) {
    try {
      await navigator.clipboard.writeText(protocolo);
      setCopied(true);
      setTimeout(() => setCopied(false), 3000);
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
      doadorNome: form.doadorNome,
      doadorTelefone: form.doadorTelefone || null,
      doadorEmail: form.doadorEmail || null,
      doadorBairro: form.doadorBairro,
      categoria: form.categoria,
      marca: form.marca || null,
      modelo: form.modelo || null,
      condicaoFuncionamento: form.condicaoFuncionamento,
      estadoConservacao: form.estadoConservacao,
      descricao: form.descricao,
      consentimentoPrivacidade: form.consentimentoPrivacidade,
    };

    const parsed = publicDonationSchema.safeParse(payload);
    if (!parsed.success) {
      setFieldErrors(zodErrorToFieldErrors(parsed.error));
      setFormError(
        "Revise os campos destacados abaixo antes de enviar sua intenção de doação.",
      );
      return;
    }

    setFieldErrors({});
    setIsSubmitting(true);

    try {
      const response = await fetch("/api/doacoes", {
        method: "POST",
        headers: {
          "content-type": "application/json",
        },
        body: JSON.stringify(payload),
      });

      const data = await response.json().catch(() => null);

      if (!response.ok) {
        if (data?.error?.fieldErrors) {
          setFieldErrors(data.error.fieldErrors);
        }
        setFormError(
          data?.error?.message ??
            "Não foi possível registrar a doação agora. Tente novamente em instantes.",
        );
        return;
      }

      if (data?.donation) {
        setConfirmation(data.donation as DonationConfirmation);
        setCopied(false);
      }
    } catch {
      setFormError(
        "Erro de conexão ao enviar sua solicitação. Verifique sua internet e tente novamente.",
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  if (confirmation) {
    return (
      <section
        role="status"
        aria-live="polite"
        className="rounded-2xl border border-stone-900/10 bg-white p-6 sm:p-8"
      >
        <div className="inline-flex items-center rounded-full bg-[#1b5e3f]/10 px-3 py-1 text-xs font-semibold text-[#1b5e3f]">
          Solicitação registrada · {confirmation.statusLabel}
        </div>

        <h2 className="mt-4 text-2xl font-bold text-stone-900">
          Intenção de doação enviada com sucesso!
        </h2>

        <p className="mt-2 text-sm leading-relaxed text-stone-600">
          {confirmation.mensagem}
        </p>

        <div className="mt-6 rounded-xl border border-stone-900/10 bg-[#f7f6f2] p-5">
          <p className="text-xs font-semibold text-[#1b5e3f]">
            Seu código de protocolo
          </p>
          <div className="mt-2 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="font-mono text-2xl font-bold tracking-wider text-stone-900">
              {confirmation.protocolo}
            </p>
            <button
              type="button"
              onClick={() => handleCopyProtocol(confirmation.protocolo)}
              className="inline-flex items-center justify-center rounded-[10px] border border-[#1b5e3f]/30 bg-white px-4 py-2 text-sm font-semibold text-[#1b5e3f] transition hover:bg-[#1b5e3f]/5 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1b5e3f] focus-visible:ring-offset-2"
            >
              {copied ? "Protocolo copiado!" : "Copiar protocolo"}
            </button>
          </div>
          <p className="mt-3 text-xs text-stone-600">
            Guarde este código para consultar o andamento a qualquer momento. A
            equipe do <strong>{partnerName}</strong> combinará a entrega ou
            retirada caso a caso pelo contato informado.
          </p>
        </div>

        <div className="mt-4 rounded-[10px] border border-stone-900/10 bg-[#f7f6f2] p-4 text-xs text-stone-600">
          <strong>Importante:</strong> Este protocolo confirma apenas o
          registro da sua intenção de doação. O contato da organização parceira
          é <span>{partnerContact}</span>.
        </div>

        <div className="mt-6 flex flex-col gap-3 sm:flex-row">
          <Link
            href={`/consultar?codigo=${encodeURIComponent(confirmation.protocolo)}`}
            className="inline-flex items-center justify-center rounded-[10px] bg-[#1b5e3f] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#164b32] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1b5e3f] focus-visible:ring-offset-2"
          >
            Acompanhar este protocolo
          </Link>
          <button
            type="button"
            onClick={() => {
              setConfirmation(null);
              setForm(INITIAL_FORM_STATE);
              setFieldErrors({});
              setFormError(null);
            }}
            className="inline-flex items-center justify-center rounded-[10px] border border-stone-900/15 bg-white px-5 py-2.5 text-sm font-semibold text-stone-700 transition hover:bg-[#f7f6f2] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1b5e3f] focus-visible:ring-offset-2"
          >
            Cadastrar outro equipamento
          </button>
        </div>
      </section>
    );
  }

  const nomeError = getFieldError(fieldErrors, "doadorNome");
  const telefoneError = getFieldError(fieldErrors, "doadorTelefone");
  const emailError = getFieldError(fieldErrors, "doadorEmail");
  const bairroError = getFieldError(fieldErrors, "doadorBairro");
  const categoriaError = getFieldError(fieldErrors, "categoria");
  const marcaError = getFieldError(fieldErrors, "marca");
  const modeloError = getFieldError(fieldErrors, "modelo");
  const condicaoError = getFieldError(fieldErrors, "condicaoFuncionamento");
  const conservacaoError = getFieldError(fieldErrors, "estadoConservacao");
  const descricaoError = getFieldError(fieldErrors, "descricao");
  const consentimentoError = getFieldError(
    fieldErrors,
    "consentimentoPrivacidade",
  );

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      className="space-y-8 rounded-2xl border border-stone-900/10 bg-white p-6 sm:p-8"
    >
      <div className="rounded-xl border border-stone-900/10 bg-[#f7f6f2] p-4 text-sm text-stone-800">
        <strong>Privacidade (LGPD):</strong> Coletamos apenas o mínimo
        necessário para combinar a entrega com o <strong>{partnerName}</strong>.
        Não solicitamos CPF, RG nem endereço residencial completo.
      </div>

      {formError && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm font-medium text-red-900"
        >
          {formError}
        </div>
      )}

      <fieldset className="space-y-4">
        <legend className="text-lg font-semibold text-stone-900">
          1. Seus dados para contato
        </legend>
        <p className="text-xs text-stone-500">
          Informe nome, bairro/região e pelo menos um meio de contato (telefone
          ou e-mail).
        </p>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label
              htmlFor="doadorNome"
              className="block text-sm font-medium text-stone-800"
            >
              Nome do responsável <span className="text-red-600">*</span>
            </label>
            <input
              id="doadorNome"
              name="doadorNome"
              type="text"
              autoComplete="name"
              required
              maxLength={120}
              value={form.doadorNome}
              onChange={(e) => updateField("doadorNome", e.target.value)}
              aria-invalid={Boolean(nomeError)}
              aria-describedby={nomeError ? "doadorNome-error" : undefined}
              placeholder="Ex.: Maria Silva"
              className={nomeError ? ERROR_INPUT_CLASS : INPUT_CLASS}
            />
            {nomeError && (
              <p id="doadorNome-error" className="mt-1 text-xs text-red-700">
                {nomeError}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="doadorTelefone"
              className="block text-sm font-medium text-stone-800"
            >
              Telefone / WhatsApp
            </label>
            <input
              id="doadorTelefone"
              name="doadorTelefone"
              type="tel"
              autoComplete="tel"
              maxLength={30}
              value={form.doadorTelefone}
              onChange={(e) => updateField("doadorTelefone", e.target.value)}
              aria-invalid={Boolean(telefoneError)}
              aria-describedby={
                telefoneError ? "doadorTelefone-error" : undefined
              }
              placeholder="Ex.: (11) 98765-4321"
              className={telefoneError ? ERROR_INPUT_CLASS : INPUT_CLASS}
            />
            {telefoneError && (
              <p
                id="doadorTelefone-error"
                className="mt-1 text-xs text-red-700"
              >
                {telefoneError}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="doadorEmail"
              className="block text-sm font-medium text-stone-800"
            >
              E-mail
            </label>
            <input
              id="doadorEmail"
              name="doadorEmail"
              type="email"
              autoComplete="email"
              maxLength={160}
              value={form.doadorEmail}
              onChange={(e) => updateField("doadorEmail", e.target.value)}
              aria-invalid={Boolean(emailError)}
              aria-describedby={emailError ? "doadorEmail-error" : undefined}
              placeholder="Ex.: maria@exemplo.org"
              className={emailError ? ERROR_INPUT_CLASS : INPUT_CLASS}
            />
            {emailError && (
              <p id="doadorEmail-error" className="mt-1 text-xs text-red-700">
                {emailError}
              </p>
            )}
          </div>

          <div className="sm:col-span-2">
            <label
              htmlFor="doadorBairro"
              className="block text-sm font-medium text-stone-800"
            >
              Bairro ou região <span className="text-red-600">*</span>
            </label>
            <input
              id="doadorBairro"
              name="doadorBairro"
              type="text"
              required
              maxLength={120}
              value={form.doadorBairro}
              onChange={(e) => updateField("doadorBairro", e.target.value)}
              aria-invalid={Boolean(bairroError)}
              aria-describedby={bairroError ? "doadorBairro-error" : undefined}
              placeholder="Ex.: Centro"
              className={bairroError ? ERROR_INPUT_CLASS : INPUT_CLASS}
            />
            {bairroError && (
              <p id="doadorBairro-error" className="mt-1 text-xs text-red-700">
                {bairroError}
              </p>
            )}
          </div>
        </div>
      </fieldset>

      <fieldset className="space-y-4 border-t border-stone-900/10 pt-6">
        <legend className="text-lg font-semibold text-stone-900">
          2. Informações do equipamento
        </legend>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label
              htmlFor="categoria"
              className="block text-sm font-medium text-stone-800"
            >
              Tipo / categoria <span className="text-red-600">*</span>
            </label>
            <select
              id="categoria"
              name="categoria"
              required
              value={form.categoria}
              onChange={(e) => updateField("categoria", e.target.value)}
              aria-invalid={Boolean(categoriaError)}
              aria-describedby={categoriaError ? "categoria-error" : undefined}
              className={categoriaError ? ERROR_INPUT_CLASS : INPUT_CLASS}
            >
              <option value="">Selecione uma categoria</option>
              {EQUIPMENT_CATEGORIES.map((category) => (
                <option key={category} value={category}>
                  {EQUIPMENT_CATEGORY_LABELS[category]}
                </option>
              ))}
            </select>
            {categoriaError && (
              <p id="categoria-error" className="mt-1 text-xs text-red-700">
                {categoriaError}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="marca"
              className="block text-sm font-medium text-stone-800"
            >
              Marca <span className="text-xs text-stone-600">(opcional)</span>
            </label>
            <input
              id="marca"
              name="marca"
              type="text"
              maxLength={80}
              value={form.marca}
              onChange={(e) => updateField("marca", e.target.value)}
              aria-invalid={Boolean(marcaError)}
              aria-describedby={marcaError ? "marca-error" : undefined}
              placeholder="Ex.: Dell, Samsung, LG"
              className={marcaError ? ERROR_INPUT_CLASS : INPUT_CLASS}
            />
            {marcaError && (
              <p id="marca-error" className="mt-1 text-xs text-red-700">
                {marcaError}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="modelo"
              className="block text-sm font-medium text-stone-800"
            >
              Modelo <span className="text-xs text-stone-600">(opcional)</span>
            </label>
            <input
              id="modelo"
              name="modelo"
              type="text"
              maxLength={80}
              value={form.modelo}
              onChange={(e) => updateField("modelo", e.target.value)}
              aria-invalid={Boolean(modeloError)}
              aria-describedby={modeloError ? "modelo-error" : undefined}
              placeholder="Ex.: Inspiron 15, Galaxy A32"
              className={modeloError ? ERROR_INPUT_CLASS : INPUT_CLASS}
            />
            {modeloError && (
              <p id="modelo-error" className="mt-1 text-xs text-red-700">
                {modeloError}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="condicaoFuncionamento"
              className="block text-sm font-medium text-stone-800"
            >
              Condição de funcionamento <span className="text-red-600">*</span>
            </label>
            <select
              id="condicaoFuncionamento"
              name="condicaoFuncionamento"
              required
              value={form.condicaoFuncionamento}
              onChange={(e) =>
                updateField("condicaoFuncionamento", e.target.value)
              }
              aria-invalid={Boolean(condicaoError)}
              aria-describedby={
                condicaoError ? "condicaoFuncionamento-error" : undefined
              }
              className={condicaoError ? ERROR_INPUT_CLASS : INPUT_CLASS}
            >
              <option value="">Selecione a condição</option>
              {WORKING_CONDITIONS.map((condition) => (
                <option key={condition} value={condition}>
                  {WORKING_CONDITION_LABELS[condition]}
                </option>
              ))}
            </select>
            {condicaoError && (
              <p
                id="condicaoFuncionamento-error"
                className="mt-1 text-xs text-red-700"
              >
                {condicaoError}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="estadoConservacao"
              className="block text-sm font-medium text-stone-800"
            >
              Estado de conservação <span className="text-red-600">*</span>
            </label>
            <select
              id="estadoConservacao"
              name="estadoConservacao"
              required
              value={form.estadoConservacao}
              onChange={(e) => updateField("estadoConservacao", e.target.value)}
              aria-invalid={Boolean(conservacaoError)}
              aria-describedby={
                conservacaoError ? "estadoConservacao-error" : undefined
              }
              className={conservacaoError ? ERROR_INPUT_CLASS : INPUT_CLASS}
            >
              <option value="">Selecione o estado físico</option>
              {CONSERVATION_STATES.map((state) => (
                <option key={state} value={state}>
                  {CONSERVATION_STATE_LABELS[state]}
                </option>
              ))}
            </select>
            {conservacaoError && (
              <p
                id="estadoConservacao-error"
                className="mt-1 text-xs text-red-700"
              >
                {conservacaoError}
              </p>
            )}
          </div>

          <div className="sm:col-span-2">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="descricao"
                className="block text-sm font-medium text-stone-800"
              >
                Descrição breve <span className="text-red-600">*</span>
              </label>
              <span className="text-xs text-stone-600">
                {form.descricao.trim().length}/1000
              </span>
            </div>
            <textarea
              id="descricao"
              name="descricao"
              rows={4}
              required
              maxLength={1000}
              value={form.descricao}
              onChange={(e) => updateField("descricao", e.target.value)}
              aria-invalid={Boolean(descricaoError)}
              aria-describedby={
                descricaoError ? "descricao-error" : "descricao-hint"
              }
              placeholder="Descreva o equipamento, defeitos observados e se acompanha fonte/cabos (mínimo 10 caracteres)."
              className={descricaoError ? ERROR_INPUT_CLASS : INPUT_CLASS}
            />
            <p id="descricao-hint" className="mt-1 text-xs text-stone-500">
              Não inclua CPF, RG ou endereço completo neste campo.
            </p>
            {descricaoError && (
              <p id="descricao-error" className="mt-1 text-xs text-red-700">
                {descricaoError}
              </p>
            )}
          </div>
        </div>
      </fieldset>

      <div className="border-t border-stone-900/10 pt-6">
        <label className="flex items-start gap-3">
          <input
            id="consentimentoPrivacidade"
            name="consentimentoPrivacidade"
            type="checkbox"
            checked={form.consentimentoPrivacidade}
            onChange={(e) =>
              updateField("consentimentoPrivacidade", e.target.checked)
            }
            aria-invalid={Boolean(consentimentoError)}
            aria-describedby={
              consentimentoError ? "consentimentoPrivacidade-error" : undefined
            }
            className="mt-1 h-4 w-4 rounded border-stone-900/15 text-emerald-700 focus:ring-[#1b5e3f]"
          />
          <span className="text-sm leading-relaxed text-stone-700">
            Concordo com o uso dos meus dados de contato exclusivamente pela
            equipe do <strong>{partnerName}</strong> para avaliar esta intenção
            de doação e combinar a entrega ou retirada caso a caso.{" "}
            <span className="text-red-600">*</span>
          </span>
        </label>
        {consentimentoError && (
          <p
            id="consentimentoPrivacidade-error"
            className="mt-1.5 text-xs text-red-700"
          >
            {consentimentoError}
          </p>
        )}
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-xs text-stone-500">
          Campos marcados com <span className="text-red-600">*</span> são
          obrigatórios.
        </p>
        <button
          type="submit"
          disabled={isSubmitting}
          className="inline-flex items-center justify-center rounded-[10px] bg-[#1b5e3f] px-6 py-3 text-sm font-semibold text-white transition hover:bg-[#164b32] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1b5e3f] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isSubmitting
            ? "Registrando intenção..."
            : "Enviar Intenção de Doação"}
        </button>
      </div>
    </form>
  );
}
