"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import type {
  AdminEquipmentListItemDTO,
  AdminStatusCounts,
} from "@/application/equipment-repository";
import type { ListEquipmentsAdminResult } from "@/application/list-equipments-admin";
import { formatDateTimePtBr } from "@/components/format-date";
import { IconAlertCircle, IconPlus, IconSearch } from "@/components/icons";
import { StatusBadge } from "@/components/status-badge";
import {
  ADMIN_PAGE_SIZE_DEFAULT,
  EQUIPMENT_CATEGORIES,
  EQUIPMENT_CATEGORY_LABELS,
  type EquipmentCategory,
} from "@/domain/equipment-schemas";
import {
  EQUIPMENT_STATUS_LABELS,
  EQUIPMENT_STATUSES,
  type EquipmentStatus,
} from "@/domain/equipment-status";

interface AdminDashboardProps {
  initialData: ListEquipmentsAdminResult;
  initialFilters: {
    status: string;
    categoria: string;
    q: string;
  };
}

const STATUS_SHORT_LABELS: Record<EquipmentStatus, string> = {
  AGUARDANDO_AVALIACAO: "Aguardando",
  EM_ANALISE: "Em análise",
  RECEBIDO: "Recebidos",
  APROVADO_REAPROVEITAMENTO: "Aprovados",
  ENCAMINHADO_DOACAO: "Doação",
  ENCAMINHADO_RECICLAGEM: "Reciclagem",
  CANCELADO: "Não concluídos",
};

const STATUS_DOT_COLOR: Record<EquipmentStatus, string> = {
  AGUARDANDO_AVALIACAO: "var(--st-wait-dot)",
  EM_ANALISE: "var(--st-anal-dot)",
  RECEBIDO: "var(--st-recv-dot)",
  APROVADO_REAPROVEITAMENTO: "var(--st-appr-dot)",
  ENCAMINHADO_DOACAO: "var(--st-dona-dot)",
  ENCAMINHADO_RECICLAGEM: "var(--st-recy-dot)",
  CANCELADO: "var(--st-canc-dot)",
};

const CONTROL_CLASS =
  "mt-1 block h-10 w-full rounded-[var(--r-ctrl)] border border-[var(--hairline-strong)] bg-[var(--surface)] px-3 text-sm text-[var(--text-1)] placeholder:text-[var(--text-3)] transition-colors duration-[140ms] ease-[var(--ease)] focus:border-[var(--accent)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]/20";

function buildAdminQueryString(params: {
  page: number;
  pageSize: number;
  status: string;
  categoria: string;
  q: string;
}): string {
  const urlParams = new URLSearchParams();
  if (params.page > 1) urlParams.set("page", String(params.page));
  if (params.pageSize !== ADMIN_PAGE_SIZE_DEFAULT) {
    urlParams.set("pageSize", String(params.pageSize));
  }
  if (params.status) urlParams.set("status", params.status);
  if (params.categoria) urlParams.set("categoria", params.categoria);
  if (params.q.trim()) urlParams.set("q", params.q.trim());
  return urlParams.toString();
}

