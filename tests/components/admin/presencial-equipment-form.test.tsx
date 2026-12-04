// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PresencialEquipmentForm } from "@/components/admin/presencial-equipment-form";
import {
  createDeferred,
  createJsonResponse,
  makeAdminDetail,
  mockRouter,
  resetMockRouter,
} from "./admin-ui-helpers";

vi.mock("next/navigation", () => ({
  useRouter: () => mockRouter,
}));

describe("PresencialEquipmentForm", () => {
  beforeEach(() => {
    resetMockRouter();
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("valida campos obrigatórios e opcionais inválidos expondo aria-invalid e aria-describedby sem enviar requisição", () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    render(<PresencialEquipmentForm />);

    // Preenche campos opcionais com valores inválidos para validar também o mapeamento opcional
    fireEvent.change(screen.getByLabelText("Nome do doador"), {
      target: { value: "A" },
    });
    fireEvent.change(screen.getByLabelText("Telefone / WhatsApp"), {
      target: { value: "123" },
    });
    fireEvent.change(screen.getByLabelText("E-mail"), {
      target: { value: "email-invalido" },
    });
    fireEvent.change(screen.getByLabelText("Bairro ou região"), {
      target: { value: "X" },
    });
    fireEvent.change(screen.getByLabelText(/Observação interna/i), {
      target: { value: "a".repeat(1001) },
    });

    fireEvent.click(
      screen.getByRole("button", { name: "Registrar recebimento presencial" }),
    );

    expect(fetchMock).not.toHaveBeenCalled();
    expect(screen.getByRole("alert").textContent).toContain(
      "Revise os campos destacados antes de concluir o registro presencial.",
    );

    const assertions: Array<[string, string]> = [
      ["Nome do doador", "presencial-doadorNome-error"],
      ["Telefone / WhatsApp", "presencial-doadorTelefone-error"],
      ["E-mail", "presencial-doadorEmail-error"],
      ["Bairro ou região", "presencial-doadorBairro-error"],
      ["Categoria *", "presencial-categoria-error"],
      ["Condição de funcionamento *", "presencial-condicao-error"],
      ["Estado de conservação *", "presencial-conservacao-error"],
      ["Descrição breve *", "presencial-descricao-error"],
    ];

    for (const [label, errorId] of assertions) {
      const control = screen.getByLabelText(label);
      expect(control.getAttribute("aria-invalid")).toBe("true");
      expect(control.getAttribute("aria-describedby")).toBe(errorId);
      expect(document.getElementById(errorId)?.textContent).toBeTruthy();
    }

    // Campo com hint preserva hint + error em aria-describedby
    const obsInterna = screen.getByLabelText(/Observação interna/i);
    expect(obsInterna.getAttribute("aria-invalid")).toBe("true");
    expect(obsInterna.getAttribute("aria-describedby")).toBe(
      "presencial-observacaoInterna-hint presencial-observacaoInterna-error",
    );

    // Corrigir um campo remove o erro e restaura aria-invalid="false"
    const categoriaSelect = screen.getByLabelText("Categoria *");
    fireEvent.change(categoriaSelect, {
      target: { value: "COMPUTADOR_NOTEBOOK" },
    });
    expect(categoriaSelect.getAttribute("aria-invalid")).toBe("false");
    expect(categoriaSelect.getAttribute("aria-describedby")).toBeNull();
    expect(document.getElementById("presencial-categoria-error")).toBeNull();
  });

  it("permite submissão presencial anônima sem dados do doador, foca título de confirmação e reseta para novo cadastro", async () => {
    const deferred = createDeferred<Response>();
    const fetchMock = vi.fn().mockReturnValue(deferred.promise);
    vi.stubGlobal("fetch", fetchMock);

    const { container } = render(<PresencialEquipmentForm />);

    fireEvent.change(screen.getByLabelText("Categoria *"), {
      target: { value: "MONITOR_TV" },
    });
    fireEvent.change(screen.getByLabelText("Condição de funcionamento *"), {
      target: { value: "NAO_LIGA_DEFEITO" },
    });
    fireEvent.change(screen.getByLabelText("Estado de conservação *"), {
      target: { value: "REGULAR" },
    });
    fireEvent.change(screen.getByLabelText("Descrição breve *"), {
      target: { value: "Monitor entregue no balcão sem cabo de força." },
    });

    const form = container.querySelector("form")!;
    fireEvent.submit(form);

    // Estado loading bloqueia botão e duplo submit
    const loadingBtn = screen.getByRole("button", {
      name: "Registrando recebimento...",
    });
    expect((loadingBtn as HTMLButtonElement).disabled).toBe(true);
    fireEvent.submit(form);
    expect(fetchMock).toHaveBeenCalledTimes(1);

    expect(fetchMock).toHaveBeenCalledWith(
      "/api/admin/equipamentos",
      expect.objectContaining({
        method: "POST",
        cache: "no-store",
        body: JSON.stringify({
          doadorNome: null,
          doadorTelefone: null,
          doadorEmail: null,
          doadorBairro: null,
          categoria: "MONITOR_TV",
          marca: null,
          modelo: null,
          condicaoFuncionamento: "NAO_LIGA_DEFEITO",
          estadoConservacao: "REGULAR",
          descricao: "Monitor entregue no balcão sem cabo de força.",
          observacaoPublica: null,
          observacaoInterna: null,
        }),
      }),
    );

    const createdEquipment = makeAdminDetail({
      id: "eq-presencial-1",
      protocolo: "ECO-2026-98765432",
      origem: "PRESENCIAL",
      origemLabel: "Presencial",
      status: "RECEBIDO",
      statusLabel: "Recebido fisicamente",
      doadorNome: null,
      doadorTelefone: null,
      doadorEmail: null,
      doadorBairro: null,
    });

    deferred.resolve(createJsonResponse({ equipment: createdEquipment }, 201));

    await waitFor(() => {
      expect(screen.getByRole("status")).toBeTruthy();
    });

    const confirmationHeading = screen.getByRole("heading", {
      name: "Recebimento presencial registrado",
    });
    expect(document.activeElement).toBe(confirmationHeading);
    expect(screen.getByText("ECO-2026-98765432")).toBeTruthy();
    expect(screen.getByText("Origem: Presencial")).toBeTruthy();
    expect(
      screen
        .getByRole("link", { name: "Gerenciar este equipamento" })
        .getAttribute("href"),
    ).toBe("/admin/equipamentos/eq-presencial-1");

    // Reset para novo cadastro limpa o formulário
    fireEvent.click(
      screen.getByRole("button", { name: "Registrar outro recebimento" }),
    );

    expect(
      (screen.getByLabelText("Categoria *") as HTMLSelectElement).value,
    ).toBe("");
    expect(
      (screen.getByLabelText("Descrição breve *") as HTMLTextAreaElement).value,
    ).toBe("");
    expect(screen.queryByText("ECO-2026-98765432")).toBeNull();
  });

  it("redireciona para /admin/login em HTTP 401 e mapeia erros de campo retornados pelo servidor", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        createJsonResponse(
          {
            error: {
              message: "Verifique os campos informados.",
              fieldErrors: {
                descricao: ["Descrição recusada pelo servidor."],
              },
            },
          },
          400,
        ),
      )
      .mockResolvedValueOnce(
        createJsonResponse({ error: { code: "UNAUTHORIZED" } }, 401),
      )
      .mockRejectedValueOnce(new Error("Network error"));
    vi.stubGlobal("fetch", fetchMock);

    render(<PresencialEquipmentForm />);

    fireEvent.change(screen.getByLabelText("Categoria *"), {
      target: { value: "OUTRO" },
    });
    fireEvent.change(screen.getByLabelText("Condição de funcionamento *"), {
      target: { value: "NAO_SEI_INFORMAR" },
    });
    fireEvent.change(screen.getByLabelText("Estado de conservação *"), {
      target: { value: "BOM" },
    });
    fireEvent.change(screen.getByLabelText("Descrição breve *"), {
      target: { value: "Equipamento entregue presencialmente na recepção." },
    });

    // 1) Erro 400 do servidor com fieldErrors
    fireEvent.click(
      screen.getByRole("button", { name: "Registrar recebimento presencial" }),
    );

    await waitFor(() => {
      expect(screen.getByRole("alert").textContent).toContain(
        "Verifique os campos informados.",
      );
    });
    const descField = screen.getByLabelText("Descrição breve *");
    expect(descField.getAttribute("aria-invalid")).toBe("true");
    expect(descField.getAttribute("aria-describedby")).toBe(
      "presencial-descricao-error",
    );
    expect(
      document.getElementById("presencial-descricao-error")?.textContent,
    ).toContain("Descrição recusada pelo servidor.");

    // 2) HTTP 401 redireciona para login
    fireEvent.click(
      screen.getByRole("button", { name: "Registrar recebimento presencial" }),
    );

    await waitFor(() => {
      expect(mockRouter.push).toHaveBeenCalledWith("/admin/login");
      expect(mockRouter.refresh).toHaveBeenCalledTimes(1);
    });

    // 3) Erro de rede exibe alerta mantendo dados preenchidos
    fireEvent.click(
      screen.getByRole("button", { name: "Registrar recebimento presencial" }),
    );
    await waitFor(() => {
      expect(screen.getByRole("alert").textContent).toContain(
        "Erro de conexão ao registrar recebimento presencial",
      );
    });
    expect(
      (screen.getByLabelText("Descrição breve *") as HTMLTextAreaElement).value,
    ).toBe("Equipamento entregue presencialmente na recepção.");
  });
});
