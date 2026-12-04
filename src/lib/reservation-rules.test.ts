import { describe, expect, it } from "bun:test";
import {
  emissionNeedsReview,
  reservationDataRequest,
  reservationPromptRules,
} from "./reservation-rules";

describe("dados para reserva", () => {
  it("nacional pede nome igual ao documento, CPF, nascimento e e-mail", () => {
    const msg = reservationDataRequest();
    expect(msg).toContain("Nome completo igual consta no documento com foto");
    expect(msg).toContain("CPF:");
    expect(msg).toContain("Data de nascimento:");
    expect(msg).toContain("E-mail:");
  });

  it("internacional pede passaporte, validade e foto do passaporte", () => {
    const msg = reservationDataRequest(1, true);
    expect(msg).toContain("exatamente como consta no passaporte");
    expect(msg).toContain("Número do passaporte");
    expect(msg).toContain("Data de validade (vencimento) do passaporte");
    expect(msg).toContain("foto do passaporte");
    expect(msg).not.toContain("CPF");
  });

  it("com vários passageiros pede os dados de cada um", () => {
    expect(reservationDataRequest(3)).toContain("cada um dos 3 passageiros");
  });

  it("telefone da emissão continua sendo o da agência", () => {
    expect(reservationPromptRules("Guatá")).toContain("sempre o da Guatá");
  });
});

describe("revisão antes da emissão", () => {
  const now = new Date("2026-12-04T12:00:00Z");
  it("embarque em 3 dias vai para revisão humana", () => {
    expect(emissionNeedsReview(new Date("2026-12-07T12:00:00Z"), now)).toBe(true);
  });
  it("embarque em 10 dias segue normal", () => {
    expect(emissionNeedsReview(new Date("2026-12-14T12:00:00Z"), now)).toBe(false);
  });
  it("bot nunca emite nem acusa: transfere com a marca de validação", () => {
    const r = reservationPromptRules("Guatá");
    expect(r).toContain("NUNCA emite");
    expect(r).toContain("[[VALIDACAO_EMISSAO]]");
  });
});
