import { describe, expect, it } from "vitest";
import {
  assertCanTransition,
  canTransition,
  EQUIPMENT_STATUS_LABELS,
  EQUIPMENT_STATUSES,
  getAllowedNextStatuses,
  isTerminalStatus,
  requiresReasonOnTransition,
  TERMINAL_STATUSES,
  VALID_STATUS_TRANSITIONS,
  type EquipmentStatus,
} from "@/domain/equipment-status";
import { InvalidStatusTransitionError } from "@/domain/errors";

describe("Máquina de estados de equipamentos", () => {
  it("define exatamente os 7 status oficiais com rótulos em PT-BR", () => {
    expect(EQUIPMENT_STATUSES).toHaveLength(7);
    for (const status of EQUIPMENT_STATUSES) {
      expect(EQUIPMENT_STATUS_LABELS[status]).toBeTruthy();
    }
  });

  it("valida exaustivamente toda a matriz 7x7 de transições", () => {
    for (const fromStatus of EQUIPMENT_STATUSES) {
      const expectedAllowed = VALID_STATUS_TRANSITIONS[fromStatus];

      for (const toStatus of EQUIPMENT_STATUSES) {
        const shouldBeAllowed = expectedAllowed.includes(toStatus);
        expect(canTransition(fromStatus, toStatus)).toBe(shouldBeAllowed);

        if (shouldBeAllowed) {
          expect(() => assertCanTransition(fromStatus, toStatus)).not.toThrow();
        } else {
          expect(() => assertCanTransition(fromStatus, toStatus)).toThrow(
            InvalidStatusTransitionError,
          );
        }
      }
    }
  });

  it("impede pular o recebimento físico (RECEBIDO) antes de aprovar, doar ou reciclar", () => {
    const prePhysicalStatuses: EquipmentStatus[] = [
      "AGUARDANDO_AVALIACAO",
      "EM_ANALISE",
    ];
    const postPhysicalStatuses: EquipmentStatus[] = [
      "APROVADO_REAPROVEITAMENTO",
      "ENCAMINHADO_DOACAO",
      "ENCAMINHADO_RECICLAGEM",
    ];

    for (const from of prePhysicalStatuses) {
      for (const to of postPhysicalStatuses) {
        expect(canTransition(from, to)).toBe(false);
        expect(() => assertCanTransition(from, to)).toThrow(
          InvalidStatusTransitionError,
        );
      }
    }
  });

  it("torna estados terminais completamente imutáveis", () => {
    expect(TERMINAL_STATUSES).toEqual([
      "ENCAMINHADO_DOACAO",
      "ENCAMINHADO_RECICLAGEM",
      "CANCELADO",
    ]);

    for (const terminal of TERMINAL_STATUSES) {
      expect(isTerminalStatus(terminal)).toBe(true);
      expect(requiresReasonOnTransition(terminal)).toBe(true);
      expect(getAllowedNextStatuses(terminal)).toEqual([]);

      for (const target of EQUIPMENT_STATUSES) {
        expect(canTransition(terminal, target)).toBe(false);
      }
    }
  });

  it("não exige motivo obrigatório para transições não terminais", () => {
    const nonTerminal: EquipmentStatus[] = [
      "AGUARDANDO_AVALIACAO",
      "EM_ANALISE",
      "RECEBIDO",
      "APROVADO_REAPROVEITAMENTO",
    ];

    for (const status of nonTerminal) {
      expect(isTerminalStatus(status)).toBe(false);
      expect(requiresReasonOnTransition(status)).toBe(false);
    }
  });
});
