/** Regras do Guatá do site — client-safe e testáveis. */
export interface SiteLead {
  origem: string | null;
  destino: string | null;
  datas: string | null;
  pessoas: string | null;
  interesse: string | null;
}

export type SiteLeadStage = "informacional" | "qualificando" | "pronto_para_cotacao";

export function emptyLead(): SiteLead {
  return { origem: null, destino: null, datas: null, pessoas: null, interesse: null };
}

function clean(v: unknown): string | null {
  if (typeof v !== "string") return null;
  const s = v.trim().slice(0, 120);
  return s && !/^(null|n\/a|-|desconhecido)$/i.test(s) ? s : null;
}

/** Junta o lead anterior com o que a IA extraiu agora (novo valor vence). */
export function mergeLead(prev: Partial<SiteLead> | undefined, next: Record<string, unknown> | undefined): SiteLead {
  const base = { ...emptyLead(), ...(prev ?? {}) };
  const out = { ...base };
  for (const k of Object.keys(base) as (keyof SiteLead)[]) {
    const v = clean(next?.[k]);
    if (v) out[k] = v;
    else out[k] = clean(base[k]);
  }
  return out;
}

/** Só vira cotação com destino + datas + pessoas (briefing mínimo). */
export function leadStage(lead: SiteLead): SiteLeadStage {
  if (lead.destino && lead.datas && lead.pessoas) return "pronto_para_cotacao";
  if (lead.destino || lead.datas || lead.pessoas || lead.origem) return "qualificando";
  return "informacional";
}

export function whatsappCtaText(lead: SiteLead): string {
  const parts = [
    lead.destino && `Destino: ${lead.destino}`,
    lead.origem && `Saindo de: ${lead.origem}`,
    lead.datas && `Datas: ${lead.datas}`,
    lead.pessoas && `Pessoas: ${lead.pessoas}`,
    lead.interesse && `Interesse: ${lead.interesse}`,
  ].filter(Boolean);
  return `Olá! Conversei com o Guatá no site e quero uma cotação.\n${parts.join("\n")}`;
}

export function whatsappCtaUrl(number: string, lead: SiteLead): string | null {
  const digits = number.replace(/\D/g, "");
  if (digits.length < 10) return null;
  return `https://wa.me/${digits}?text=${encodeURIComponent(whatsappCtaText(lead))}`;
}

/** Extrai o JSON da resposta do modelo, tolerando cercas ```json. */
export function parseModelJson(raw: string): { reply: string; lead?: Record<string, unknown>; wantsHuman?: boolean } {
  const m = raw.match(/\{[\s\S]*\}/);
  if (m) {
    try {
      const j = JSON.parse(m[0]) as Record<string, unknown>;
      if (typeof j.reply === "string" && j.reply.trim()) {
        return {
          reply: j.reply.trim(),
          lead: (j.lead && typeof j.lead === "object" ? j.lead : undefined) as Record<string, unknown> | undefined,
          wantsHuman: j.wantsHuman === true,
        };
      }
    } catch {
      /* cai no texto puro */
    }
  }
  return { reply: raw.replace(/```(json)?/g, "").trim() };
}