export function AdminDashboard({
  initialData,
  initialFilters,
}: AdminDashboardProps) {
  const router = useRouter();
  const [items, setItems] = useState<AdminEquipmentListItemDTO[]>(
    initialData.items,
  );
  const [pagination, setPagination] = useState(initialData.pagination);
  const [counts, setCounts] = useState<AdminStatusCounts>(initialData.counts);

  const [statusFilter, setStatusFilter] = useState(initialFilters.status);
  const [categoryFilter, setCategoryFilter] = useState(
    initialFilters.categoria,
  );
  const [searchTerm, setSearchTerm] = useState(initialFilters.q);

  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);

  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort();
    };
  }, []);

  async function fetchEquipments(params: {
    page: number;
    status: string;
    categoria: string;
    q: string;
  }) {
    abortControllerRef.current?.abort();
    const controller = new AbortController();
    abortControllerRef.current = controller;

    setIsLoading(true);
    setErrorMessage(null);

    const search = new URLSearchParams();
    search.set("page", String(params.page));
    search.set("pageSize", String(pagination.pageSize));
    if (params.status) search.set("status", params.status);
    if (params.categoria) search.set("categoria", params.categoria);
    if (params.q.trim()) search.set("q", params.q.trim());

    try {
      const response = await fetch(
        `/api/admin/equipamentos?${search.toString()}`,
        {
          method: "GET",
          cache: "no-store",
          signal: controller.signal,
        },
      );

      if (response.status === 401) {
        router.push("/admin/login");
        router.refresh();
        return;
      }

      const data = await response.json().catch(() => null);
      if (!response.ok || !data) {
        setErrorMessage(
          data?.error?.message ??
            "Não foi possível carregar os equipamentos. Tente novamente.",
        );
        return;
      }

      const typed = data as ListEquipmentsAdminResult;
      setItems(typed.items);
      setPagination(typed.pagination);
      setCounts(typed.counts);

      if (typeof window !== "undefined") {
        const nextQuery = buildAdminQueryString({
          page: typed.pagination.page,
          pageSize: typed.pagination.pageSize,
          status: params.status,
          categoria: params.categoria,
          q: params.q,
        });
        const nextUrl = nextQuery ? `/admin?${nextQuery}` : "/admin";
        window.history.replaceState(null, "", nextUrl);
      }
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") {
        return;
      }
      setErrorMessage(
        "Erro de conexão ao atualizar a listagem. Tente novamente.",
      );
    } finally {
      if (abortControllerRef.current === controller) {
        setIsLoading(false);
      }
    }
  }

  function handleApplyFilters(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void fetchEquipments({
      page: 1,
      status: statusFilter,
      categoria: categoryFilter,
      q: searchTerm,
    });
  }

  function handleQuickStatusFilter(status: EquipmentStatus) {
    const nextStatus = statusFilter === status ? "" : status;
    setStatusFilter(nextStatus);
    void fetchEquipments({
      page: 1,
      status: nextStatus,
      categoria: categoryFilter,
      q: searchTerm,
    });
  }

  function handleClearFilters() {
    setStatusFilter("");
    setCategoryFilter("");
    setSearchTerm("");
    void fetchEquipments({
      page: 1,
      status: "",
      categoria: "",
      q: "",
    });
  }

  const hasActiveFilters = Boolean(
    statusFilter || categoryFilter || searchTerm.trim(),
  );
  const activeQuery = buildAdminQueryString({
    page: pagination.page,
    pageSize: pagination.pageSize,
    status: statusFilter,
    categoria: categoryFilter,
    q: searchTerm,
  });
  const currentListHref = activeQuery ? `/admin?${activeQuery}` : "/admin";
  const isOutOfBoundsPage = items.length === 0 && pagination.page > 1;

  function buildDetailHref(equipmentId: string): string {
    return activeQuery
      ? `/admin/equipamentos/${equipmentId}?returnTo=${encodeURIComponent(currentListHref)}`
      : `/admin/equipamentos/${equipmentId}`;
  }

  function calcShare(value: number): string {
    if (!counts.total || value <= 0) return "0%";
    return `${((value / counts.total) * 100).toFixed(1)}%`;
  }

  function renderQuickFilterChip(status: EquipmentStatus) {
    const isSelected = statusFilter === status;
    return (
      <button
        key={status}
        type="button"
        disabled={isLoading}
        aria-pressed={isSelected}
        onClick={() => handleQuickStatusFilter(status)}
        className={`inline-flex items-center gap-1.5 rounded-[var(--r-sm)] border px-2 py-1 text-xs font-medium transition-colors duration-[140ms] ease-[var(--ease)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--surface)] disabled:cursor-not-allowed disabled:opacity-60 ${
          isSelected
            ? "border-[var(--accent-border)] bg-[var(--accent-soft)] text-[var(--accent-ink)]"
            : "border-[var(--hairline)] bg-[var(--raised)] text-[var(--text-2)] hover:border-[var(--hairline-strong)] hover:text-[var(--text-1)]"
        }`}
      >
        <span
          aria-hidden="true"
          className="h-1.5 w-1.5 shrink-0 rounded-full"
          style={{ backgroundColor: STATUS_DOT_COLOR[status] }}
        />
        <span>{STATUS_SHORT_LABELS[status]}</span>
        <span className="font-mono-tabular">{counts.porStatus[status]}</span>
      </button>
    );
  }

  return (
    <div className="space-y-6">
      {/* Cabeçalho do painel */}
      <section aria-labelledby="resumo-operacional-heading" className="space-y-4">
        <div>
          <h1
            id="resumo-operacional-heading"
            className="text-2xl font-medium tracking-[-0.02em] text-[var(--text-1)] sm:text-[28px] sm:leading-[1.15]"
          >
            Triagem e destinação
          </h1>
          <p className="mt-1 text-sm text-[var(--text-2)]">
            <span className="font-mono-tabular font-medium text-[var(--text-1)]">
              {counts.total}
            </span>{" "}
            registro(s) no painel · separação explícita entre intenções e
            itens com posse física confirmada
          </p>
        </div>

        {/* 4 cards de contadores objetivos (sem ícones/mini-gráficos decorativos) */}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="flex h-full flex-col justify-between gap-4 rounded-[var(--r-card)] border border-[var(--hairline)] bg-[var(--surface)] p-5 shadow-[var(--shadow-sm)]">
            <div>
              <p className="text-sm text-[var(--text-2)]">
                Intenções com o doador
              </p>
              <p className="mt-2 text-[32px] font-medium leading-none tracking-[-0.02em] tabular-nums text-[var(--text-1)]">
                {counts.intencoesPendentes}
              </p>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {renderQuickFilterChip("AGUARDANDO_AVALIACAO")}
              {renderQuickFilterChip("EM_ANALISE")}
            </div>
          </div>

          <div className="flex h-full flex-col justify-between gap-4 rounded-[var(--r-card)] border border-[var(--hairline)] bg-[var(--surface)] p-5 shadow-[var(--shadow-sm)]">
            <div>
              <p className="text-sm text-[var(--text-2)]">
                Recebidos em triagem
              </p>
              <p className="mt-2 text-[32px] font-medium leading-none tracking-[-0.02em] tabular-nums text-[var(--text-1)]">
                {counts.recebidosEmTriagem}
              </p>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {renderQuickFilterChip("RECEBIDO")}
              {renderQuickFilterChip("APROVADO_REAPROVEITAMENTO")}
            </div>
          </div>

          <div className="flex h-full flex-col justify-between gap-4 rounded-[var(--r-card)] border border-[var(--hairline)] bg-[var(--surface)] p-5 shadow-[var(--shadow-sm)]">
            <div>
              <p className="text-sm text-[var(--text-2)]">
                Efetivamente destinados
              </p>
              <p className="mt-2 text-[32px] font-medium leading-none tracking-[-0.02em] tabular-nums text-[var(--accent-ink)]">
                {counts.efetivamenteDestinados}
              </p>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {renderQuickFilterChip("ENCAMINHADO_DOACAO")}
              {renderQuickFilterChip("ENCAMINHADO_RECICLAGEM")}
            </div>
          </div>

          <div className="flex h-full flex-col justify-between gap-4 rounded-[var(--r-card)] border border-[var(--hairline)] bg-[var(--surface)] p-5 shadow-[var(--shadow-sm)]">
            <div>
              <p className="text-sm text-[var(--text-2)]">Cancelados</p>
              <p className="mt-2 text-[32px] font-medium leading-none tracking-[-0.02em] tabular-nums text-[var(--text-1)]">
                {counts.porStatus.CANCELADO}
              </p>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {renderQuickFilterChip("CANCELADO")}
            </div>
          </div>
        </div>

        {/* Barra proporcional única do ciclo */}
        <div
          aria-label="Distribuição do ciclo atual"
          className="rounded-[var(--r-card)] border border-[var(--hairline)] bg-[var(--surface)] px-5 py-4 shadow-[var(--shadow-sm)]"
        >
          <div className="flex items-center justify-between gap-3">
            <p className="text-sm font-medium text-[var(--text-1)]">
              Distribuição do ciclo atual
            </p>
            <span className="font-mono-tabular text-xs text-[var(--text-3)]">
              Total: {counts.total}
            </span>
          </div>
          <div
            role="img"
            aria-label={`Proporção do ciclo: ${counts.intencoesPendentes} intenções, ${counts.recebidosEmTriagem} recebidos ou em triagem, ${counts.efetivamenteDestinados} efetivamente destinados, ${counts.porStatus.CANCELADO} cancelados`}
            className="mt-3 flex h-2 w-full gap-0.5 overflow-hidden rounded bg-[var(--raised)]"
          >
            {counts.intencoesPendentes > 0 && (
              <div
                style={{
                  width: calcShare(counts.intencoesPendentes),
                  backgroundColor: "var(--st-wait-dot)",
                }}
                title={`Intenções: ${counts.intencoesPendentes}`}
              />
            )}
            {counts.recebidosEmTriagem > 0 && (
              <div
                style={{
                  width: calcShare(counts.recebidosEmTriagem),
                  backgroundColor: "var(--st-recv-dot)",
                }}
                title={`Recebidos / triagem: ${counts.recebidosEmTriagem}`}
              />
            )}
            {counts.efetivamenteDestinados > 0 && (
              <div
                style={{
                  width: calcShare(counts.efetivamenteDestinados),
                  backgroundColor: "var(--accent)",
                }}
                title={`Efetivamente destinados: ${counts.efetivamenteDestinados}`}
              />
            )}
            {counts.porStatus.CANCELADO > 0 && (
              <div
                style={{
                  width: calcShare(counts.porStatus.CANCELADO),
                  backgroundColor: "var(--st-canc-dot)",
                }}
                title={`Cancelados: ${counts.porStatus.CANCELADO}`}
              />
            )}
          </div>
          <div className="mt-3 flex flex-wrap gap-x-4 gap-y-2 text-xs text-[var(--text-2)]">
            <span className="inline-flex items-center gap-1.5">
              <span
                aria-hidden="true"
                className="h-1.5 w-1.5 rounded-full"
                style={{ backgroundColor: "var(--st-wait-dot)" }}
              />
              Intenções (
              <span className="font-mono-tabular">
                {counts.intencoesPendentes}
              </span>
              )
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span
                aria-hidden="true"
                className="h-1.5 w-1.5 rounded-full"
                style={{ backgroundColor: "var(--st-recv-dot)" }}
              />
              Recebidos / triagem (
              <span className="font-mono-tabular">
                {counts.recebidosEmTriagem}
              </span>
              )
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span
                aria-hidden="true"
                className="h-1.5 w-1.5 rounded-full"
                style={{ backgroundColor: "var(--accent)" }}
              />
              Efetivamente destinados (
              <span className="font-mono-tabular">
                {counts.efetivamenteDestinados}
              </span>
              )
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span
                aria-hidden="true"
                className="h-1.5 w-1.5 rounded-full"
                style={{ backgroundColor: "var(--st-canc-dot)" }}
              />
              Cancelados (
              <span className="font-mono-tabular">
                {counts.porStatus.CANCELADO}
              </span>
              )
            </span>
          </div>
        </div>
      </section>

      {/* Filtros */}
      <section
        aria-labelledby="filtros-equipamentos-heading"
        className="rounded-[var(--r-card)] border border-[var(--hairline)] bg-[var(--surface)] p-5 shadow-[var(--shadow-sm)]"
      >
        <h2
          id="filtros-equipamentos-heading"
          className="text-sm font-medium text-[var(--text-1)]"
        >
          Filtrar e buscar equipamentos
        </h2>

        <form
          onSubmit={handleApplyFilters}
          className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1.15fr)_minmax(0,1.25fr)_auto]"
        >
          <div>
            <label
              htmlFor="admin-search"
              className="block text-xs font-medium text-[var(--text-2)]"
            >
              Buscar
            </label>
            <input
              id="admin-search"
              name="q"
              type="text"
              maxLength={100}
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Protocolo, marca, modelo ou doador"
              className={CONTROL_CLASS}
            />
          </div>

          <div>
            <label
              htmlFor="admin-status"
              className="block text-xs font-medium text-[var(--text-2)]"
            >
              Status
            </label>
            <select
              id="admin-status"
              name="status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className={CONTROL_CLASS}
            >
              <option value="">Todos os status</option>
              {EQUIPMENT_STATUSES.map((status) => (
                <option key={status} value={status}>
                  {EQUIPMENT_STATUS_LABELS[status]}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="admin-categoria"
              className="block text-xs font-medium text-[var(--text-2)]"
            >
              Categoria
            </label>
            <select
              id="admin-categoria"
              name="categoria"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className={CONTROL_CLASS}
            >
              <option value="">Todas as categorias</option>
              {EQUIPMENT_CATEGORIES.map((category: EquipmentCategory) => (
                <option key={category} value={category}>
                  {EQUIPMENT_CATEGORY_LABELS[category]}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-wrap items-end gap-2">
            <button
              type="submit"
              disabled={isLoading}
              className="inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-[var(--r-ctrl)] bg-[var(--btn-primary-bg)] px-4 text-sm font-medium text-[var(--btn-primary-text)] transition-[background-color,transform] duration-[140ms] ease-[var(--ease)] hover:bg-[var(--btn-primary-hover)] active:scale-[0.98] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--surface)] disabled:cursor-not-allowed disabled:opacity-45 disabled:active:scale-100 lg:flex-none"
            >
              <IconSearch size={16} />
              <span>{isLoading ? "Buscando..." : "Filtrar"}</span>
            </button>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={handleClearFilters}
                disabled={isLoading}
                className="inline-flex h-10 items-center justify-center rounded-[var(--r-ctrl)] border border-[var(--hairline-strong)] bg-[var(--surface)] px-3 text-sm font-medium text-[var(--text-2)] transition-colors duration-[140ms] ease-[var(--ease)] hover:bg-[var(--raised)] hover:text-[var(--text-1)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--surface)] disabled:cursor-not-allowed disabled:opacity-45"
              >
                Limpar
              </button>
            )}
          </div>
        </form>
      </section>

      {isLoading && (
        <div
          role="status"
          aria-live="polite"
          className="rounded-[var(--r-ctrl)] border border-[var(--hairline)] bg-[var(--surface)] px-4 py-3 text-sm text-[var(--text-2)]"
        >
          Atualizando listagem de equipamentos...
        </div>
      )}

      {errorMessage && (
        <div
          role="alert"
          className="flex flex-col gap-3 rounded-[var(--r-card)] border border-[var(--err-bd)] bg-[var(--err-bg)] p-4 text-sm text-[var(--err-tx)] sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex items-start gap-2.5">
            <IconAlertCircle size={16} className="mt-0.5" />
            <span>{errorMessage}</span>
          </div>
          <button
            type="button"
            onClick={() =>
              void fetchEquipments({
                page: pagination.page,
                status: statusFilter,
                categoria: categoryFilter,
                q: searchTerm,
              })
            }
            className="inline-flex h-8 shrink-0 items-center justify-center rounded-[var(--r-ctrl)] border border-[var(--err-bd)] bg-[var(--surface)] px-3 text-xs font-medium text-[var(--err-tx)] transition-colors duration-[140ms] ease-[var(--ease)] hover:bg-[var(--raised)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2"
          >
            Tentar novamente
          </button>
        </div>
      )}

      <div
        aria-busy={isLoading}
        className={`transition-opacity duration-[140ms] ease-[var(--ease)] ${
          isLoading ? "opacity-65" : "opacity-100"
        }`}
      >
        {items.length === 0 ? (
          <div className="rounded-[var(--r-card)] border border-dashed border-[var(--hairline-strong)] bg-[var(--surface)] p-10 text-center">
            <p className="text-base font-medium text-[var(--text-1)]">
              {isOutOfBoundsPage
                ? "Nenhum equipamento nesta página"
                : "Nenhum equipamento encontrado"}
            </p>
            <p className="mt-1 text-sm text-[var(--text-2)]">
              {isOutOfBoundsPage
                ? `A página ${pagination.page} excede o total disponível (${pagination.totalPages} página(s)).`
                : hasActiveFilters
                  ? "Tente ajustar ou limpar os filtros aplicados."
                  : "Ainda não há doações cadastradas nem recebimentos presenciais registrados."}
            </p>
            <div className="mt-5 flex flex-wrap justify-center gap-3">
              {isOutOfBoundsPage && (
                <button
                  type="button"
                  onClick={() =>
                    void fetchEquipments({
                      page: 1,
                      status: statusFilter,
                      categoria: categoryFilter,
                      q: searchTerm,
                    })
                  }
                  className="inline-flex h-10 items-center justify-center rounded-[var(--r-ctrl)] border border-[var(--hairline-strong)] bg-[var(--surface)] px-4 text-sm font-medium text-[var(--text-1)] transition-colors duration-[140ms] ease-[var(--ease)] hover:bg-[var(--raised)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2"
                >
                  Voltar para a página 1
                </button>
              )}
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={handleClearFilters}
                  className="inline-flex h-10 items-center justify-center rounded-[var(--r-ctrl)] border border-[var(--hairline-strong)] bg-[var(--surface)] px-4 text-sm font-medium text-[var(--text-1)] transition-colors duration-[140ms] ease-[var(--ease)] hover:bg-[var(--raised)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2"
                >
                  Limpar filtros
                </button>
              )}
              <Link
                href="/admin/equipamentos/novo"
                className="inline-flex h-10 items-center justify-center gap-2 rounded-[var(--r-ctrl)] bg-[var(--btn-primary-bg)] px-4 text-sm font-medium text-[var(--btn-primary-text)] transition-colors duration-[140ms] ease-[var(--ease)] hover:bg-[var(--btn-primary-hover)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2"
              >
                <IconPlus size={16} />
                <span>Registrar recebimento presencial</span>
              </Link>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            {/* Lista mobile em cards */}
            <div className="grid gap-3 md:hidden">
              {items.map((item) => (
                <article
                  key={item.id}
                  className="rounded-[var(--r-card)] border border-[var(--hairline)] bg-[var(--surface)] p-4 shadow-[var(--shadow-sm)]"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="font-mono-tabular text-sm font-medium text-[var(--text-1)]">
                        {item.protocolo}
                      </p>
                      <p className="mt-1 text-xs text-[var(--text-3)]">
                        {item.origemLabel} ·{" "}
                        <span className="font-mono-tabular">
                          {formatDateTimePtBr(item.criadoEm)}
                        </span>
                      </p>
                    </div>
                    <StatusBadge status={item.status} />
                  </div>

                  <div className="mt-3 space-y-1 text-sm">
                    <p className="font-medium text-[var(--text-1)]">
                      {item.categoriaLabel}
                      {(item.marca || item.modelo) &&
                        ` · ${[item.marca, item.modelo].filter(Boolean).join(" ")}`}
                    </p>
                    <p className="text-xs text-[var(--text-2)]">
                      Doador:{" "}
                      {item.doadorNome ??
                        (item.origem === "PRESENCIAL"
                          ? "Entrega presencial anônima"
                          : "Não informado")}
                      {item.doadorBairro ? ` (${item.doadorBairro})` : ""}
                    </p>
                  </div>

                  <div className="mt-4">
                    <Link
                      href={buildDetailHref(item.id)}
                      className="inline-flex h-9 w-full items-center justify-center rounded-[var(--r-ctrl)] border border-[var(--hairline-strong)] bg-[var(--surface)] px-3 text-xs font-medium text-[var(--text-1)] transition-colors duration-[140ms] ease-[var(--ease)] hover:bg-[var(--raised)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2"
                    >
                      Abrir detalhes e histórico
                    </Link>
                  </div>
                </article>
              ))}
            </div>

            {/* Tabela desktop */}
            <div className="hidden overflow-hidden rounded-[var(--r-card)] border border-[var(--hairline)] bg-[var(--surface)] shadow-[var(--shadow-sm)] md:block">
              <div className="overflow-x-auto">
                <table className="min-w-full border-collapse text-left text-sm">
                  <thead className="border-b border-[var(--hairline)] bg-[var(--raised)] text-xs font-medium text-[var(--text-3)]">
                    <tr>
                      <th scope="col" className="px-4 py-3">
                        Protocolo / Origem
                      </th>
                      <th scope="col" className="px-4 py-3">
                        Equipamento
                      </th>
                      <th scope="col" className="px-4 py-3">
                        Doador
                      </th>
                      <th scope="col" className="px-4 py-3">
                        Status
                      </th>
                      <th scope="col" className="px-4 py-3">
                        Registrado em
                      </th>
                      <th scope="col" className="px-4 py-3 text-right">
                        Ação
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--hairline)]">
                    {items.map((item) => (
                      <tr
                        key={item.id}
                        className="bg-[var(--surface)] transition-colors duration-[140ms] ease-[var(--ease)] hover:bg-[var(--raised)] focus-within:bg-[var(--accent-soft)] focus-within:shadow-[inset_3px_0_0_var(--accent)]"
                      >
                        <td className="whitespace-nowrap px-4 py-4">
                          <Link
                            href={buildDetailHref(item.id)}
                            className="font-mono-tabular text-[13px] font-medium text-[var(--text-1)] hover:text-[var(--accent-ink)] focus:outline-none focus-visible:rounded-[4px] focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2"
                          >
                            {item.protocolo}
                          </Link>
                          <div>
                            <span className="mt-1 inline-flex rounded-[4px] bg-[var(--raised)] px-2 py-0.5 text-xs font-normal text-[var(--text-2)]">
                              {item.origemLabel}
                            </span>
                          </div>
                        </td>
                        <td className="px-4 py-4">
                          <p className="font-medium text-[var(--text-1)]">
                            {item.categoriaLabel}
                          </p>
                          <p className="text-xs text-[var(--text-3)]">
                            {[item.marca, item.modelo]
                              .filter(Boolean)
                              .join(" · ") || "Marca/modelo não informados"}
                          </p>
                        </td>
                        <td className="px-4 py-4">
                          <p className="text-[var(--text-1)]">
                            {item.doadorNome ??
                              (item.origem === "PRESENCIAL"
                                ? "Anônimo (presencial)"
                                : "—")}
                          </p>
                          <p className="text-xs text-[var(--text-3)]">
                            {item.doadorBairro ?? "—"}
                          </p>
                        </td>
                        <td className="whitespace-nowrap px-4 py-4">
                          <StatusBadge status={item.status} />
                        </td>
                        <td className="whitespace-nowrap px-4 py-4 font-mono-tabular text-xs text-[var(--text-2)]">
                          {formatDateTimePtBr(item.criadoEm)}
                        </td>
                        <td className="whitespace-nowrap px-4 py-4 text-right">
                          <Link
                            href={buildDetailHref(item.id)}
                            className="inline-flex h-8 items-center justify-center rounded-[var(--r-ctrl)] border border-[var(--hairline-strong)] bg-[var(--surface)] px-3 text-xs font-medium text-[var(--text-1)] transition-colors duration-[140ms] ease-[var(--ease)] hover:bg-[var(--raised)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2"
                          >
                            Gerenciar
                          </Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Paginação */}
            <div className="flex flex-col items-center justify-between gap-3 rounded-[var(--r-card)] border border-[var(--hairline)] bg-[var(--surface)] px-4 py-3 shadow-[var(--shadow-sm)] sm:flex-row">
              <p className="font-mono-tabular text-xs text-[var(--text-2)]">
                Página{" "}
                <strong className="font-medium text-[var(--text-1)]">
                  {pagination.page}
                </strong>{" "}
                de{" "}
                <strong className="font-medium text-[var(--text-1)]">
                  {pagination.totalPages}
                </strong>{" "}
                (
                <strong className="font-medium text-[var(--text-1)]">
                  {pagination.totalItems}
                </strong>{" "}
                registro(s))
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={isLoading || pagination.page <= 1}
                  onClick={() =>
                    void fetchEquipments({
                      page: pagination.page - 1,
                      status: statusFilter,
                      categoria: categoryFilter,
                      q: searchTerm,
                    })
                  }
                  className="inline-flex h-8 items-center justify-center rounded-[var(--r-ctrl)] border border-[var(--hairline-strong)] bg-[var(--surface)] px-3 text-xs font-medium text-[var(--text-1)] transition-colors duration-[140ms] ease-[var(--ease)] hover:bg-[var(--raised)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-45"
                >
                  Anterior
                </button>
                <button
                  type="button"
                  disabled={
                    isLoading || pagination.page >= pagination.totalPages
                  }
                  onClick={() =>
                    void fetchEquipments({
                      page: pagination.page + 1,
                      status: statusFilter,
                      categoria: categoryFilter,
                      q: searchTerm,
                    })
                  }
                  className="inline-flex h-8 items-center justify-center rounded-[var(--r-ctrl)] border border-[var(--hairline-strong)] bg-[var(--surface)] px-3 text-xs font-medium text-[var(--text-1)] transition-colors duration-[140ms] ease-[var(--ease)] hover:bg-[var(--raised)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-45"
                >
                  Próxima
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
