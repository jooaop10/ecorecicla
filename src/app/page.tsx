import Link from "next/link";
import type { SVGProps } from "react";
import { StatusBadge } from "@/components/status-badge";
import { getPartnerConfig } from "@/infrastructure/config/partner";

function IconArrowRight(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>
      <path d="M5 12h14" /><path d="m12 5 7 7-7 7" />
    </svg>
  );
}
function IconCheck(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>
      <path d="M20 6 9 17l-5-5" />
    </svg>
  );
}
function IconShieldCheck(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>
      <path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z" /><path d="m9 12 2 2 4-4" />
    </svg>
  );
}
function IconInfo(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>
      <circle cx="12" cy="12" r="10" /><path d="M12 16v-4" /><path d="M12 8h.01" />
    </svg>
  );
}
function IconLock(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>
      <rect width="18" height="11" x="3" y="11" rx="2" ry="2" /><path d="M7 11V7a5 5 0 0 1 10 0v4" />
    </svg>
  );
}
function IconCable(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>
      <path d="M17 21v-2a1 1 0 0 1-1-1v-1a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v1a1 1 0 0 1-1 1" /><path d="M19 15V6.5a1 1 0 0 0-7 0v11a1 1 0 0 1-7 0V9" /><path d="M21 21v-2h-4" /><path d="M3 5h4V3" /><path d="M7 5a1 1 0 0 1 1 1v1a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a1 1 0 0 1 1-1V3" />
    </svg>
  );
}
function IconFileText(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>
      <path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z" /><path d="M14 2v4a2 2 0 0 0 2 2h4" /><path d="M10 9H8" /><path d="M16 13H8" /><path d="M16 17H8" />
    </svg>
  );
}
function IconLeaf(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>
      <path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10Z" /><path d="M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12" />
    </svg>
  );
}

export const dynamic = "force-dynamic";

const PROCESS_STEPS = [
  {
    step: "01",
    title: "Intenção de doação sem login",
    description:
      "Você preenche um formulário breve informando o equipamento, suas condições gerais e um meio de contato, sem precisar criar conta.",
  },
  {
    step: "02",
    title: "Análise e contato caso a caso",
    description:
      "A equipe analisa a descrição e entra em contato por telefone, WhatsApp ou e-mail para combinar a entrega ou retirada.",
  },
  {
    step: "03",
    title: "Recebimento físico e triagem",
    description:
      "Com o equipamento em mãos, a equipe confirma o recebimento físico e avalia se ele pode ser reaproveitado, reparado ou reciclado.",
  },
  {
    step: "04",
    title: "Acompanhamento por protocolo",
    description:
      "Você recebe um código único (ex.: ECO-2026-XXXXXXXX) para acompanhar a destinação real com transparência e sem expor dados pessoais.",
  },
] as const;

const PREPARATION_TIPS = [
  {
    icon: IconLock,
    title: "Proteja seus dados pessoais",
    description:
      "Antes de entregar celulares, notebooks ou computadores, faça backup dos arquivos e restaure as configurações de fábrica quando possível.",
  },
  {
    icon: IconCable,
    title: "Separe cabos e acessórios",
    description:
      "Fontes, carregadores, cabos e controles facilitam os testes técnicos e ampliam as chances de reaproveitamento direto do aparelho.",
  },
  {
    icon: IconFileText,
    title: "Descreva o estado com clareza",
    description:
      "Não é necessário enviar fotos. Informe na descrição se o aparelho liga, apresenta defeitos visíveis ou se falta alguma peça.",
  },
  {
    icon: IconLeaf,
    title: "Evite o descarte no lixo comum",
    description:
      "Eletrônicos contêm metais e componentes que contaminam o solo e a água, mas podem ganhar nova vida ou seguir para reciclagem segura.",
  },
] as const;

const ODS_ITEMS = [
  {
    code: "ODS 12",
    title: "Consumo e Produção Responsáveis",
    description:
      "Reduz o descarte inadequado de lixo eletrônico e prioriza reutilização, reparo e destinação ambientalmente correta com registro real.",
  },
  {
    code: "ODS 4",
    title: "Educação de Qualidade",
    description:
      "Orienta a comunidade com linguagem acessível sobre cuidados prévios, impactos do lixo eletrônico e caminhos práticos para doar.",
  },
  {
    code: "ODS 17",
    title: "Parcerias e Meios de Implementação",
    description:
      "Conecta universidade (ECOENG), comunidade local e organização social parceira em uma solução aberta e replicável.",
  },
] as const;

