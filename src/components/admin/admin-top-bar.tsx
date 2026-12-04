"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { AuthenticatedOperator } from "@/application/auth-service";
import { IconLogOut, IconPlus } from "@/components/icons";

interface AdminTopBarProps {
  operator: AuthenticatedOperator;
  partnerName: string;
  activePath?: "dashboard" | "new" | "detail";
}

export function AdminTopBar({
  operator,
  partnerName,
  activePath = "dashboard",
}: AdminTopBarProps) {
  const router = useRouter();
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [logoutError, setLogoutError] = useState<string | null>(null);

  async function handleLogout() {
    if (isLoggingOut) {
      return;
    }

    setLogoutError(null);
    setIsLoggingOut(true);
    try {
      const response = await fetch("/api/auth/logout", {
        method: "POST",
        cache: "no-store",
      });

      if (!response.ok) {
        setLogoutError("Não foi possível encerrar a sessão. Tente novamente.");
        setIsLoggingOut(false);
        return;
      }

      router.push("/admin/login");
      router.refresh();
    } catch {
      setLogoutError("Erro de conexão ao encerrar a sessão. Tente novamente.");
      setIsLoggingOut(false);
    }
  }

  return (
    <div className="admin-surface border-b border-[var(--hairline)] bg-[var(--surface)] text-[var(--text-1)]">
      <div className="mx-auto flex max-w-[1360px] flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
        <div>
          <p className="text-xs font-medium text-[var(--text-3)]">
            Área administrativa · {partnerName}
          </p>
          <p className="mt-0.5 text-sm text-[var(--text-2)]">
            Operador(a):{" "}
            <strong className="font-medium text-[var(--text-1)]">
              {operator.nome}
            </strong>{" "}
            <span className="text-[var(--text-3)]">({operator.email})</span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {activePath !== "dashboard" && (
            <Link
              href="/admin"
              className="inline-flex min-h-[36px] items-center justify-center rounded-[var(--r-ctrl)] border border-[var(--hairline-strong)] bg-[var(--surface)] px-3.5 py-1.5 text-xs font-medium text-[var(--text-1)] transition-colors duration-[140ms] ease-[var(--ease)] hover:bg-[var(--raised)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--surface)]"
            >
              Painel de equipamentos
            </Link>
          )}
          {activePath !== "new" && (
            <Link
              href="/admin/equipamentos/novo"
              className="inline-flex min-h-[36px] items-center justify-center gap-1.5 rounded-[var(--r-ctrl)] bg-[var(--btn-primary-bg)] px-3.5 py-1.5 text-xs font-medium text-[var(--btn-primary-text)] transition-colors duration-[140ms] ease-[var(--ease)] hover:bg-[var(--btn-primary-hover)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--surface)]"
            >
              <IconPlus size={16} />
              Registrar recebimento presencial
            </Link>
          )}
          <button
            type="button"
            onClick={handleLogout}
            disabled={isLoggingOut}
            className="inline-flex min-h-[36px] items-center justify-center gap-1.5 rounded-[var(--r-ctrl)] border border-[var(--hairline-strong)] bg-[var(--surface)] px-3.5 py-1.5 text-xs font-medium text-[var(--text-2)] transition-colors duration-[140ms] ease-[var(--ease)] hover:bg-[var(--raised)] hover:text-[var(--text-1)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--surface)] disabled:cursor-not-allowed disabled:opacity-60"
          >
            <IconLogOut size={16} />
            {isLoggingOut ? "Saindo..." : "Sair"}
          </button>
        </div>
      </div>
      {logoutError && (
        <div
          role="alert"
          className="mx-auto max-w-[1360px] px-4 pb-3 text-xs font-medium text-[var(--err-tx)] sm:px-6 lg:px-8"
        >
          {logoutError}
        </div>
      )}
    </div>
  );
}
