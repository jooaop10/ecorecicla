import type { Metadata } from "next";
import { DonationForm } from "@/components/donation-form";
import { getPartnerConfig } from "@/infrastructure/config/partner";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Cadastrar Equipamento — EcoRecicla",
  description:
    "Cadastre uma intenção de doação de equipamento eletrônico sem precisar criar conta.",
};

export default function DoarPage() {
  const partner = getPartnerConfig();

  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6 sm:py-12">
      <div className="mb-8">
        <p className="text-xs font-medium text-[#1b5e3f]">
          {partner.extensionProgram} · Parceria {partner.partnerName}
        </p>
        <h1 className="mt-1.5 font-serif text-3xl font-medium tracking-tight text-stone-900">
          Cadastrar Equipamento para Doação
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-stone-600">
          Preencha os dados abaixo para registrar sua intenção de doação. Ao
          finalizar, você receberá um código de protocolo para acompanhar o
          andamento.
        </p>
      </div>

      <DonationForm
        partnerName={partner.partnerName}
        partnerContact={partner.partnerContact}
      />
    </div>
  );
}
