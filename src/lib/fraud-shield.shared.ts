/**
 * Guatá Shield — regras puras (sem banco) para sinalização de risco.
 * Dados sensíveis viram hash SHA-256 irreversível; do cartão guardamos só BIN + últimos 4.
 */

export const FRAUD_REASONS = {
  cartao_terceiro: "Cartão de terceiro / cartão clonado",
  documento_falso: "Documento falso ou adulterado",
  chargeback: "Contestação / chargeback após a viagem",
  arrependimento_indevido: "Cancelamento indevido após embarque",
  identidade_divergente: "Comprador, passageiro e titular não batem",
  outro: "Outro comportamento suspeito",
} as const;

export type FraudReason = keyof typeof FRAUD_REASONS;

export function onlyDigits(v: string | null | undefined): string {
  return (v ?? "").replace(/\D/g, "");
}

/** Telefone brasileiro sem DDI e sem o 9º dígito, para pegar a mesma linha escrita de jeitos diferentes. */
export function normalizePhone(v: string): string {
  let d = onlyDigits(v);
  if (d.startsWith("55") && d.length >= 12) d = d.slice(2);
  if (d.length === 11 && d[2] === "9") d = d.slice(0, 2) + d.slice(3);
  return d;
}

export function isValidCpf(v: string): boolean {
  const d = onlyDigits(v);
  if (d.length !== 11 || /^(\d)\1{10}$/.test(d)) return false;
  const calc = (len: number) => {
    let s = 0;
    for (let i = 0; i < len; i++) s += Number(d[i]) * (len + 1 - i);
    const r = (s * 10) % 11;
    return r === 10 ? 0 : r;
  };
  return calc(9) === Number(d[9]) && calc(10) === Number(d[10]);
}

export function isLuhnValid(v: string): boolean {
  const d = onlyDigits(v);
  if (d.length < 13 || d.length > 19) return false;
  let sum = 0;
  for (let i = 0; i < d.length; i++) {
    let n = Number(d[d.length - 1 - i]);
    if (i % 2 === 1) {
      n *= 2;
      if (n > 9) n -= 9;
    }
    sum += n;
  }
  return sum % 10 === 0;
}

/** Ex.: 4111111111111234 → "411111•• •••• 1234". Nunca devolve o número inteiro. */
export function maskCard(v: string): string | null {
  const d = onlyDigits(v);
  if (d.length < 13 || d.length > 19) return null;
  return `${d.slice(0, 6)}•• •••• ${d.slice(-4)}`;
}

export async function sha256Hex(value: string): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export async function hashIdentifier(
  kind: "phone" | "cpf" | "card" | "doc",
  raw: string | null | undefined,
): Promise<string | null> {
  const v =
    kind === "phone"
      ? normalizePhone(raw ?? "")
      : kind === "doc"
        ? (raw ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "")
        : onlyDigits(raw);
  if (v.length < 5) return null;
  return sha256Hex(`guata-shield:${kind}:${v}`);
}

/** CPFs e cartões válidos digitados pelo cliente numa mensagem. */
export function extractIdentifiers(text: string): { cpfs: string[]; cards: string[] } {
  const cpfs = new Set<string>();
  const cards = new Set<string>();
  for (const m of text.match(/\d{3}\.?\d{3}\.?\d{3}-?\d{2}/g) ?? []) {
    if (isValidCpf(m)) cpfs.add(onlyDigits(m));
  }
  for (const m of text.match(/\d(?:[ -]?\d){12,18}/g) ?? []) {
    if (isLuhnValid(m)) cards.add(onlyDigits(m));
  }
  return { cpfs: [...cpfs], cards: [...cards] };
}
