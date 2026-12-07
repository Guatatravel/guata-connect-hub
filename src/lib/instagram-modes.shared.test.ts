import { describe, expect, test } from "bun:test";
import { shouldTriggerComment } from "./instagram-modes.shared";

describe("shouldTriggerComment", () => {
  test("palavras-chave: só responde quem cita a palavra", () => {
    expect(shouldTriggerComment("Quero saber o valor", ["valor"], "keywords")).toBe(true);
    expect(shouldTriggerComment("Lindo lugar?", ["valor"], "keywords")).toBe(false);
  });
  test("palavras-chave + perguntas: responde perguntas também", () => {
    expect(shouldTriggerComment("Lindo lugar?", ["valor"], "keywords_questions")).toBe(true);
  });
  test("todos: responde qualquer comentário não vazio", () => {
    expect(shouldTriggerComment("Que lindo", [], "all")).toBe(true);
    expect(shouldTriggerComment("  ", [], "all")).toBe(false);
  });
});
