import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getEquipmentAdminDetail } from "@/application/get-equipment-admin-detail";
import { AdminEquipmentDetail } from "@/components/admin/admin-equipment-detail";
import { AdminTopBar } from "@/components/admin/admin-top-bar";
import { NotFoundError } from "@/domain/errors";
import { getOptionalOperatorSession } from "@/infrastructure/auth/require-operator-session";
import { getPartnerConfig } from "@/infrastructure/config/partner";
import { getEquipmentRepository } from "@/infrastructure/db/equipment-repository";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Detalhes do Equipamento — Painel Administrativo — EcoRecicla",
};

interface AdminEquipmentDetailPageProps {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ returnTo?: string }>;
}

function resolveSafeAdminReturnPath(rawReturnTo?: string): string {
  if (!rawReturnTo) {
    return "/admin";
  }
  if (
    rawReturnTo === "/admin" ||
    rawReturnTo.startsWith("/admin?") ||
    rawReturnTo.startsWith("/admin#")
  ) {
    return rawReturnTo;
  }
  return "/admin";
}

export default async function AdminEquipmentDetailPage({
  params,
  searchParams,
}: AdminEquipmentDetailPageProps) {
  const operator = await getOptionalOperatorSession();
  if (!operator) {
    redirect("/admin/login");
  }

  const [{ id }, resolvedSearchParams] = await Promise.all([
    params,
    searchParams,
  ]);
  const backHref = resolveSafeAdminReturnPath(resolvedSearchParams.returnTo);
  const partner = getPartnerConfig();

  let equipment = null;
  try {
    equipment = await getEquipmentAdminDetail(id, {
      repo: getEquipmentRepository(),
    });
  } catch (error) {
    if (!(error instanceof NotFoundError)) {
      throw error;
    }
  }

  return (
    <div className="admin-surface min-h-[calc(100vh-140px)] bg-[var(--bg)] text-[var(--text-1)]">
      <AdminTopBar
        operator={operator}
        partnerName={partner.partnerName}
        activePath="detail"
      />
      <div className="mx-auto max-w-[1360px] px-4 py-8 sm:px-6 lg:px-8">
        {equipment ? (
          <AdminEquipmentDetail
            initialEquipment={equipment}
            backHref={backHref}
          />
        ) : (
          <section className="rounded-[var(--r-panel)] border border-[var(--hairline)] bg-[var(--surface)] p-8 text-center shadow-[var(--shadow-sm)]">
            <h1 className="text-xl font-medium text-[var(--text-1)]">
              Equipamento não encontrado
            </h1>
            <p className="mt-2 text-sm text-[var(--text-2)]">
              O registro solicitado não foi localizado ou o identificador é
              inválido.
            </p>
            <div className="mt-6">
              <Link
                href="/admin"
                className="inline-flex h-10 items-center justify-center rounded-[var(--r-ctrl)] bg-[var(--btn-primary-bg)] px-5 text-sm font-medium text-[var(--btn-primary-text)] transition-colors duration-[140ms] ease-[var(--ease)] hover:bg-[var(--btn-primary-hover)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2"
              >
                Voltar ao painel administrativo
              </Link>
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
