import { describe, expect, it } from "bun:test";
import { extractIdentifiers, hashIdentifier, isValidCpf, maskCard } from "./fraud-shield.shared";

describe("Guatá Shield", () => {
  it("cartão nunca fica inteiro: só início e fim", () => {
    const m = maskCard("4111 1111 1111 1234");
    expect(m).toBe("411111•• •••• 1234");
    expect(m).not.toContain("11111111");
  });
  it("mesmo telefone escrito de jeitos diferentes gera a mesma impressão", async () => {
    expect(await hashIdentifier("phone", "+55 (67) 99123-4567")).toBe(
      await hashIdentifier("phone", "67 9123-4567"),
    );
  });
  it("reconhece CPF e cartão válidos digitados na conversa", () => {
    const r = extractIdentifiers("meu cpf 529.982.247-25 cartão 4111 1111 1111 1111");
    expect(r.cpfs).toEqual(["52998224725"]);
    expect(r.cards).toEqual(["4111111111111111"]);
  });
  it("CPF inválido não entra", () => {
    expect(isValidCpf("111.111.111-11")).toBe(false);
  });
});
