import type { Metadata } from "next";
import { IBM_Plex_Mono, Instrument_Sans, Newsreader } from "next/font/google";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { getPartnerConfig } from "@/infrastructure/config/partner";
import "./globals.css";

const instrumentSans = Instrument_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-ui",
  display: "swap",
});

const newsreader = Newsreader({
  subsets: ["latin"],
  weight: ["400", "500"],
  variable: "--font-display",
  display: "swap",
});

const ibmPlexMono = IBM_Plex_Mono({
  subsets: ["latin"],
  weight: ["400", "500"],
  variable: "--font-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "EcoRecicla — ECOENG | Doação e Destinação de Eletrônicos",
  description:
    "Sistema web aberto de extensão universitária (ECOENG) em parceria com o Projeto Mãos de Ajudar para cadastro e acompanhamento de doações de equipamentos eletrônicos.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const partner = getPartnerConfig();

  return (
    <html
      lang="pt-BR"
      className={`${instrumentSans.variable} ${newsreader.variable} ${ibmPlexMono.variable}`}
    >
      <body className="flex min-h-screen flex-col bg-[var(--bg)] text-[var(--text-1)] antialiased">
        <SiteHeader />
        <main className="flex-1">{children}</main>
        <SiteFooter partner={partner} />
      </body>
    </html>
  );
}
