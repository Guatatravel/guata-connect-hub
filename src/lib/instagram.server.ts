/**
 * Ponte Instagram → WhatsApp (server-only).
 * Comentário com palavra-chave → resposta pública curta + Direct com convite para o WhatsApp.
 * O token do Instagram nunca sai do servidor.
 */
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { asMode, DM_MODES, fillName, PUBLIC_REPLY_MODES, shouldTriggerComment, TRIGGER_MODES } from "@/lib/instagram-modes.shared";

const GRAPH = "https://graph.facebook.com/v21.0";

export type IgSettings = {
  organization_id: string;
  enabled: boolean;
  ig_account_id: string | null;
  access_token: string | null;
  whatsapp_number: string | null;
  keywords: string[];
  reply_any_question: boolean;
  comment_replies: string[];
  dm_extra: string | null;
  trigger_mode: string;
  public_reply_mode: string;
  dm_mode: string;
  dm_template: string | null;
};

export async function loadIgSettings(orgId: string): Promise<IgSettings | null> {
  const { data } = await supabaseAdmin
    .from("instagram_settings")
    .select("*")
    .eq("organization_id", orgId)
    .maybeSingle();
  return (data as IgSettings | null) ?? null;
}

export function normalize(s: string): string {
  return s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

/** Decide se um comentário deve disparar a ponte. */
export function shouldTrigger(text: string, keywords: string[], anyQuestion: boolean): boolean {
  const t = normalize(text);
  if (keywords.some((k) => k.trim() && t.includes(normalize(k.trim())))) return true;
  return anyQuestion && t.includes("?");
}

export function whatsappLink(number: string, text: string): string {
  return `https://wa.me/${number.replace(/\D/g, "")}?text=${encodeURIComponent(text)}`;
}

async function graphPost(path: string, token: string, body: unknown) {
  const res = await fetch(`${GRAPH}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`Instagram [${res.status}]: ${(await res.text()).slice(0, 300)}`);
  return res.json();
}

async function writeDm(
  organizationId: string,
  commentText: string,
  username: string,
  extra: string | null,
): Promise<string> {
  const { chatForOrganization } = await import("@/lib/ai-quota.server");
  try {
    const out = await chatForOrganization(
      organizationId,
      [
        {
          role: "system",
          content:
            "Você é o Guatá, anfitrião de viagens com raiz no Mato Grosso do Sul. Escreva uma mensagem de Direct do Instagram, curta (máx. 4 linhas), calorosa, no idioma do comentário, sem markdown e sem asteriscos. Reconheça o interesse, cite 1 ou 2 destaques reais do destino se ele aparecer, nunca invente preços nem prometa arquivos, e termine convidando para continuar no WhatsApp (o link será adicionado depois, não escreva link)." +
            (extra ? `\nInstrução da agência: ${extra}` : ""),
        },
        { role: "user", content: `Comentário de @${username}: "${commentText}"` },
      ],
      { maxTokens: 220, temperature: 0.7 },
    );
    if (out) return out;
  } catch {
    /* fallback abaixo */
  }
  return `Oi @${username}! Que bom ver seu interesse 💚 Vamos continuar pelo WhatsApp que lá eu monto tudo certinho pra você.`;
}

async function writePublicReply(organizationId: string, commentText: string, username: string, sendsDm: boolean): Promise<string> {
  const { chatForOrganization } = await import("@/lib/ai-quota.server");
  try {
    const out = await chatForOrganization(
      organizationId,
      [
        {
          role: "system",
          content:
            "Você é o Guatá. Escreva uma resposta pública curta (máx. 2 frases) a um comentário do Instagram, cordial, no idioma do comentário, sem markdown, sem preços, sem links e sem dados pessoais. " +
            (sendsDm ? "Diga que enviou os detalhes no Direct." : "Convide a pessoa a chamar no WhatsApp pelo link da bio."),
        },
        { role: "user", content: `Comentário de @${username}: "${commentText}"` },
      ],
      { maxTokens: 90, temperature: 0.7 },
    );
    if (out) return out.trim();
  } catch {
    /* fallback abaixo */
  }
  return sendsDm ? `Oi @${username}, te chamei no Direct! ✨` : `Oi @${username}! Chama a gente no WhatsApp pelo link da bio 💚`;
}

/** Processa um comentário recebido pelo webhook. */
export async function handleIgComment(input: {
  igAccountId: string;
  commentId: string;
  mediaId: string | null;
  text: string;
  username: string;
  fromId: string | null;
}): Promise<void> {
  const { data: row } = await supabaseAdmin
    .from("instagram_settings")
    .select("*")
    .eq("ig_account_id", input.igAccountId)
    .maybeSingle();
  const s = row as IgSettings | null;
  // Nunca responder a si mesmo
  if (!s || input.fromId === s.ig_account_id) return;

  const { error: dupErr } = await supabaseAdmin.from("instagram_events").insert({
    organization_id: s.organization_id,
    comment_id: input.commentId,
    media_id: input.mediaId,
    username: input.username,
    text: input.text.slice(0, 1000),
  });
  if (dupErr) return; // já processado

  const mark = (status: string, error?: string) =>
    supabaseAdmin
      .from("instagram_events")
      .update({ status, error: error ?? null })
      .eq("comment_id", input.commentId);

  if (!s.enabled || !s.access_token || !s.whatsapp_number) return void (await mark("ignorado", "Ponte desligada ou incompleta"));
  const triggerMode = asMode(TRIGGER_MODES, s.trigger_mode, s.reply_any_question ? "keywords_questions" : "keywords");
  const replyMode = asMode(PUBLIC_REPLY_MODES, s.public_reply_mode, "fixed");
  const dmMode = asMode(DM_MODES, s.dm_mode, "ai");
  if (!shouldTriggerComment(input.text, s.keywords, triggerMode)) return void (await mark("ignorado"));

  try {
    if (replyMode !== "off") {
      let reply: string;
      if (replyMode === "ai") {
        reply = await writePublicReply(s.organization_id, input.text, input.username, dmMode !== "off");
      } else {
        const replies = s.comment_replies.filter((r) => r.trim());
        reply = fillName(replies[Math.floor(Math.random() * replies.length)] ?? "Te chamei no Direct, @{nome}!", input.username);
      }
      await graphPost(`/${input.commentId}/replies`, s.access_token, { message: reply });
    }

    if (dmMode !== "off") {
      const dm = dmMode === "template" && s.dm_template?.trim()
        ? fillName(s.dm_template.trim(), input.username)
        : await writeDm(s.organization_id, input.text, input.username, s.dm_extra);
      const link = whatsappLink(s.whatsapp_number, `Olá! Vim pelo Instagram: "${input.text.slice(0, 120)}"`);
      await graphPost(`/${s.ig_account_id}/messages`, s.access_token, {
        recipient: { comment_id: input.commentId },
        message: { text: `${dm}\n\n👉 ${link}` },
      });
    }
    await mark("respondido");
  } catch (e) {
    await mark("erro", e instanceof Error ? e.message : String(e));
  }
}
