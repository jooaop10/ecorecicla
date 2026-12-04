import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AdminTopBar } from "@/components/admin/admin-top-bar";
import { PresencialEquipmentForm } from "@/components/admin/presencial-equipment-form";
import { getOptionalOperatorSession } from "@/infrastructure/auth/require-operator-session";
import { getPartnerConfig } from "@/infrastructure/config/partner";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Registrar Recebimento Presencial — Painel Administrativo — EcoRecicla",
};

export default async function AdminNewPresencialEquipmentPage() {
  const operator = await getOptionalOperatorSession();
  if (!operator) {
    redirect("/admin/login");
  }

  const partner = getPartnerConfig();

  return (
    <div className="admin-surface min-h-[calc(100vh-140px)] bg-[var(--bg)] text-[var(--text-1)]">
      <AdminTopBar
        operator={operator}
        partnerName={partner.partnerName}
        activePath="new"
      />
      <div className="mx-auto max-w-[1360px] px-4 py-8 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-3xl">
          <div className="mb-6">
            <p className="text-xs font-medium text-[var(--accent-ink)]">
              Entrada direta na organização · {partner.partnerName}
            </p>
            <h1 className="mt-2 text-2xl font-medium tracking-[-0.02em] text-[var(--text-1)] sm:text-[28px] sm:leading-[1.15]">
              Registrar recebimento presencial
            </h1>
            <p className="mt-2 text-sm leading-5 text-[var(--text-2)]">
              Cadastre equipamentos entregues diretamente sem solicitação prévia
              on-line. O item iniciará com posse física confirmada.
            </p>
          </div>

          <PresencialEquipmentForm />
        </div>
      </div>
    </div>
  );
}
