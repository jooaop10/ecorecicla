import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AdminLoginForm } from "@/components/admin/admin-login-form";
import { getOptionalOperatorSession } from "@/infrastructure/auth/require-operator-session";
import { getPartnerConfig } from "@/infrastructure/config/partner";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Acesso Administrativo — EcoRecicla",
  description:
    "Área restrita para operadores da organização social parceira gerenciarem triagem, recebimento físico e destinação de equipamentos.",
};

export default async function AdminLoginPage() {
  const operator = await getOptionalOperatorSession();
  if (operator) {
    redirect("/admin");
  }

  const partner = getPartnerConfig();

  return (
    <div className="admin-surface min-h-[calc(100vh-140px)] bg-[var(--bg)] text-[var(--text-1)]">
      <div className="mx-auto max-w-[440px] px-4 py-12 sm:px-6 sm:py-16">
        <div className="mb-6">
          <p className="text-xs font-medium text-[var(--accent-ink)]">
            Área da organização parceira · {partner.partnerName}
          </p>
          <h1 className="mt-2 text-2xl font-medium tracking-[-0.02em] text-[var(--text-1)] sm:text-[28px] sm:leading-[1.15]">
            Entrar no painel
          </h1>
          <p className="mt-2 text-sm leading-5 text-[var(--text-2)]">
            Acesse com sua conta individual de operador para gerenciar intenções
            de doação, recebimentos físicos e destinações finais.
          </p>
        </div>

        <AdminLoginForm partnerName={partner.partnerName} />
      </div>
    </div>
  );
}
