import { describe, expect, test } from "bun:test";
import { extractIdentifiers, isValidCpf } from "./fraud-shield.shared";

describe("Shield — identificação em texto", () => {
  test("CPF escrito com pontuação é reconhecido", () => {
    const r = extractIdentifiers("meu cpf é 529.982.247-25 ok?");
    expect(r.cpfs).toContain("52998224725");
    expect(isValidCpf("529.982.247-25")).toBe(true);
  });

  test("CPF inválido não entra", () => {
    const r = extractIdentifiers("cpf 111.111.111-11");
    expect(r.cpfs.length).toBe(0);
  });
});
