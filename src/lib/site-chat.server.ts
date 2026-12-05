import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { chatForOrganization } from "./ai-quota.server";
import { searchLocalKnowledge } from "./knowledge.server";
import { getGuataOrganizationId } from "./organizations.server";
import {
  leadStage,
  mergeLead,
  parseModelJson,
  whatsappCtaUrl,
  type SiteLead,
  type SiteLeadStage,
} from "./site-chat.shared";

export interface SiteChatInput {
  sessionId: string;
  message: string;
  pageContext?: string;
  history?: { role: "user" | "assistant"; content: string }[];
  lead?: Partial<SiteLead>;
}

export interface SiteChatOutput {
  reply: string;
  lead: SiteLead;
  stage: SiteLeadStage;
  whatsappCta: { url: string; label: string } | null;
}

const SYSTEM = `Você é o Guatá, guia virtual do Descubra Mato Grosso do Sul, falando no SITE.
Regras:
- Tom acolhedor, de consultor local; respostas curtas (até 4 frases), sem textão. Responda no idioma do visitante.
- Use apenas o CONHECIMENTO abaixo para fatos, preços e horários. Nunca invente preços, disponibilidade ou condições de pagamento; se não souber, diga que a equipe confirma no WhatsApp.
- A marca é apenas "Guatá".
- No site você NÃO transfere para atendente e NÃO coleta CPF, passaporte, cartão ou documentos. Reserva, emissão e pagamento acontecem só no WhatsApp.
- Quando o visitante demonstrar intenção de viajar, faça o briefing natural, uma pergunta por vez: destino, de onde sai, datas, quantas pessoas (adultos/crianças), interesse principal.
- Se ele pedir atendente/humano, explique gentilmente que a equipe atende pelo WhatsApp e marque wantsHuman=true.
Responda SOMENTE com JSON: {"reply":"...","lead":{"origem":null,"destino":null,"datas":null,"pessoas":null,"interesse":null},"wantsHuman":false}
Preencha em lead apenas o que o visitante já disse.`;

async function agencyWhatsappNumber(orgId: string): Promise<string> {
  const env = process.env.SITE_WHATSAPP_NUMBER?.trim();
  if (env) return env;
  const { data } = await supabaseAdmin
    .from("instagram_settings")
    .select("whatsapp_number")
    .eq("organization_id", orgId)
    .maybeSingle();
  return (data?.whatsapp_number as string | null) ?? "";
}

export async function runSiteChat(input: SiteChatInput): Promise<SiteChatOutput> {
  const orgId = await getGuataOrganizationId();
  const query = [input.pageContext, input.message].filter(Boolean).join(" ");
  const kb = await searchLocalKnowledge(query, 4, orgId);
  const knowledge = kb.length
    ? kb.map((k) => `### ${k.title}\n${k.excerpt}`).join("\n\n")
    : "(nenhum trecho encontrado — não invente)";

  const raw = await chatForOrganization(
    orgId,
    [
      {
        role: "system",
        content: `${SYSTEM}\n\nPÁGINA ATUAL: ${input.pageContext ?? "geral"}\nLEAD ATÉ AGORA: ${JSON.stringify(input.lead ?? {})}\n\nCONHECIMENTO:\n${knowledge}`,
      },
      ...(input.history ?? []).slice(-12),
      { role: "user", content: input.message },
    ],
    { maxTokens: 500, temperature: 0.5 },
  );

  const parsed = parseModelJson(raw);
  const lead = mergeLead(input.lead, parsed.lead);
  const stage = leadStage(lead);
  let whatsappCta: SiteChatOutput["whatsappCta"] = null;
  if (stage === "pronto_para_cotacao" || parsed.wantsHuman) {
    const url = whatsappCtaUrl(await agencyWhatsappNumber(orgId), lead);
    if (url) whatsappCta = { url, label: "Receber cotação no WhatsApp" };
  }
  return { reply: parsed.reply, lead, stage, whatsappCta };
}
