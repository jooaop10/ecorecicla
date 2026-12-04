// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AdminDashboard } from "@/components/admin/admin-dashboard";
import {
  createDeferred,
  createJsonResponse,
  makeAdminListItem,
  makeListResult,
  mockRouter,
  resetMockRouter,
} from "./admin-ui-helpers";

vi.mock("next/navigation", () => ({
  useRouter: () => mockRouter,
}));

describe("AdminDashboard", () => {
  beforeEach(() => {
    resetMockRouter();
    window.history.replaceState(null, "", "/admin");
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("renderiza estado empty sem filtros e com filtros, permitindo limpar filtros e voltar para página 1", async () => {
    const populatedResult = makeListResult({
      items: [makeAdminListItem({ protocolo: "ECO-2026-22222222" })],
    });
    const fetchMock = vi
      .fn()
      .mockImplementation(async () => createJsonResponse(populatedResult));
    vi.stubGlobal("fetch", fetchMock);

    // 1) Empty sem filtros ativos
    render(
      <AdminDashboard
        initialData={makeListResult({ items: [] })}
        initialFilters={{ status: "", categoria: "", q: "" }}
      />,
    );

    expect(screen.getByText("Nenhum equipamento encontrado")).toBeTruthy();
    expect(
      screen.getByText(
        "Ainda não há doações cadastradas nem recebimentos presenciais registrados.",
      ),
    ).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Limpar filtros" })).toBeNull();

    // 2) Empty com filtros ativos (montagem isolada porque filtros vivem em useState)
    cleanup();
    render(
      <AdminDashboard
        initialData={makeListResult({ items: [] })}
        initialFilters={{
          status: "EM_ANALISE",
          categoria: "MONITOR_TV",
          q: "LG",
        }}
      />,
    );

    expect(
      screen.getByText("Tente ajustar ou limpar os filtros aplicados."),
    ).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Limpar filtros" }));

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        "/api/admin/equipamentos?page=1&pageSize=20",
        expect.objectContaining({ method: "GET", cache: "no-store" }),
      );
      expect(screen.getAllByText("ECO-2026-22222222").length).toBeGreaterThan(0);
    });

    // 3) Página fora dos limites
    cleanup();
    render(
      <AdminDashboard
        initialData={makeListResult({
          items: [],
          pagination: { page: 3, pageSize: 20, totalItems: 2, totalPages: 1 },
        })}
        initialFilters={{ status: "", categoria: "", q: "" }}
      />,
    );
    expect(screen.getByText("Nenhum equipamento nesta página")).toBeTruthy();
    fireEvent.click(
      screen.getByRole("button", { name: "Voltar para a página 1" }),
    );
    await waitFor(() => {
      expect(fetchMock).toHaveBeenLastCalledWith(
        "/api/admin/equipamentos?page=1&pageSize=20",
        expect.any(Object),
      );
      expect(screen.getAllByText("ECO-2026-22222222").length).toBeGreaterThan(0);
    });
  });

  it("exibe estado de erro e permite recarregar via 'Tentar novamente' preservando filtros", async () => {
    const refreshedData = makeListResult({
      items: [makeAdminListItem({ protocolo: "ECO-2026-77777777" })],
    });
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        createJsonResponse(
          { error: { message: "Falha temporária no banco de dados." } },
          500,
        ),
      )
      .mockRejectedValueOnce(new Error("Network error"))
      .mockResolvedValueOnce(createJsonResponse(refreshedData, 200));
    vi.stubGlobal("fetch", fetchMock);

    render(
      <AdminDashboard
        initialData={makeListResult({
          items: [makeAdminListItem({ protocolo: "ECO-2026-11111111" })],
        })}
        initialFilters={{ status: "RECEBIDO", categoria: "", q: "" }}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: /Filtrar/i }));

    await waitFor(() => {
      expect(screen.getByRole("alert").textContent).toContain(
        "Falha temporária no banco de dados.",
      );
    });

    // 1ª retentativa sofre erro de rede e mantém alerta
    fireEvent.click(screen.getByRole("button", { name: "Tentar novamente" }));

    await waitFor(() => {
      expect(screen.getByRole("alert").textContent).toContain(
        "Erro de conexão ao atualizar a listagem.",
      );
    });

    // 2ª retentativa preserva filtro ativo e restaura listagem
    fireEvent.click(screen.getByRole("button", { name: "Tentar novamente" }));

    await waitFor(() => {
      expect(screen.queryByRole("alert")).toBeNull();
      expect(screen.getAllByText("ECO-2026-77777777").length).toBeGreaterThan(0);
    });
    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(fetchMock).toHaveBeenLastCalledWith(
      "/api/admin/equipamentos?page=1&pageSize=20&status=RECEBIDO",
      expect.any(Object),
    );
  });

  it("exibe contadores operacionais, barra proporcional e desabilita chips rápidos durante loading", async () => {
    const deferred = createDeferred<Response>();
    const initialItems = [
      makeAdminListItem({ id: "i1", protocolo: "ECO-2026-33333331", status: "AGUARDANDO_AVALIACAO" }),
      makeAdminListItem({ id: "i2", protocolo: "ECO-2026-33333332", status: "RECEBIDO" }),
      makeAdminListItem({ id: "i3", protocolo: "ECO-2026-33333333", status: "ENCAMINHADO_DOACAO" }),
      makeAdminListItem({ id: "i4", protocolo: "ECO-2026-33333334", status: "CANCELADO" }),
    ];
    const initialResult = makeListResult({ items: initialItems });
    const filteredResult = makeListResult({
      items: [initialItems[0]!],
      counts: initialResult.counts,
    });
    const fetchMock = vi
      .fn()
      .mockReturnValueOnce(deferred.promise)
      .mockResolvedValueOnce(createJsonResponse(initialResult, 200));
    vi.stubGlobal("fetch", fetchMock);

    render(
      <AdminDashboard
        initialData={initialResult}
        initialFilters={{ status: "", categoria: "", q: "" }}
      />,
    );

    expect(screen.getByText("Total: 4")).toBeTruthy();
    const cycleBar = screen.getByRole("img", { name: /Proporção do ciclo:/i });
    expect(cycleBar.getAttribute("aria-label")).toContain("1 intenções");
    expect(cycleBar.getAttribute("aria-label")).toContain("1 recebidos ou em triagem");
    expect(cycleBar.getAttribute("aria-label")).toContain("1 efetivamente destinados");
    expect(cycleBar.getAttribute("aria-label")).toContain("1 cancelados");

    const awaitingChip = screen.getByRole("button", { name: /Aguardando/i });
    const receivedChip = screen.getByRole("button", { name: /Recebidos/i });
    const canceledChip = screen.getByRole("button", { name: /Não concluídos/i });

    expect(awaitingChip.getAttribute("aria-pressed")).toBe("false");
    fireEvent.click(awaitingChip);

    // Durante loading, todos os chips rápidos e o botão Filtrar ficam desabilitados
    expect((awaitingChip as HTMLButtonElement).disabled).toBe(true);
    expect((receivedChip as HTMLButtonElement).disabled).toBe(true);
    expect((canceledChip as HTMLButtonElement).disabled).toBe(true);
    expect(
      (screen.getByRole("button", { name: /Buscando/i }) as HTMLButtonElement)
        .disabled,
    ).toBe(true);
    expect(screen.getByRole("status").textContent).toContain(
      "Atualizando listagem de equipamentos...",
    );
    expect(awaitingChip.getAttribute("aria-pressed")).toBe("true");

    deferred.resolve(createJsonResponse(filteredResult, 200));

    await waitFor(() => {
      expect((awaitingChip as HTMLButtonElement).disabled).toBe(false);
    });

    // Clicar novamente no chip ativo remove o filtro de status e aguarda conclusão completa
    fireEvent.click(awaitingChip);
    await waitFor(() => {
      expect(fetchMock).toHaveBeenLastCalledWith(
        "/api/admin/equipamentos?page=1&pageSize=20",
        expect.any(Object),
      );
      expect(screen.queryByRole("status")).toBeNull();
      expect((awaitingChip as HTMLButtonElement).disabled).toBe(false);
    });
    expect(awaitingChip.getAttribute("aria-pressed")).toBe("false");
  });

  it("cancela requisição anterior com AbortController em buscas concorrentes e ao desmontar", async () => {
    const signals: AbortSignal[] = [];
    const deferredFirst = createDeferred<Response>();
    const deferredSecond = createDeferred<Response>();

    const fetchMock = vi
      .fn()
      .mockImplementation((_url: string, init?: RequestInit) => {
        if (init?.signal) {
          signals.push(init.signal);
        }
        return signals.length === 1 ? deferredFirst.promise : deferredSecond.promise;
      });
    vi.stubGlobal("fetch", fetchMock);

    const { container, unmount } = render(
      <AdminDashboard
        initialData={makeListResult({
          items: [makeAdminListItem({ protocolo: "ECO-2026-44444444" })],
        })}
        initialFilters={{ status: "", categoria: "", q: "" }}
      />,
    );

    // 1) Inicia primeira requisição
    fireEvent.click(screen.getByRole("button", { name: /Aguardando/i }));
    expect(signals).toHaveLength(1);
    expect(signals[0]?.aborted).toBe(false);

    // 2) Submete o formulário concorrentemente enquanto a 1ª requisição ainda está pendente
    fireEvent.change(screen.getByLabelText("Buscar"), {
      target: { value: "ThinkPad" },
    });
    const form = container.querySelector("form")!;
    fireEvent.submit(form);

    expect(signals).toHaveLength(2);
    expect(signals[0]?.aborted).toBe(true);
    expect(signals[1]?.aborted).toBe(false);

    // Drena microtasks de catch/finally da 1ª requisição abortada antes da 2ª resolver
    await act(async () => {
      deferredFirst.reject(
        new DOMException("The operation was aborted.", "AbortError"),
      );
      await Promise.resolve();
    });
    expect(screen.queryByRole("alert")).toBeNull();
    expect(screen.getByRole("status").textContent).toContain(
      "Atualizando listagem de equipamentos...",
    );

    // Resolve a segunda requisição
    deferredSecond.resolve(
      createJsonResponse(
        makeListResult({
          items: [makeAdminListItem({ protocolo: "ECO-2026-55555555" })],
        }),
        200,
      ),
    );

    await waitFor(() => {
      expect(screen.getAllByText("ECO-2026-55555555").length).toBeGreaterThan(0);
    });
    expect(screen.queryByRole("alert")).toBeNull();

    // 3) Inicia nova requisição e desmonta o componente -> aborta o controller ativo
    fireEvent.submit(form);
    expect(signals).toHaveLength(3);
    expect(signals[2]?.aborted).toBe(false);

    unmount();
    expect(signals[2]?.aborted).toBe(true);
  });

  it("sincroniza filtros e paginação na URL via history.replaceState", async () => {
    const replaceStateSpy = vi.spyOn(window.history, "replaceState");

    const page1Filtered = makeListResult({
      items: [makeAdminListItem({ id: "eq-1", protocolo: "ECO-2026-66666666" })],
      pagination: { page: 1, pageSize: 20, totalItems: 25, totalPages: 2 },
    });
    const page2Filtered = makeListResult({
      items: [makeAdminListItem({ id: "eq-2", protocolo: "ECO-2026-88888888" })],
      pagination: { page: 2, pageSize: 20, totalItems: 25, totalPages: 2 },
    });

    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(createJsonResponse(page1Filtered, 200))
      .mockResolvedValueOnce(createJsonResponse(page2Filtered, 200))
      .mockResolvedValueOnce(createJsonResponse(page1Filtered, 200))
      .mockResolvedValueOnce(createJsonResponse(makeListResult({ items: [] }), 200));
    vi.stubGlobal("fetch", fetchMock);

    render(
      <AdminDashboard
        initialData={makeListResult({
          items: [makeAdminListItem({ id: "eq-0" })],
        })}
        initialFilters={{ status: "", categoria: "", q: "" }}
      />,
    );

    fireEvent.change(screen.getByLabelText("Buscar"), {
      target: { value: "  Dell  " },
    });
    fireEvent.change(screen.getByLabelText("Status"), {
      target: { value: "RECEBIDO" },
    });
    fireEvent.change(screen.getByLabelText("Categoria"), {
      target: { value: "COMPUTADOR_NOTEBOOK" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Filtrar/i }));

    await waitFor(() => {
      expect(replaceStateSpy).toHaveBeenCalledWith(
        null,
        "",
        "/admin?status=RECEBIDO&categoria=COMPUTADOR_NOTEBOOK&q=Dell",
      );
    });

    // Avança para página 2
    fireEvent.click(screen.getByRole("button", { name: "Próxima" }));

    await waitFor(() => {
      expect(replaceStateSpy).toHaveBeenCalledWith(
        null,
        "",
        "/admin?page=2&status=RECEBIDO&categoria=COMPUTADOR_NOTEBOOK&q=Dell",
      );
    });

    // Link de detalhe preserva returnTo com os filtros e página ativos
    const manageLinks = screen.getAllByRole("link", { name: "Gerenciar" });
    expect(manageLinks[0]?.getAttribute("href")).toBe(
      `/admin/equipamentos/eq-2?returnTo=${encodeURIComponent(
        "/admin?page=2&status=RECEBIDO&categoria=COMPUTADOR_NOTEBOOK&q=Dell",
      )}`,
    );

    // Volta para página 1 via "Anterior"
    fireEvent.click(screen.getByRole("button", { name: "Anterior" }));
    await waitFor(() => {
      expect(replaceStateSpy).toHaveBeenCalledWith(
        null,
        "",
        "/admin?status=RECEBIDO&categoria=COMPUTADOR_NOTEBOOK&q=Dell",
      );
    });

    // Limpar filtros restaura /admin limpo e zera controles
    fireEvent.click(screen.getByRole("button", { name: "Limpar" }));
    await waitFor(() => {
      expect(replaceStateSpy).toHaveBeenLastCalledWith(null, "", "/admin");
      expect(screen.queryByRole("status")).toBeNull();
    });
    expect((screen.getByLabelText("Buscar") as HTMLInputElement).value).toBe("");
    expect((screen.getByLabelText("Status") as HTMLSelectElement).value).toBe("");
    expect((screen.getByLabelText("Categoria") as HTMLSelectElement).value).toBe("");
  });

  it("redireciona para /admin/login quando a API retorna HTTP 401", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(createJsonResponse({ error: { code: "UNAUTHORIZED" } }, 401));
    vi.stubGlobal("fetch", fetchMock);

    render(
      <AdminDashboard
        initialData={makeListResult({
          items: [makeAdminListItem()],
        })}
        initialFilters={{ status: "", categoria: "", q: "" }}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: /Aguardando/i }));

    await waitFor(() => {
      expect(mockRouter.push).toHaveBeenCalledWith("/admin/login");
      expect(mockRouter.refresh).toHaveBeenCalledTimes(1);
    });
    expect(screen.queryByRole("alert")).toBeNull();
  });
});
