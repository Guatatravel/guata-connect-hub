import { describe, expect, test } from "bun:test";
import { parseAiControlTags } from "./ai-control-tags.shared";

describe("parseAiControlTags", () => {
  test("remove VALIDACAO_EMISSAO e marca handoff de emissão", () => {
    const r = parseAiControlTags(
      "Perfeito! Dados recebidos. [[VALIDACAO_EMISSAO]]",
    );
    expect(r.emissionValidation).toBe(true);
    expect(r.body).toBe("Perfeito! Dados recebidos.");
    expect(r.body).not.toContain("VALIDACAO");
  });

  test("OFERTA_HUMANO continua funcionando", () => {
    const r = parseAiControlTags("Já deixo com o consultor. [[OFERTA_HUMANO]]");
    expect(r.offerHuman).toBe(true);
    expect(r.emissionValidation).toBe(false);
    expect(r.body).toBe("Já deixo com o consultor.");
  });
});
