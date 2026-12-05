import { describe, expect, test } from "bun:test";
import { leadStage, mergeLead, parseModelJson, whatsappCtaUrl } from "./site-chat.shared";

describe("site chat", () => {
  test("só fica pronto para cotação com destino, datas e pessoas", () => {
    expect(leadStage(mergeLead(undefined, { destino: "Bonito" }))).toBe("qualificando");
    expect(leadStage(mergeLead(undefined, { destino: "Bonito", datas: "julho" }))).toBe("qualificando");
    expect(leadStage(mergeLead(undefined, { destino: "Bonito", datas: "julho", pessoas: "2 adultos" }))).toBe(
      "pronto_para_cotacao",
    );
  });
  test("lead anterior é mantido quando a IA não repete o campo", () => {
    const l = mergeLead({ destino: "Bonito" }, { datas: "julho", destino: null });
    expect(l.destino).toBe("Bonito");
    expect(l.datas).toBe("julho");
  });
  test("link do WhatsApp leva o resumo da viagem", () => {
    const url = whatsappCtaUrl("+55 (67) 99999-0000", mergeLead(undefined, { destino: "Bonito" }));
    expect(url?.startsWith("https://wa.me/5567999990000?text=")).toBe(true);
    expect(decodeURIComponent(url!)).toContain("Destino: Bonito");
  });
  test("lê JSON com cercas", () => {
    expect(parseModelJson('```json\n{"reply":"Oi!","lead":{"destino":"Bonito"}}\n```').lead?.destino).toBe("Bonito");
    expect(parseModelJson("texto solto").reply).toBe("texto solto");
  });
});
