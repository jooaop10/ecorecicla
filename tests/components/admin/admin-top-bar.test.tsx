// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AdminTopBar } from "@/components/admin/admin-top-bar";
import {
  createDeferred,
  createJsonResponse,
  mockRouter,
  resetMockRouter,
} from "./admin-ui-helpers";

vi.mock("next/navigation", () => ({
  useRouter: () => mockRouter,
}));

const OPERATOR = {
  id: "op-1",
  nome: "Carlos Operador",
  email: "carlos@maosdeajudar.org.br",
};

describe("AdminTopBar", () => {
  beforeEach(() => {
    resetMockRouter();
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("exibe identificação do operador e links contextuais conforme activePath", () => {
    const { rerender } = render(
      <AdminTopBar
        operator={OPERATOR}
        partnerName="Projeto Mãos de Ajudar"
        activePath="dashboard"
      />,
    );

    expect(
      screen.getByText("Área administrativa · Projeto Mãos de Ajudar"),
    ).toBeTruthy();
    expect(screen.getByText("Carlos Operador")).toBeTruthy();
    expect(screen.getByText("(carlos@maosdeajudar.org.br)")).toBeTruthy();
    expect(screen.queryByRole("link", { name: "Painel de equipamentos" })).toBeNull();
    expect(
      screen
        .getByRole("link", { name: /Registrar recebimento presencial/i })
        .getAttribute("href"),
    ).toBe("/admin/equipamentos/novo");

    rerender(
      <AdminTopBar
        operator={OPERATOR}
        partnerName="Projeto Mãos de Ajudar"
        activePath="new"
      />,
    );
    expect(
      screen
        .getByRole("link", { name: "Painel de equipamentos" })
        .getAttribute("href"),
    ).toBe("/admin");
    expect(
      screen.queryByRole("link", { name: /Registrar recebimento presencial/i }),
    ).toBeNull();

    rerender(
      <AdminTopBar
        operator={OPERATOR}
        partnerName="Projeto Mãos de Ajudar"
        activePath="detail"
      />,
    );
    expect(screen.getByRole("link", { name: "Painel de equipamentos" })).toBeTruthy();
    expect(
      screen.getByRole("link", { name: /Registrar recebimento presencial/i }),
    ).toBeTruthy();
  });

  it("mantém o operador na página com role=alert em falha HTTP ou de rede no logout (sem redirecionar silenciosamente)", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(createJsonResponse({ error: "fail" }, 500))
      .mockRejectedValueOnce(new Error("Network error"))
      .mockResolvedValueOnce(createJsonResponse({ ok: true }, 200));
    vi.stubGlobal("fetch", fetchMock);

    render(
      <AdminTopBar
        operator={OPERATOR}
        partnerName="Projeto Mãos de Ajudar"
      />,
    );

    // 1) Falha HTTP 500
    fireEvent.click(screen.getByRole("button", { name: "Sair" }));

    await waitFor(() => {
      expect(screen.getByRole("alert").textContent).toContain(
        "Não foi possível encerrar a sessão. Tente novamente.",
      );
    });
    expect(mockRouter.push).not.toHaveBeenCalled();
    expect(mockRouter.refresh).not.toHaveBeenCalled();
    expect(
      (screen.getByRole("button", { name: "Sair" }) as HTMLButtonElement).disabled,
    ).toBe(false);

    // 2) Falha de rede
    fireEvent.click(screen.getByRole("button", { name: "Sair" }));

    await waitFor(() => {
      expect(screen.getByRole("alert").textContent).toContain(
        "Erro de conexão ao encerrar a sessão. Tente novamente.",
      );
    });
    expect(mockRouter.push).not.toHaveBeenCalled();
    expect(mockRouter.refresh).not.toHaveBeenCalled();
    expect(
      (screen.getByRole("button", { name: "Sair" }) as HTMLButtonElement).disabled,
    ).toBe(false);

    // 3) Nova tentativa com sucesso limpa alerta e redireciona
    fireEvent.click(screen.getByRole("button", { name: "Sair" }));

    await waitFor(() => {
      expect(mockRouter.push).toHaveBeenCalledWith("/admin/login");
      expect(mockRouter.refresh).toHaveBeenCalledTimes(1);
    });
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("exibe estado loading ('Saindo...') sem duplo clique e redireciona para /admin/login no sucesso", async () => {
    const deferred = createDeferred<Response>();
    const fetchMock = vi.fn().mockReturnValue(deferred.promise);
    vi.stubGlobal("fetch", fetchMock);

    render(
      <AdminTopBar
        operator={OPERATOR}
        partnerName="Projeto Mãos de Ajudar"
      />,
    );

    const logoutButton = screen.getByRole("button", { name: "Sair" });
    fireEvent.click(logoutButton);

    const loadingButton = screen.getByRole("button", { name: "Saindo..." });
    expect((loadingButton as HTMLButtonElement).disabled).toBe(true);

    // Segundo clique enquanto está saindo é ignorado
    fireEvent.click(loadingButton);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/auth/logout",
      expect.objectContaining({
        method: "POST",
        cache: "no-store",
      }),
    );

    deferred.resolve(createJsonResponse({ ok: true }, 200));

    await waitFor(() => {
      expect(mockRouter.push).toHaveBeenCalledWith("/admin/login");
      expect(mockRouter.refresh).toHaveBeenCalledTimes(1);
    });
    expect(screen.queryByRole("alert")).toBeNull();
  });
});
