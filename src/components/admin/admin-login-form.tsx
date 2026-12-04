"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { IconAlertCircle, IconLock } from "@/components/icons";

interface AdminLoginFormProps {
  partnerName: string;
}

const INPUT_CLASS =
  "mt-1 block h-10 w-full rounded-[var(--r-ctrl)] border border-[var(--hairline-strong)] bg-[var(--surface)] px-3 text-sm text-[var(--text-1)] placeholder:text-[var(--text-3)] transition-colors duration-[140ms] ease-[var(--ease)] focus:border-[var(--accent)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]/20";

export function AdminLoginForm({ partnerName }: AdminLoginFormProps) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSubmitting) {
      return;
    }

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !senha) {
      setErrorMessage("Informe seu e-mail e senha de operador.");
      return;
    }

    setErrorMessage(null);
    setIsSubmitting(true);

    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: {
          "content-type": "application/json",
        },
        cache: "no-store",
        body: JSON.stringify({
          email: trimmedEmail,
          senha,
        }),
      });

      const data = await response.json().catch(() => null);

      if (!response.ok) {
        setErrorMessage(
          data?.error?.message ??
            "Não foi possível autenticar. Verifique suas credenciais.",
        );
        setIsSubmitting(false);
        return;
      }

      router.push("/admin");
      router.refresh();
    } catch {
      setErrorMessage(
        "Erro de conexão ao realizar login. Verifique sua internet e tente novamente.",
      );
      setIsSubmitting(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      className="space-y-4 rounded-[var(--r-panel)] border border-[var(--hairline)] bg-[var(--surface)] p-6 shadow-[var(--shadow-sm)] sm:p-8"
    >
      {errorMessage && (
        <div
          id="login-error"
          role="alert"
          className="flex items-start gap-2.5 rounded-[var(--r-ctrl)] border border-[var(--err-bd)] bg-[var(--err-bg)] p-3 text-sm font-medium text-[var(--err-tx)]"
        >
          <IconAlertCircle size={16} className="mt-0.5" />
          <span>{errorMessage}</span>
        </div>
      )}

      <div>
        <label
          htmlFor="login-email"
          className="block text-sm font-medium text-[var(--text-1)]"
        >
          E-mail institucional
        </label>
        <input
          id="login-email"
          name="email"
          type="email"
          autoComplete="email"
          required
          aria-invalid={Boolean(errorMessage)}
          aria-describedby={errorMessage ? "login-error" : undefined}
          value={email}
          onChange={(e) => {
            setEmail(e.target.value);
            if (errorMessage) setErrorMessage(null);
          }}
          placeholder="operador@organizacao.org.br"
          className={INPUT_CLASS}
        />
      </div>

      <div>
        <label
          htmlFor="login-senha"
          className="block text-sm font-medium text-[var(--text-1)]"
        >
          Senha
        </label>
        <input
          id="login-senha"
          name="senha"
          type="password"
          autoComplete="current-password"
          required
          aria-invalid={Boolean(errorMessage)}
          aria-describedby={errorMessage ? "login-error" : undefined}
          value={senha}
          onChange={(e) => {
            setSenha(e.target.value);
            if (errorMessage) setErrorMessage(null);
          }}
          placeholder="Digite sua senha"
          className={INPUT_CLASS}
        />
      </div>

      <button
        type="submit"
        disabled={isSubmitting}
        className="inline-flex h-10 w-full items-center justify-center rounded-[var(--r-ctrl)] bg-[var(--btn-primary-bg)] px-4 text-sm font-medium text-[var(--btn-primary-text)] transition-[background-color,transform] duration-[140ms] ease-[var(--ease)] hover:bg-[var(--btn-primary-hover)] active:scale-[0.98] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--surface)] disabled:cursor-not-allowed disabled:opacity-45 disabled:active:scale-100"
      >
        {isSubmitting ? "Entrando..." : "Entrar no painel"}
      </button>

      <div className="flex items-start gap-2.5 rounded-[var(--r-ctrl)] border border-[var(--hairline)] bg-[var(--raised)] p-3 text-xs leading-4 text-[var(--text-2)]">
        <IconLock size={16} className="mt-0.5 text-[var(--text-3)]" />
        <p>
          Acesso restrito a operadores autorizados do{" "}
          <strong className="font-medium text-[var(--text-1)]">
            {partnerName}
          </strong>
          . Novas contas são provisionadas exclusivamente pela coordenação via
          linha de comando.
        </p>
      </div>
    </form>
  );
}
