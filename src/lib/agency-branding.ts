/** Nome comercial único em mensagens ao cliente. */
export const AGENCY_COMMERCIAL_NAME = "Guatá";
export function normalizeAgencyNameInText(text: string): string {
  return text.replace(/\bGuat[aá]\s+Viagens(?:\s+e\s+Turismo)?/gi, AGENCY_COMMERCIAL_NAME);
}
