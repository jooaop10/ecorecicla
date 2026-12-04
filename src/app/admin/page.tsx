import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { listEquipmentsAdmin } from "@/application/list-equipments-admin";
import { AdminDashboard } from "@/components/admin/admin-dashboard";
import { AdminTopBar } from "@/components/admin/admin-top-bar";
import { adminEquipmentListQuerySchema } from "@/domain/equipment-schemas";
import { getOptionalOperatorSession } from "@/infrastructure/auth/require-operator-session";
import { getPartnerConfig } from "@/infrastructure/config/partner";
import { getEquipmentRepository } from "@/infrastructure/db/equipment-repository";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Painel Administrativo — EcoRecicla",
  description:
    "Gestão de triagem, recebimento físico e encaminhamento de equipamentos eletrônicos.",
};

interface AdminPageProps {
  searchParams: Promise<{
    page?: string;
    pageSize?: string;
    status?: string;
    categoria?: string;
    q?: string;
  }>;
}

export default async function AdminPage({ searchParams }: AdminPageProps) {
  const operator = await getOptionalOperatorSession();
  if (!operator) {
    redirect("/admin/login");
  }

  const params = await searchParams;
  const parsedFilters = adminEquipmentListQuerySchema.safeParse({
    page: params.page,
    pageSize: params.pageSize,
    status: params.status,
    categoria: params.categoria,
    q: params.q,
  });

  const safeFilters = parsedFilters.success ? parsedFilters.data : {};
  const initialData = await listEquipmentsAdmin(safeFilters, {
    repo: getEquipmentRepository(),
  });

  const partner = getPartnerConfig();

  return (
    <div className="admin-surface min-h-[calc(100vh-140px)] bg-[var(--bg)] text-[var(--text-1)]">
      <AdminTopBar
        operator={operator}
        partnerName={partner.partnerName}
        activePath="dashboard"
      />
      <div className="mx-auto max-w-[1360px] px-4 py-8 sm:px-6 lg:px-8">
        <AdminDashboard
          initialData={initialData}
          initialFilters={{
            status: parsedFilters.success ? (parsedFilters.data.status ?? "") : "",
            categoria: parsedFilters.success
              ? (parsedFilters.data.categoria ?? "")
              : "",
            q: parsedFilters.success ? (parsedFilters.data.q ?? "") : "",
          }}
        />
      </div>
    </div>
  );
}
