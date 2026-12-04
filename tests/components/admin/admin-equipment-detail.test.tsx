// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AdminEquipmentDetail } from "@/components/admin/admin-equipment-detail";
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

describe("AdminEquipmentDetail", () => {
  beforeEach(() => {
    resetMockRouter();
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("exibe exclusivamente os status permitidos em allowedNextStatuses", () => {
    const equipment = makeAdminDetail({
      status: "AGUARDANDO_AVALIACAO",
      allowedNextStatuses: ["EM_ANALISE", "RECEBIDO", "CANCELADO"],
    });

    render(
      <AdminEquipmentDetail
        initialEquipment={equipment}
        backHref="/admin?status=AGUARDANDO_AVALIACAO"
      />,
    );

    expect(
      screen
        .getByRole("link", { name: /Voltar para a listagem administrativa/i })
        .getAttribute("href"),
    ).toBe("/admin?status=AGUARDANDO_AVALIACAO");

    const select = screen.getByLabelText(
      /Próximo status permitido/i,
    ) as HTMLSelectElement;
    const optionValues = Array.from(select.options).map((opt) => opt.value);

    expect(optionValues).toEqual(["EM_ANALISE", "RECEBIDO", "CANCELADO"]);
    expect(optionValues).not.toContain("APROVADO_REAPROVEITAMENTO");
    expect(optionValues).not.toContain("ENCAMINHADO_DOACAO");
    expect(optionValues).not.toContain("ENCAMINHADO_RECICLAGEM");

    // Ao selecionar RECEBIDO, exibe orientação de posse física
    fireEvent.change(select, { target: { value: "RECEBIDO" } });
    expect(
      screen.getByText(/registrará a data\/hora da posse física/i),
    ).toBeTruthy();

    // Em RECEBIDO, permite apenas APROVADO_REAPROVEITAMENTO e ENCAMINHADO_RECICLAGEM
    cleanup();
    render(
      <AdminEquipmentDetail
        initialEquipment={makeAdminDetail({
          status: "RECEBIDO",
          allowedNextStatuses: [
            "APROVADO_REAPROVEITAMENTO",
            "ENCAMINHADO_RECICLAGEM",
          ],
        })}
      />,
    );

    const receivedSelect = screen.getByLabelText(
      /Próximo status permitido/i,
    ) as HTMLSelectElement;
    expect(Array.from(receivedSelect.options).map((o) => o.value)).toEqual([
      "APROVADO_REAPROVEITAMENTO",
      "ENCAMINHADO_RECICLAGEM",
    ]);
  });

  it("bloqueia o formulário de transição quando isTerminal=true", () => {
    const terminalEquipment = makeAdminDetail({
      status: "ENCAMINHADO_DOACAO",
      isTerminal: true,
      allowedNextStatuses: [],
    });

    render(<AdminEquipmentDetail initialEquipment={terminalEquipment} />);

    expect(screen.queryByLabelText(/Próximo status permitido/i)).toBeNull();
    expect(
      screen.queryByRole("button", { name: "Salvar atualização" }),
    ).toBeNull();
    expect(
      screen.getByText(/estados finais são imutáveis e não permitem novas transições/i),
    ).toBeTruthy();
  });

  it("exige checkbox de confirmação e justificativa >= 10 caracteres ao mover para estado terminal", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      createJsonResponse(
        {
          equipment: makeAdminDetail({
            status: "CANCELADO",
            isTerminal: true,
            allowedNextStatuses: [],
          }),
        },
        200,
      ),
    );
    vi.stubGlobal("fetch", fetchMock);

    render(
      <AdminEquipmentDetail
        initialEquipment={makeAdminDetail({
          id: "eq-terminal-check",
          status: "EM_ANALISE",
          allowedNextStatuses: ["RECEBIDO", "CANCELADO"],
        })}
      />,
    );

    // Seleciona estado terminal CANCELADO
    fireEvent.change(screen.getByLabelText(/Próximo status permitido/i), {
      target: { value: "CANCELADO" },
    });

    const checkbox = screen.getByRole("checkbox", {
      name: /Confirmo que esta movimentação/i,
    }) as HTMLInputElement;
    expect(checkbox.checked).toBe(false);

    // 1) Tentar salvar sem marcar o checkbox -> bloqueia sem fetch
    fireEvent.click(screen.getByRole("button", { name: "Salvar atualização" }));
    expect(screen.getByRole("alert").textContent).toContain(
      "Marque a caixa de confirmação explícita",
    );
    expect(fetchMock).not.toHaveBeenCalled();

    // 2) Marcar checkbox mas informar justificativa curta (< 10 chars) -> bloqueia sem fetch
    fireEvent.click(checkbox);
    expect(checkbox.checked).toBe(true);

    fireEvent.change(screen.getByLabelText(/Observação interna/i), {
      target: { value: "Desistiu" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Salvar atualização" }));

    expect(screen.getByRole("alert").textContent).toContain("10 caracteres");
    expect(fetchMock).not.toHaveBeenCalled();

    // 3) Justificativa >= 10 chars + checkbox marcado -> envia PATCH e passa para estado terminal bloqueado
    fireEvent.change(screen.getByLabelText(/Observação interna/i), {
      target: { value: "Doador informou que já repassou o equipamento." },
    });
    fireEvent.click(screen.getByRole("button", { name: "Salvar atualização" }));

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        "/api/admin/equipamentos/eq-terminal-check/status",
        expect.objectContaining({
          method: "PATCH",
          cache: "no-store",
          body: JSON.stringify({
            novoStatus: "CANCELADO",
            observacaoInterna: "Doador informou que já repassou o equipamento.",
            observacaoPublica: null,
          }),
        }),
      );
    });

    await waitFor(() => {
      const statusRegions = screen.getAllByRole("status");
      expect(
        statusRegions.some((node) =>
          node.textContent?.includes("Cancelado / não concluído"),
        ),
      ).toBe(true);
    });
    expect(screen.queryByLabelText(/Próximo status permitido/i)).toBeNull();

    // Também aceita observacaoPublica >= 10 chars sem observacaoInterna em destinação final
    cleanup();
    const publicReasonFetch = vi.fn().mockResolvedValue(
      createJsonResponse(
        {
          equipment: makeAdminDetail({
            status: "ENCAMINHADO_DOACAO",
            isTerminal: true,
            allowedNextStatuses: [],
          }),
        },
        200,
      ),
    );
    vi.stubGlobal("fetch", publicReasonFetch);

    render(
      <AdminEquipmentDetail
        initialEquipment={makeAdminDetail({
          id: "eq-public-reason",
          status: "APROVADO_REAPROVEITAMENTO",
          allowedNextStatuses: ["ENCAMINHADO_DOACAO", "ENCAMINHADO_RECICLAGEM"],
        })}
      />,
    );

    // Trocar o select desmarca confirmação anterior
    fireEvent.click(
      screen.getByRole("checkbox", { name: /Confirmo que esta movimentação/i }),
    );
    fireEvent.change(screen.getByLabelText(/Próximo status permitido/i), {
      target: { value: "ENCAMINHADO_RECICLAGEM" },
    });
    expect(
      (
        screen.getByRole("checkbox", {
          name: /Confirmo que esta movimentação/i,
        }) as HTMLInputElement
      ).checked,
    ).toBe(false);

    fireEvent.change(screen.getByLabelText(/Próximo status permitido/i), {
      target: { value: "ENCAMINHADO_DOACAO" },
    });
    fireEvent.click(
      screen.getByRole("checkbox", { name: /Confirmo que esta movimentação/i }),
    );
    fireEvent.change(screen.getByLabelText(/Mensagem pública para o doador/i), {
      target: { value: "Encaminhado para projeto educacional parceiro." },
    });
    fireEvent.click(screen.getByRole("button", { name: "Salvar atualização" }));

    await waitFor(() => {
      expect(publicReasonFetch).toHaveBeenCalledTimes(1);
    });
  });

  it("exibe estado loading sem duplo submit em transição não-terminal e limpa observações após sucesso", async () => {
    const deferred = createDeferred<Response>();
    const fetchMock = vi.fn().mockReturnValue(deferred.promise);
    vi.stubGlobal("fetch", fetchMock);

    const { container } = render(
      <AdminEquipmentDetail
        initialEquipment={makeAdminDetail({
          id: "eq-non-terminal",
          status: "AGUARDANDO_AVALIACAO",
          allowedNextStatuses: ["EM_ANALISE", "RECEBIDO", "CANCELADO"],
        })}
      />,
    );

    const internalTextarea = screen.getByLabelText(
      /Observação interna/i,
    ) as HTMLTextAreaElement;
    const publicTextarea = screen.getByLabelText(
      /Mensagem pública para o doador/i,
    ) as HTMLTextAreaElement;

    fireEvent.change(internalTextarea, {
      target: { value: "Contato agendado para quinta." },
    });
    fireEvent.change(publicTextarea, {
      target: { value: "Equipe entrou em contato." },
    });

    const form = container.querySelector("form")!;
    fireEvent.submit(form);

    const loadingBtn = screen.getByRole("button", {
      name: "Salvando movimentação...",
    });
    expect((loadingBtn as HTMLButtonElement).disabled).toBe(true);
    fireEvent.submit(form);
    expect(fetchMock).toHaveBeenCalledTimes(1);

    deferred.resolve(
      createJsonResponse(
        {
          equipment: makeAdminDetail({
            id: "eq-non-terminal",
            status: "EM_ANALISE",
            allowedNextStatuses: ["RECEBIDO", "CANCELADO"],
          }),
        },
        200,
      ),
    );

    await waitFor(() => {
      expect(
        (screen.getByLabelText(/Próximo status permitido/i) as HTMLSelectElement)
          .value,
      ).toBe("RECEBIDO");
    });
    expect(internalTextarea.value).toBe("");
    expect(publicTextarea.value).toBe("");
  });

  it("preserva o texto digitado nas observações quando ocorre erro recuperável no servidor ou na rede", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        createJsonResponse(
          { error: { message: "Erro temporário ao salvar transição." } },
          500,
        ),
      )
      .mockRejectedValueOnce(new Error("Offline"));
    vi.stubGlobal("fetch", fetchMock);

    render(
      <AdminEquipmentDetail
        initialEquipment={makeAdminDetail({
          id: "eq-preserve",
          status: "AGUARDANDO_AVALIACAO",
          allowedNextStatuses: ["EM_ANALISE", "RECEBIDO", "CANCELADO"],
        })}
      />,
    );

    const internalTextarea = screen.getByLabelText(
      /Observação interna/i,
    ) as HTMLTextAreaElement;
    const publicTextarea = screen.getByLabelText(
      /Mensagem pública para o doador/i,
    ) as HTMLTextAreaElement;

    fireEvent.change(internalTextarea, {
      target: { value: "Contato realizado com sucesso para retirada." },
    });
    fireEvent.change(publicTextarea, {
      target: { value: "Entramos em contato para combinar a entrega." },
    });

    // 1) Erro HTTP 500
    fireEvent.click(screen.getByRole("button", { name: "Salvar atualização" }));

    await waitFor(() => {
      expect(screen.getByRole("alert").textContent).toContain(
        "Erro temporário ao salvar transição.",
      );
    });
    expect(internalTextarea.value).toBe(
      "Contato realizado com sucesso para retirada.",
    );
    expect(publicTextarea.value).toBe(
      "Entramos em contato para combinar a entrega.",
    );

    // 2) Erro de rede
    fireEvent.click(screen.getByRole("button", { name: "Salvar atualização" }));

    await waitFor(() => {
      expect(screen.getByRole("alert").textContent).toContain(
        "Erro de conexão ao salvar a transição de status",
      );
    });
    expect(internalTextarea.value).toBe(
      "Contato realizado com sucesso para retirada.",
    );
    expect(publicTextarea.value).toBe(
      "Entramos em contato para combinar a entrega.",
    );
  });

  it("redireciona para /admin/login quando PATCH retorna HTTP 401", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(createJsonResponse({ error: { code: "UNAUTHORIZED" } }, 401));
    vi.stubGlobal("fetch", fetchMock);

    render(
      <AdminEquipmentDetail
        initialEquipment={makeAdminDetail({
          id: "eq-unauth",
          status: "AGUARDANDO_AVALIACAO",
          allowedNextStatuses: ["EM_ANALISE", "RECEBIDO", "CANCELADO"],
        })}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Salvar atualização" }));

    await waitFor(() => {
      expect(mockRouter.push).toHaveBeenCalledWith("/admin/login");
      expect(mockRouter.refresh).toHaveBeenCalledTimes(1);
    });
    expect(screen.queryByRole("alert")).toBeNull();
  });
});
