import Link from "next/link";
import type { PartnerOrganizationConfig } from "@/infrastructure/config/partner";

interface SiteFooterProps {
  partner: PartnerOrganizationConfig;
}

export function SiteFooter({ partner }: SiteFooterProps) {
  return (
    <footer className="border-t border-[var(--hairline)] bg-[var(--surface)]">
      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
        <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <p className="text-sm font-medium text-[var(--text-1)]">
              {partner.initiativeName} ({partner.extensionProgram})
            </p>
            <p className="mt-2 text-sm leading-relaxed text-[var(--text-2)]">
              Ferramenta aberta de extensão universitária sem vínculo
              proprietário, voltada ao reaproveitamento e descarte adequado de
              equipamentos eletrônicos (ODS 4, 12 e 17).
            </p>
          </div>

          <div>
            <p className="text-sm font-medium text-[var(--text-1)]">
              Parceria Operacional
            </p>
            <p className="mt-2 text-sm font-medium text-[var(--accent-ink)]">
              {partner.partnerName}
            </p>
            <p className="mt-1 text-sm leading-relaxed text-[var(--text-2)]">
              {partner.partnerDescription}
            </p>
            <p className="mt-2 text-xs text-[var(--text-3)]">
              Contato: {partner.partnerContact}
            </p>
          </div>

          <div>
            <p className="text-sm font-medium text-[var(--text-1)]">
              Acesso Rápido
            </p>
            <ul className="mt-2 space-y-2 text-sm text-[var(--text-2)]">
              <li>
                <Link
                  href="/"
                  className="rounded-[var(--r-sm)] transition-colors duration-[140ms] ease-[var(--ease)] hover:text-[var(--accent-ink)] hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--surface)]"
                >
                  Página inicial educativa
                </Link>
              </li>
              <li>
                <Link
                  href="/doar"
                  className="rounded-[var(--r-sm)] transition-colors duration-[140ms] ease-[var(--ease)] hover:text-[var(--accent-ink)] hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--surface)]"
                >
                  Cadastrar intenção de doação
                </Link>
              </li>
              <li>
                <Link
                  href="/consultar"
                  className="rounded-[var(--r-sm)] transition-colors duration-[140ms] ease-[var(--ease)] hover:text-[var(--accent-ink)] hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--surface)]"
                >
                  Consultar protocolo
                </Link>
              </li>
              <li>
                <Link
                  href="/admin"
                  className="rounded-[var(--r-sm)] transition-colors duration-[140ms] ease-[var(--ease)] hover:text-[var(--accent-ink)] hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--surface)]"
                >
                  Área da organização parceira
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-8 flex flex-col gap-2 border-t border-[var(--hairline)] pt-6 text-xs text-[var(--text-3)] sm:flex-row sm:items-center sm:justify-between">
          <p>
            EcoRecicla · Projeto de Extensão {partner.extensionProgram} · Código
            aberto (Licença MIT)
          </p>
          <p>
            Privacidade (LGPD): coleta mínima de dados, sem CPF ou endereço
            completo.
          </p>
        </div>
      </div>
    </footer>
  );
}
