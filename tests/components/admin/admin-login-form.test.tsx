// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AdminLoginForm } from "@/components/admin/admin-login-form";
import {
  createDeferred,
  createJsonResponse,
  mockRouter,
  resetMockRouter,
} from "./admin-ui-helpers";

vi.mock("next/navigation", () => ({
  useRouter: () => mockRouter,
}));

describe("AdminLoginForm", () => {
  beforeEach(() => {
    resetMockRouter();
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("valida campos vazios no cliente expondo role=alert, aria-invalid e aria-describedby sem disparar requisição", () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    render(<AdminLoginForm partnerName="Projeto Mãos de Ajudar" />);

    expect(screen.getByText("Projeto Mãos de Ajudar")).toBeTruthy();

    const emailInput = screen.getByLabelText("E-mail institucional");
    const passwordInput = screen.getByLabelText("Senha");
    expect(emailInput.getAttribute("aria-invalid")).toBe("false");
    expect(emailInput.getAttribute("aria-describedby")).toBeNull();

    // Envio com campos vazios / espaços em branco
    fireEvent.change(emailInput, { target: { value: "   " } });
    fireEvent.click(screen.getByRole("button", { name: "Entrar no painel" }));

    const alert = screen.getByRole("alert");
    expect(alert.id).toBe("login-error");
    expect(alert.textContent).toContain("Informe seu e-mail e senha de operador.");

    expect(emailInput.getAttribute("aria-invalid")).toBe("true");
    expect(emailInput.getAttribute("aria-describedby")).toBe("login-error");
    expect(passwordInput.getAttribute("aria-invalid")).toBe("true");
    expect(passwordInput.getAttribute("aria-describedby")).toBe("login-error");
    expect(fetchMock).not.toHaveBeenCalled();

    // Editar qualquer campo limpa o erro e os atributos ARIA de erro
    fireEvent.change(emailInput, { target: { value: "op@maosdeajudar.org.br" } });
    expect(screen.queryByRole("alert")).toBeNull();
    expect(emailInput.getAttribute("aria-invalid")).toBe("false");
    expect(emailInput.getAttribute("aria-describedby")).toBeNull();

    // Envio sem senha com e-mail preenchido também bloqueia no cliente
    fireEvent.click(screen.getByRole("button", { name: "Entrar no painel" }));
    expect(screen.getByRole("alert").textContent).toContain(
      "Informe seu e-mail e senha de operador.",
    );
    expect(fetchMock).not.toHaveBeenCalled();

    // Editar senha limpa o erro; enviar com e-mail vazio e senha preenchida também bloqueia
    fireEvent.change(passwordInput, { target: { value: "SenhaSegura!2026" } });
    expect(screen.queryByRole("alert")).toBeNull();

    fireEvent.change(emailInput, { target: { value: "   " } });
    fireEvent.click(screen.getByRole("button", { name: "Entrar no painel" }));
    expect(screen.getByRole("alert").textContent).toContain(
      "Informe seu e-mail e senha de operador.",
    );
    expect(emailInput.getAttribute("aria-invalid")).toBe("true");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("exibe estado loading ('Entrando...') e bloqueia duplo submit enquanto aguarda resposta", async () => {
    const deferred = createDeferred<Response>();
    const fetchMock = vi.fn().mockReturnValue(deferred.promise);
    vi.stubGlobal("fetch", fetchMock);

    const { container } = render(
      <AdminLoginForm partnerName="Projeto Mãos de Ajudar" />,
    );

    fireEvent.change(screen.getByLabelText("E-mail institucional"), {
      target: { value: "  carlos@maosdeajudar.org.br  " },
    });
    fireEvent.change(screen.getByLabelText("Senha"), {
      target: { value: "SenhaSegura!2026" },
    });

    const form = container.querySelector("form")!;
    fireEvent.submit(form);

    const loadingButton = screen.getByRole("button", { name: "Entrando..." });
    expect((loadingButton as HTMLButtonElement).disabled).toBe(true);

    // Tentativa concorrente de submit não deve disparar segundo POST
    fireEvent.submit(form);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/auth/login",
      expect.objectContaining({
        method: "POST",
        cache: "no-store",
        body: JSON.stringify({
          email: "carlos@maosdeajudar.org.br",
          senha: "SenhaSegura!2026",
        }),
      }),
    );

    deferred.resolve(createJsonResponse({ ok: true }, 200));

    await waitFor(() => {
      expect(mockRouter.push).toHaveBeenCalledWith("/admin");
      expect(mockRouter.refresh).toHaveBeenCalledTimes(1);
    });
  });

  it("exibe erro de credenciais inválidas (401), lockout (429) e falha de conexão sem redirecionar", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        createJsonResponse(
          { error: { message: "E-mail ou senha inválidos." } },
          401,
        ),
      )
      .mockResolvedValueOnce(
        createJsonResponse(
          {
            error: {
              message:
                "Muitas tentativas inválidas. Aguarde 15 minutos antes de tentar novamente.",
            },
          },
          429,
        ),
      )
      .mockResolvedValueOnce(new Response("Erro interno", { status: 500 }))
      .mockRejectedValueOnce(new Error("Network down"));
    vi.stubGlobal("fetch", fetchMock);

    render(<AdminLoginForm partnerName="Projeto Mãos de Ajudar" />);

    const emailInput = screen.getByLabelText("E-mail institucional");
    fireEvent.change(emailInput, {
      target: { value: "carlos@maosdeajudar.org.br" },
    });
    fireEvent.change(screen.getByLabelText("Senha"), {
      target: { value: "errada" },
    });

    // 1) Credenciais inválidas (401)
    fireEvent.click(screen.getByRole("button", { name: "Entrar no painel" }));

    await waitFor(() => {
      expect(screen.getByRole("alert").textContent).toContain(
        "E-mail ou senha inválidos.",
      );
    });
    expect(emailInput.getAttribute("aria-invalid")).toBe("true");
    expect(emailInput.getAttribute("aria-describedby")).toBe("login-error");
    expect(
      (screen.getByRole("button", { name: "Entrar no painel" }) as HTMLButtonElement)
        .disabled,
    ).toBe(false);
    expect(mockRouter.push).not.toHaveBeenCalled();

    // 2) Lockout temporário (429)
    fireEvent.click(screen.getByRole("button", { name: "Entrar no painel" }));

    await waitFor(() => {
      expect(screen.getByRole("alert").textContent).toContain(
        "Aguarde 15 minutos",
      );
    });
    expect(
      (screen.getByRole("button", { name: "Entrar no painel" }) as HTMLButtonElement)
        .disabled,
    ).toBe(false);
    expect(mockRouter.push).not.toHaveBeenCalled();

    // 3) Resposta 500 não-JSON usa mensagem fallback
    fireEvent.click(screen.getByRole("button", { name: "Entrar no painel" }));

    await waitFor(() => {
      expect(screen.getByRole("alert").textContent).toContain(
        "Não foi possível autenticar. Verifique suas credenciais.",
      );
    });

    // 4) Falha de conexão
    fireEvent.click(screen.getByRole("button", { name: "Entrar no painel" }));

    await waitFor(() => {
      expect(screen.getByRole("alert").textContent).toContain(
        "Erro de conexão ao realizar login",
      );
    });
    expect(
      (screen.getByRole("button", { name: "Entrar no painel" }) as HTMLButtonElement)
        .disabled,
    ).toBe(false);
    expect(mockRouter.push).not.toHaveBeenCalled();
  });

  it("redireciona para /admin e atualiza o roteador em login bem-sucedido", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(createJsonResponse({ ok: true }, 200));
    vi.stubGlobal("fetch", fetchMock);

    render(<AdminLoginForm partnerName="Projeto Mãos de Ajudar" />);

    fireEvent.change(screen.getByLabelText("E-mail institucional"), {
      target: { value: "ana@maosdeajudar.org.br" },
    });
    fireEvent.change(screen.getByLabelText("Senha"), {
      target: { value: "SenhaValida!2026" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Entrar no painel" }));

    await waitFor(() => {
      expect(mockRouter.push).toHaveBeenCalledWith("/admin");
      expect(mockRouter.refresh).toHaveBeenCalledTimes(1);
    });
    expect(screen.queryByRole("alert")).toBeNull();
  });
});
