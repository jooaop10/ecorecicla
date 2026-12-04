import Link from "next/link";
import { IconBrandMark } from "@/components/icons";

const NAV_LINKS = [
  { href: "/", label: "Início" },
  { href: "/doar", label: "Cadastrar Equipamento" },
  { href: "/consultar", label: "Consultar Protocolo" },
] as const;

export function SiteHeader() {
  return (
    <header className="border-b border-[var(--hairline)] bg-[var(--surface)]">
      <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <div className="flex items-center justify-between gap-4">
          <Link
            href="/"
            className="group inline-flex items-center gap-2.5 rounded-[var(--r-ctrl)] px-1 py-0.5 text-[var(--text-1)] transition-colors duration-[140ms] ease-[var(--ease)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--surface)]"
          >
            <span
              aria-hidden="true"
              className="flex h-8 w-8 items-center justify-center rounded-[var(--r-ctrl)] border border-[var(--accent-border)] bg-[var(--accent-soft)] text-[var(--accent-ink)] transition-colors duration-[140ms] ease-[var(--ease)] group-hover:bg-[var(--accent)] group-hover:text-[var(--btn-primary-text)]"
            >
              <IconBrandMark size={18} />
            </span>
            <span className="flex flex-col">
              <span className="text-[17px] font-semibold leading-none tracking-[-0.015em] text-[var(--text-1)]">
                EcoRecicla
              </span>
              <span className="mt-1 text-xs font-normal leading-none text-[var(--text-3)]">
                ECOENG · Extensão Universitária Aberta
              </span>
            </span>
          </Link>
        </div>

        <nav aria-label="Navegação principal" className="flex flex-wrap gap-1.5">
          {NAV_LINKS.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="inline-flex min-h-[36px] items-center rounded-[var(--r-ctrl)] px-3 py-1.5 text-sm font-medium text-[var(--text-2)] transition-colors duration-[140ms] ease-[var(--ease)] hover:bg-[var(--raised)] hover:text-[var(--text-1)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--surface)]"
            >
              {item.label}
            </Link>
          ))}
        </nav>
      </div>
    </header>
  );
}
