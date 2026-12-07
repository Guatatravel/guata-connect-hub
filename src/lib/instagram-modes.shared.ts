export const TRIGGER_MODES = ["keywords", "keywords_questions", "all"] as const;
export const PUBLIC_REPLY_MODES = ["fixed", "ai", "off"] as const;
export const DM_MODES = ["ai", "template", "off"] as const;
export type TriggerMode = (typeof TRIGGER_MODES)[number];
export type PublicReplyMode = (typeof PUBLIC_REPLY_MODES)[number];
export type DmMode = (typeof DM_MODES)[number];

export function asMode<T extends string>(list: readonly T[], value: unknown, fallback: T): T {
  return list.includes(value as T) ? (value as T) : fallback;
}

export function normalizeText(s: string): string {
  return s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

/** Decide se um comentário deve disparar a ponte Instagram → WhatsApp. */
export function shouldTriggerComment(text: string, keywords: string[], mode: TriggerMode): boolean {
  if (!text.trim()) return false;
  if (mode === "all") return true;
  const t = normalizeText(text);
  if (keywords.some((k) => k.trim() && t.includes(normalizeText(k.trim())))) return true;
  return mode === "keywords_questions" && t.includes("?");
}

export function fillName(template: string, username: string): string {
  return template.replaceAll("{nome}", username);
}