export default function HomePage() {
  const partner = getPartnerConfig();

  return (
    <div className="pb-16">
      <section className="border-b border-stone-900/10 bg-[#f7f6f2]">
        <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-12 sm:px-6 sm:py-16 lg:grid-cols-12 lg:gap-12">
          <div className="lg:col-span-7">
            <p className="inline-flex items-center gap-2 text-xs font-medium text-stone-600">
              <span
                aria-hidden="true"
                className="h-1.5 w-1.5 rounded-full bg-[#1b5e3f]"
              />
              <span>
                {partner.extensionProgram} · Iniciativa aberta de extensão
                universitária
              </span>
            </p>

            <h1 className="mt-4 max-w-2xl font-serif text-3xl font-medium tracking-tight text-stone-900 sm:text-4xl lg:text-[42px] lg:leading-[1.12]">
              Dê um destino social e ambientalmente correto aos seus
              equipamentos eletrônicos
            </h1>

            <p className="mt-4 max-w-xl text-base leading-relaxed text-stone-600">
              O <strong className="font-medium text-stone-900">{partner.initiativeName}</strong>{" "}
              é uma ferramenta aberta ligada ao projeto universitário{" "}
              <strong className="font-medium text-stone-900">{partner.extensionProgram}</strong>,
              operando em parceria com o{" "}
              <strong className="font-medium text-stone-900">{partner.partnerName}</strong>{" "}
              para conectar quem deseja doar eletrônicos sem uso à equipe que
              avalia, recebe e encaminha cada item para reaproveitamento ou
              reciclagem adequada.
            </p>

            <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
              <Link
                href="/doar"
                className="inline-flex items-center justify-center gap-2 rounded-[10px] bg-[#1b5e3f] px-5 py-3 text-sm font-medium text-white transition-colors hover:bg-[#164b32] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1b5e3f] focus-visible:ring-offset-2 focus-visible:ring-offset-[#f7f6f2]"
              >
                <span>Cadastrar equipamento</span>
                <IconArrowRight className="h-4 w-4" strokeWidth={1.5} />
              </Link>
              <Link
                href="/consultar"
                className="inline-flex items-center justify-center rounded-[10px] border border-stone-900/15 bg-white px-5 py-3 text-sm font-medium text-stone-800 transition-colors hover:bg-[#efede7] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1b5e3f] focus-visible:ring-offset-2 focus-visible:ring-offset-[#f7f6f2]"
              >
                Consultar protocolo
              </Link>
            </div>

            <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-stone-500">
              <span className="inline-flex items-center gap-1.5">
                <IconCheck className="h-3.5 w-3.5 text-[#1b5e3f]" strokeWidth={1.75} />
                Sem criação de conta
              </span>
              <span className="inline-flex items-center gap-1.5">
                <IconShieldCheck className="h-3.5 w-3.5 text-[#1b5e3f]" strokeWidth={1.75} />
                Coleta mínima (LGPD)
              </span>
              <span className="inline-flex items-center gap-1.5">
                <IconInfo className="h-3.5 w-3.5 text-stone-500" strokeWidth={1.75} />
                Intenção sujeita a avaliação
              </span>
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="rounded-2xl border border-stone-900/10 bg-white p-5 shadow-xs sm:p-6">
              <div className="flex items-start justify-between gap-3 border-b border-stone-900/10 pb-4">
                <div>
                  <p className="text-xs text-stone-500">
                    Ficha de custódia pública
                  </p>
                  <p className="mt-1 font-mono text-base font-medium tabular-nums text-stone-900">
                    ECO-2026-8F4K2M9A
                  </p>
                </div>
                <StatusBadge status="APROVADO_REAPROVEITAMENTO" />
              </div>

              <div className="mt-4 grid grid-cols-2 gap-4">
                <div>
                  <p className="text-xs text-stone-500">Equipamento</p>
                  <p className="mt-0.5 text-sm font-medium text-stone-900">
                    Computador / Notebook
                  </p>
                </div>
                <div>
                  <p className="text-xs text-stone-500">Marca e modelo</p>
                  <p className="mt-0.5 text-sm font-medium text-stone-900">
                    Dell · Inspiron 15
                  </p>
                </div>
              </div>

              <div className="mt-5 border-t border-stone-900/10 pt-4">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-stone-700">
                    Trilha de custódia real
                  </span>
                  <span className="font-mono tabular-nums text-stone-500">
                    Etapa 3 de 4
                  </span>
                </div>
                <div
                  aria-hidden="true"
                  className="mt-2.5 grid grid-cols-4 gap-1.5"
                >
                  <div className="h-1.5 rounded-full bg-[#1b5e3f]" />
                  <div className="h-1.5 rounded-full bg-[#1b5e3f]" />
                  <div className="h-1.5 rounded-full bg-[#1b5e3f]/65" />
                  <div className="h-1.5 rounded-full bg-stone-200" />
                </div>
                <div className="mt-2 grid grid-cols-4 gap-1.5 text-[11px] text-stone-500">
                  <span>Intenção</span>
                  <span>Recebido</span>
                  <span className="font-medium text-stone-900">Triagem</span>
                  <span>Destino</span>
                </div>
              </div>

              <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-stone-900/10 bg-[#f7f6f2] p-3 text-xs leading-relaxed text-stone-600">
                <IconShieldCheck
                  className="mt-0.5 h-4 w-4 shrink-0 text-[#1b5e3f]"
                  strokeWidth={1.5}
                />
                <span>
                  Exemplo ilustrativo de consulta pública. Dados pessoais do
                  doador nunca aparecem no protocolo.
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section
        aria-labelledby="como-funciona-heading"
        className="mx-auto max-w-6xl px-4 pt-12 sm:px-6"
      >
        <div className="max-w-2xl">
          <h2
            id="como-funciona-heading"
            className="font-serif text-2xl font-medium tracking-tight text-stone-900"
          >
            Como funciona na prática
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-stone-600">
            O cadastro no site registra uma intenção de doação. Todo item passa
            por avaliação e confirmação física antes da destinação final.
          </p>
        </div>

        <ol className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {PROCESS_STEPS.map((item) => (
            <li
              key={item.step}
              className="rounded-xl border border-stone-900/10 bg-white p-5"
            >
              <span className="inline-flex items-center rounded-md border border-stone-900/10 bg-[#f7f6f2] px-2 py-0.5 font-mono text-xs font-medium tabular-nums text-[#1b5e3f]">
                {item.step}
              </span>
              <h3 className="mt-3 text-base font-medium text-stone-900">
                {item.title}
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-stone-600">
                {item.description}
              </p>
            </li>
          ))}
        </ol>
      </section>

      <section
        aria-labelledby="orientacoes-heading"
        className="mx-auto max-w-6xl px-4 pt-12 sm:px-6"
      >
        <div className="rounded-2xl border border-stone-900/10 bg-white p-6 sm:p-8">
          <h2
            id="orientacoes-heading"
            className="font-serif text-2xl font-medium tracking-tight text-stone-900"
          >
            Lixo eletrônico e cuidados antes de doar
          </h2>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-stone-600">
            Equipamentos parados em casa ainda podem servir a estudantes,
            projetos sociais ou oficinas de reparo — e, quando não têm conserto,
            devem seguir para reciclagem especializada.
          </p>

          <div className="mt-6 grid gap-4 sm:grid-cols-2">
            {PREPARATION_TIPS.map((tip) => {
              const Icon = tip.icon;
              return (
                <div
                  key={tip.title}
                  className="rounded-xl border border-stone-900/10 bg-[#f7f6f2]/70 p-4"
                >
                  <div className="flex items-center gap-2.5">
                    <Icon
                      className="h-4 w-4 shrink-0 text-[#1b5e3f]"
                      strokeWidth={1.5}
                    />
                    <h3 className="text-sm font-medium text-stone-900">
                      {tip.title}
                    </h3>
                  </div>
                  <p className="mt-1.5 text-sm leading-relaxed text-stone-600">
                    {tip.description}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      <section
        aria-labelledby="ods-heading"
        className="mx-auto max-w-6xl px-4 pt-12 sm:px-6"
      >
        <h2
          id="ods-heading"
          className="font-serif text-2xl font-medium tracking-tight text-stone-900"
        >
          Alinhamento aos Objetivos de Desenvolvimento Sustentável (ODS)
        </h2>
        <div className="mt-5 grid gap-4 md:grid-cols-3">
          {ODS_ITEMS.map((ods) => (
            <div
              key={ods.code}
              className="rounded-xl border border-stone-900/10 bg-white p-5"
            >
              <span className="inline-block rounded-md border border-[#1b5e3f]/20 bg-[#1b5e3f]/10 px-2.5 py-0.5 font-mono text-xs font-medium tabular-nums text-[#1b5e3f]">
                {ods.code}
              </span>
              <h3 className="mt-3 text-base font-medium text-stone-900">
                {ods.title}
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-stone-600">
                {ods.description}
              </p>
            </div>
          ))}
        </div>
      </section>

      <section
        aria-labelledby="parceiro-heading"
        className="mx-auto max-w-6xl px-4 pt-12 sm:px-6"
      >
        <div className="rounded-2xl border border-stone-900/10 bg-white p-6 sm:flex sm:items-center sm:justify-between sm:gap-8 sm:p-8">
          <div className="max-w-2xl">
            <p className="text-xs font-medium text-[#1b5e3f]">
              Organização social parceira
            </p>
            <h2
              id="parceiro-heading"
              className="mt-1 font-serif text-xl font-medium text-stone-900"
            >
              {partner.partnerName}
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-stone-600">
              {partner.partnerDescription}
            </p>
            <p className="mt-3 text-sm text-stone-700">
              <strong className="font-medium text-stone-900">
                Canal de contato:
              </strong>{" "}
              {partner.partnerContact}
            </p>
          </div>

          <div className="mt-5 flex shrink-0 flex-col gap-2.5 sm:mt-0">
            <Link
              href="/doar"
              className="inline-flex items-center justify-center rounded-[10px] bg-[#1b5e3f] px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#164b32] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1b5e3f] focus-visible:ring-offset-2"
            >
              Quero doar um item
            </Link>
            <Link
              href="/consultar"
              className="inline-flex items-center justify-center rounded-[10px] border border-stone-900/15 bg-white px-4 py-2.5 text-sm font-medium text-stone-800 transition-colors hover:bg-[#efede7] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1b5e3f] focus-visible:ring-offset-2"
            >
              Já tenho protocolo
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
