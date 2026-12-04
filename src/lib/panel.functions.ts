import { markAttentionSeen } from "@/lib/attention.shared";
import type { TriagemStatus } from "@/types/guata";
/**
 * Server functions do painel operacional Guatá Channel.
 * Lê/escreve direto no Supabase via supabaseAdmin, gated por requireSupabaseAuth
 * (qualquer usuário logado da equipe — quem não está em user_roles não passa do _app guard).
 */
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import {
  sendWhatsAppAudioBytes,
  sendWhatsAppDocument,
  sendWhatsAppImage,
  sendWhatsAppText,
  deleteWhatsAppMessage,
  editWhatsAppText,
  sendWhatsAppReaction,
} from "@/lib/meta-send.server";
import {
  signedChatMediaUrl,
  storeChatMediaFromBase64,
} from "@/lib/chat-media.server";
import {
  agentWhatsAppCaption,
  agentWhatsAppParts,
} from "@/lib/whatsapp-messages.server";
import { panelMessagePreview } from "@/lib/whatsapp-template-context.server";
import { parseLeadStageFromIntake } from "@/lib/lead-intake.server";
import { parseCrm } from "@/lib/crm.shared";
import { markQuoteSent, runDueFollowUps } from "@/lib/crm.server";
import {
  hasDeclinedInvite,
  isContactDeleted,
  parseDoNotContact,
} from "@/lib/contact-opt-out.shared";
import { backfillDeclinedToOptOut } from "@/lib/contact-opt-out.server";
import {
  assertSessionBelongsToUserOrg,
  requireActiveOrganization,
  sessionIdsForOrganization,
} from "@/lib/auth-context.server";
import {
  markMessageDeletedLocally,
  markMessageEditedLocally,
} from "@/lib/message-revisions.server";

// --------- mapeamentos DB ↔ UI ---------
type DbLine = "descubra" | "viagens";
type UiLine = "descubra_ms" | "guata_viagens";
const dbToUiLine = (l: DbLine): UiLine =>
  l === "descubra" ? "descubra_ms" : "guata_viagens";
const uiToDbLine = (l: UiLine | string): DbLine =>
  l === "descubra_ms" ? "descubra" : "viagens";

type DbMode = "bot" | "humano" | "triagem" | "aguardando";
type UiMode = "informacional" | "triagem" | "humano" | "aguardando";
const dbToUiMode = (m: DbMode): UiMode => (m === "bot" ? "informacional" : m);

function groupOfferPanelNote(intake: Record<string, unknown>): string | undefined {
  const raw = intake["group_offer"];
  if (!raw || typeof raw !== "object") return undefined;
  const o = raw as {
    step?: string;
    source?: string;
    offer_label?: string;
    payment_note?: string;
  };
  if (!o.step) return undefined;
  const src =
    o.source === "story"
      ? "story"
      : o.source === "quote"
        ? "citação"
        : o.source === "cartaz"
          ? "cartaz"
          : o.source === "mixed"
            ? "citação+cartaz"
            : undefined;
  const bits = [src, o.offer_label?.slice(0, 80), o.payment_note ? "pagamento" : undefined].filter(
    Boolean,
  );
  if (bits.length === 0 && o.step === "ask_offer") return "Oferta do grupo (aguardando pacote)";
  return bits.length ? `Oferta grupo: ${bits.join(" · ")}` : undefined;
}

function parseFraudAlert(intake: Record<string, unknown>) {
  const raw = intake["fraud_match"];
  if (!raw || typeof raw !== "object") return null;
  const m = raw as Record<string, unknown>;
  const reasons = Array.isArray(m["reasons"])
    ? m["reasons"].filter((r): r is string => typeof r === "string")
    : [];
  return {
    count: typeof m["count"] === "number" ? m["count"] : reasons.length || 1,
    agencies: typeof m["agencies"] === "number" ? m["agencies"] : 1,
    reasons,
    lastAt: typeof m["lastAt"] === "string" ? m["lastAt"] : undefined,
    ownAgency: Boolean(m["ownAgency"]),
    guataValidated: Boolean(m["guataValidated"]),
  };
}

function crmFields(intake: Record<string, unknown>) {
  const crm = parseCrm(intake);
  const dnc = parseDoNotContact(intake);
  return {
    crmGuide: crm.guide,
    crmLabels: crm.labels,
    crmColumn: crm.column,
    followUp: crm.followUp,
    groupOfferNote: groupOfferPanelNote(intake),
    doNotContact: dnc.active,
    doNotContactReason: dnc.reason,
    declinedInvite: hasDeclinedInvite(intake),
    emissionValidation: typeof intake["emission_validation_at"] === "string",
    fraudAlert: parseFraudAlert(intake),
    fraudFlagged: typeof intake["fraud_flagged_at"] === "string",
  };
}

const uiToDbStatusPost = (s: string): "rascunho" | "aprovado" | "publicado" | "arquivado" => {
  if (s === "ignorado") return "arquivado";
  if (["rascunho", "aprovado", "publicado", "arquivado"].includes(s))
    return s as never;
  return "rascunho";
};

// --------- helpers de auth/staff ---------
async function requireStaff(userId: string) {
  const { data } = await supabaseAdmin
    .from("user_roles")
    .select("role")
    .eq("user_id", userId)
    .limit(1);
  if (!data || data.length === 0) {
    throw new Error("Acesso restrito à equipe.");
  }
}

async function resolveStaffName(userId: string | null): Promise<string | null> {
  if (!userId) return null;
  const { data } = await supabaseAdmin
    .from("profiles")
    .select("name")
    .eq("id", userId)
    .maybeSingle();
  return data?.name?.trim() || null;
}

// =========================================================
// DASHBOARD
// =========================================================
export const fetchDashboardStats = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await requireStaff(context.userId);
    const orgId = await requireActiveOrganization(context.userId);
    const { data: orgRow } = await supabaseAdmin
      .from("organizations")
      .select("is_guata")
      .eq("id", orgId)
      .maybeSingle();
    const orgSessionIds = await sessionIdsForOrganization(orgId);

    const today = new Date();
    today.setUTCHours(0, 0, 0, 0);
    const todayIso = today.toISOString();

    const emptyStats = {
      triagensHoje: 0,
      aguardandoConsultor: 0,
      emAtendimentoHumano: 0,
      conversasAtivas: 0,
      leadsQuentes: 0,
      postsPendentes: 0,
      ultimasTriagens: [] as never[],
    };

    if (orgSessionIds.length === 0) {
      return emptyStats;
    }

    const postsQuery =
      orgRow?.is_guata
        ? supabaseAdmin
            .from("channel_posts")
            .select("id", { count: "exact", head: true })
            .eq("status", "rascunho")
        : Promise.resolve({ count: 0, data: null, error: null });

    const [triagensHojeRes, abertasRes, humanoRes, sessoesRes, postsRes, ultimasRes, leadSessionsRes] =
      await Promise.all([
        supabaseAdmin
          .from("travel_intake")
          .select("id", { count: "exact", head: true })
          .in("session_id", orgSessionIds)
          .gte("created_at", todayIso),
        supabaseAdmin
          .from("travel_intake")
          .select("id", { count: "exact", head: true })
          .in("session_id", orgSessionIds)
          .in("status", ["aberta", "novo"]),
        supabaseAdmin
          .from("sessions")
          .select("id", { count: "exact", head: true })
          .eq("organization_id", orgId)
          .eq("mode", "humano"),
        supabaseAdmin
          .from("sessions")
          .select("id", { count: "exact", head: true })
          .eq("organization_id", orgId),
        postsQuery,
        supabaseAdmin
          .from("travel_intake")
          .select(
            "id, protocol, destino, origem, status, assigned_to, created_at, updated_at, session_id, adultos, criancas, orcamento_brl, data_ida, data_volta",
          )
          .in("session_id", orgSessionIds)
          .order("created_at", { ascending: false })
          .limit(5),
        supabaseAdmin
          .from("sessions")
          .select("intake_data")
          .eq("organization_id", orgId)
          .is("archived_at", null)
          .limit(400),
      ]);

    const leadsQuentes = (leadSessionsRes.data ?? []).filter((row) => {
      const stage = parseLeadStageFromIntake((row.intake_data ?? {}) as Record<string, unknown>);
      return stage === "quente" || stage === "qualificando";
    }).length;

    const triageSessionIds = (ultimasRes.data ?? []).map((t) => t.session_id);
    const { data: sess } = triageSessionIds.length
      ? await supabaseAdmin
          .from("sessions")
          .select("id, contact_name, phone, line")
          .in("id", triageSessionIds)
      : { data: [] as Array<{ id: string; contact_name: string | null; phone: string; line: DbLine }> };
    const sessMap = new Map((sess ?? []).map((s) => [s.id, s]));

    const ultimas = (ultimasRes.data ?? []).map((t) => {
      const s = sessMap.get(t.session_id);
      return {
        id: t.id,
        protocol: t.protocol,
        name: s?.contact_name ?? s?.phone ?? "—",
        phone: s?.phone ?? "",
        line: s ? dbToUiLine(s.line) : "descubra_ms",
        destino: t.destino ?? "—",
        dataIda: t.data_ida ?? "",
        dataVolta: t.data_volta ?? "",
        viajantes: (t.adultos ?? 0) + (t.criancas ?? 0),
        faixaOrcamento: t.orcamento_brl
          ? `R$ ${Number(t.orcamento_brl).toLocaleString("pt-BR")}`
          : "Sem definir",
        sessionId: t.session_id,
        status: t.status === "aberta" ? "novo" : t.status,
        assignedTo: t.assigned_to ?? undefined,
        createdAt: t.created_at,
        updatedAt: t.updated_at,
      };
    });

    return {
      triagensHoje: triagensHojeRes.count ?? 0,
      aguardandoConsultor: abertasRes.count ?? 0,
      emAtendimentoHumano: humanoRes.count ?? 0,
      conversasAtivas: sessoesRes.count ?? 0,
      leadsQuentes,
      postsPendentes: postsRes.count ?? 0,
      ultimasTriagens: ultimas,
    };
  });

type MessageMeta = {
  media_path?: string;
  media_mime?: string;
  media_kind?: string;
  filename?: string;
  wa_message_id?: string;
  quoted_wa_message_id?: string;
  reply_to_wa_message_id?: string;
  reply_preview?: string;
  quote_unresolved?: boolean;
  quote_from_group_hint?: boolean;
  outbound_kind?: string;
  delivery_status?: "sent" | "delivered" | "read" | "failed";
  delivery_error?: string;
  deleted_at?: string;
  edited_at?: string;
  /** emoji por ator: user | agent */
  reactions?: Record<string, string>;
};

function quoteLabel(author: string): string {
  if (author === "user") return "Cliente";
  if (author === "bot") return "Guatá";
  if (author === "agent") return "Consultor";
  return "Mensagem";
}

/**
 * Citação sem wamid local (marcação do grupo): nunca inventar "Consultor + última imagem".
 * Parece o WhatsApp: "Grupo / marcação · Foto".
 */
function inferQuotedReplyTo(
  author: string,
  text: string,
  createdAt: string,
  meta: MessageMeta,
  thread: Array<{ author: string; text: string; created_at: string; metadata: unknown }>,
): { authorLabel: string; text: string } | undefined {
  if (author !== "user") return undefined;
  const quotedWaId = meta.quoted_wa_message_id || meta.reply_to_wa_message_id;
  const groupHint = Boolean(meta.quote_from_group_hint || meta.quote_unresolved);
  const paymentFollowUp = /\b(pagamento|parcela|condi[cç][õo]es|boleto|cart[aã]o)\b/i.test(text);
  const wantsQuote = Boolean(quotedWaId || meta.reply_preview || meta.quote_unresolved);
  if (!wantsQuote && !paymentFollowUp) return undefined;

  // Marcação/grupo: cartão honesto — a Meta não manda a foto do grupo.
  if (groupHint || (quotedWaId && meta.reply_preview)) {
    if (meta.reply_preview || groupHint) {
      return {
        authorLabel: "Grupo / marcação",
        text: (meta.reply_preview || "Foto ou promoção citada").slice(0, 200),
      };
    }
  }

  // Só procura cartaz local se NÃO for citação de grupo e o wamid não resolveu.
  if (!groupHint && paymentFollowUp && !quotedWaId) {
    const t = new Date(createdAt).getTime();
    const prior = thread
      .filter((row) => row.author !== "user" && new Date(row.created_at).getTime() < t)
      .sort((a, b) => b.created_at.localeCompare(a.created_at));

    for (const row of prior) {
      const rowMeta = (row.metadata ?? {}) as MessageMeta;
      const isCartaz =
        /\[cartaz\]/i.test(row.text) ||
        rowMeta.media_kind === "image" ||
        /imagem enviad[ao] no whatsapp/i.test(row.text);
      if (isCartaz) {
        const parts = row.text
          .split("\n")
          .map((l) => l.trim())
          .filter(Boolean);
        const snippet = (parts.find((p) => !/^\(cliente enviou/i.test(p)) ?? parts[0] ?? "[cartaz]")
          .slice(0, 200);
        return { authorLabel: quoteLabel(row.author), text: snippet };
      }
    }
  }

  if (meta.reply_preview) {
    return {
      authorLabel: meta.quote_from_group_hint ? "Grupo / marcação" : "Mensagem citada",
      text: meta.reply_preview.slice(0, 200),
    };
  }
  if (quotedWaId) {
    return {
      authorLabel: "Grupo / marcação",
      text: "Foto ou promoção citada",
    };
  }
  return undefined;
}

async function mapMessagesForPanel(
  msgs: Array<{
    id: string;
    author: string;
    text: string;
    created_at: string;
    metadata: unknown;
  }>,
) {
  const byWaId = new Map<string, { author: string; text: string }>();
  for (const m of msgs) {
    const meta = (m.metadata ?? {}) as MessageMeta;
    if (meta.wa_message_id) {
      byWaId.set(meta.wa_message_id, { author: m.author, text: m.text });
    }
  }
  const nameCache = new Map<string, string | null>();
  return Promise.all(
    msgs.map(async (m) => {
      const meta = (m.metadata ?? {}) as MessageMeta & { sent_by?: string };
      const path = meta.media_path;
      const mediaUrl = path ? await signedChatMediaUrl(path) : null;
      const mediaKind = meta.media_kind as "image" | "audio" | "video" | "document" | undefined;
      let authorName: string | undefined;
      if (m.author === "agent" && meta.sent_by) {
        if (!nameCache.has(meta.sent_by)) nameCache.set(meta.sent_by, await resolveStaffName(meta.sent_by));
        authorName = nameCache.get(meta.sent_by) ?? undefined;
      }
      const quotedWaId = meta.reply_to_wa_message_id || meta.quoted_wa_message_id;
      const quoted = quotedWaId ? byWaId.get(quotedWaId) : undefined;
      let replyTo = quoted
        ? { authorLabel: quoteLabel(quoted.author), text: quoted.text.slice(0, 200) }
        : undefined;
      if (!replyTo) {
        replyTo = inferQuotedReplyTo(m.author, m.text, m.created_at, meta, msgs);
      }
      const deleted = Boolean(meta.deleted_at);
      const waDelivered = Boolean(
        (meta as { whatsapp_delivered_text?: boolean }).whatsapp_delivered_text,
      );
      let displayText = m.text;
      if (!deleted && m.author === "agent" && !waDelivered) {
        const { panelDisplayForAgentMessage } = await import("@/lib/whatsapp-messages.server");
        displayText = panelDisplayForAgentMessage(m.text, authorName);
      }
      return {
        id: m.id,
        role: (m.author === "user" ? "user" : m.author === "bot" ? "bot" : "human") as
          | "user"
          | "bot"
          | "human",
        authorName,
        text: deleted
          ? "Mensagem apagada"
          : m.author === "bot"
            ? panelMessagePreview(m.text, meta as Record<string, unknown>)
            : displayText,
        at: m.created_at,
        mediaKind: deleted ? undefined : mediaKind,
        mediaUrl: deleted ? undefined : mediaUrl ?? undefined,
        mediaMime: deleted ? undefined : meta.media_mime,
        mediaFilename: deleted ? undefined : meta.filename,
        waMessageId: meta.wa_message_id,
        outboundKind: meta.outbound_kind,
        deliveryStatus: meta.delivery_status,
        deliveryError: meta.delivery_error,
        deleted,
        edited: Boolean(meta.edited_at),
        replyTo,
        reactions: meta.reactions as Record<string, string> | undefined,
      };
    }),
  );
}

// =========================================================
// CONVERSAS / MENSAGENS
// =========================================================
export const fetchConversations = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await requireStaff(context.userId);
    const orgId = await requireActiveOrganization(context.userId);
    await runDueFollowUps(orgId).catch((e) => console.error("[follow-up]", e));
    await backfillDeclinedToOptOut(orgId).catch((e) =>
      console.error("[opt-out] backfill declined:", e),
    );
    const { data, error } = await supabaseAdmin
      .from("sessions")
      .select(
        "id, line, mode, phone, contact_name, last_message_at, created_at, archived_at, staff_seen_at, intake_data, messages(text, metadata, created_at)",
      )
      .eq("organization_id", orgId)
      .order("last_message_at", { ascending: false })
      .order("created_at", { referencedTable: "messages", ascending: false })
      .limit(1, { referencedTable: "messages" })
      .limit(200);
    if (error) throw new Error(error.message);

    const sessionIds = (data ?? []).map((s) => s.id as string);
    const intakeBySession = new Map<
      string,
      { protocol: string; status: string; destino: string; staffSeenAt: string | null }
    >();
    if (sessionIds.length > 0) {
      const { data: intakes } = await supabaseAdmin
        .from("travel_intake")
        .select("session_id, protocol, status, destino, staff_seen_at, created_at")
        .in("session_id", sessionIds)
        .in("status", ["aberta", "novo", "atribuido", "contactado", "proposta_enviada"])
        .order("created_at", { ascending: false });
      for (const row of intakes ?? []) {
        const sid = row.session_id as string;
        if (intakeBySession.has(sid)) continue;
        intakeBySession.set(sid, {
          protocol: String(row.protocol ?? ""),
          status: row.status === "aberta" ? "novo" : String(row.status),
          destino: String(row.destino ?? ""),
          staffSeenAt: (row.staff_seen_at as string | null) ?? null,
        });
      }
    }

    return (data ?? [])
      .filter((s) => !isContactDeleted((s.intake_data ?? {}) as Record<string, unknown>))
      .map((s) => {
        const intake = (s.intake_data ?? {}) as Record<string, unknown>;
        const latest = (s as {
          messages?: { text?: string; metadata?: unknown }[] | { text?: string; metadata?: unknown } | null;
        }).messages;
        const last = Array.isArray(latest) ? latest[0] : latest;
        const lastMessage = last
          ? panelMessagePreview(
              last.text ?? "",
              (last.metadata ?? {}) as Record<string, unknown>,
            )
          : "";
        return {
          id: s.id,
          phone: s.phone,
          contactName: s.contact_name ?? undefined,
          line: dbToUiLine(s.line),
          mode: dbToUiMode(s.mode),
          lastMessageAt: s.last_message_at,
          lastMessage,
          archived: Boolean(s.archived_at),
          unseen: !s.staff_seen_at || s.staff_seen_at < s.last_message_at,
          leadStage: parseLeadStageFromIntake(intake),
          triagemProtocol:
            typeof intake["triagem_protocol"] === "string"
              ? intake["triagem_protocol"]
              : intakeBySession.get(s.id as string)?.protocol || undefined,
          openTriage: intakeBySession.get(s.id as string),
          needsAttention: (() => {
            const tri = intakeBySession.get(s.id as string);
            const unseenMsg =
              !s.staff_seen_at || new Date(s.staff_seen_at) < new Date(s.last_message_at as string);
            if (
              s.mode === "humano" ||
              intake["emission_validation_at"] ||
              intake["fraud_match_at"] ||
              intake["fraud_flagged_at"]
            ) {
              return unseenMsg;
            }
            return Boolean(tri && tri.status === "novo" && !tri.staffSeenAt);
          })(),
          ...crmFields(intake),
          messages: [],
        };
      });
  });

export const setConversationArchived = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i) => z.object({ id: z.string().uuid(), archived: z.boolean() }).parse(i))
  .handler(async ({ data, context }) => {
    await requireStaff(context.userId);
    await assertSessionBelongsToUserOrg(context.userId, data.id);
    if (data.archived) {
      const { cancelFollowUpOnArchive } = await import("@/lib/crm.server");
      await cancelFollowUpOnArchive(data.id).catch((e) =>
        console.error("[follow-up] cancel on archive:", e),
      );
    }
    await supabaseAdmin
      .from("sessions")
      .update({ archived_at: data.archived ? new Date().toISOString() : null })
      .eq("id", data.id);
    return { ok: true };
  });

const idSchema = z.object({ id: z.string().uuid() });

/** Inicia (ou reabre) conversa com um número informado pelo consultor. */
export const startConversation = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i) =>
    z.object({ phone: z.string().min(8).max(20), name: z.string().max(120).optional() }).parse(i),
  )
  .handler(async ({ data, context }) => {
    await requireStaff(context.userId);
    const orgId = await requireActiveOrganization(context.userId);
    let phone = data.phone.replace(/\D/g, "");
    if (phone.length === 10 || phone.length === 11) phone = "55" + phone;
    if (phone.length < 12) throw new Error("Telefone inválido. Use DDD + número.");
    const { data: existing } = await supabaseAdmin
      .from("sessions")
      .select("id")
      .eq("organization_id", orgId)
      .eq("phone", phone)
      .order("last_message_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (existing) {
      await supabaseAdmin
        .from("sessions")
        .update({
          archived_at: null,
          ...(data.name?.trim() ? { contact_name: data.name.trim() } : {}),
        })
        .eq("id", existing.id);
      return { id: existing.id as string };
    }
    const { data: created, error } = await supabaseAdmin
      .from("sessions")
      .insert({
        phone,
        line: "descubra",
        organization_id: orgId,
        contact_name: data.name?.trim() || null,
        mode: "humano",
        assigned_to: context.userId,
        staff_seen_at: new Date().toISOString(),
      })
      .select("id")
      .single();
    if (error) throw new Error(error.message);
    return { id: created.id as string };
  });

export const fetchConversation = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i) => idSchema.parse(i))
  .handler(async ({ data, context }) => {
    await requireStaff(context.userId);
    await assertSessionBelongsToUserOrg(context.userId, data.id);
    const { data: s } = await supabaseAdmin
      .from("sessions")
      .select(
        "id, line, mode, phone, contact_name, last_message_at, created_at, assigned_to, intake_data, organization_id",
      )
      .eq("id", data.id)
      .maybeSingle();
    if (!s) return null;
    const intake = (s.intake_data ?? {}) as Record<string, unknown>;
    const { data: msgs } = await supabaseAdmin
      .from("messages")
      .select("id, author, text, created_at, metadata")
      .eq("session_id", data.id)
      .order("created_at", { ascending: true });
    const messages = await mapMessagesForPanel(msgs ?? []);
    const assignedToName = await resolveStaffName(s.assigned_to);
    return {
      id: s.id,
      phone: s.phone,
      contactName: s.contact_name ?? undefined,
      line: dbToUiLine(s.line),
      mode: dbToUiMode(s.mode),
      lastMessageAt: s.last_message_at,
      createdAt: s.created_at,
      assignedToName: assignedToName ?? undefined,
      lastMessage: messages.at(-1)?.text ?? "",
      leadStage: parseLeadStageFromIntake(intake),
      triagemProtocol:
        typeof intake["triagem_protocol"] === "string" ? intake["triagem_protocol"] : undefined,
      ...crmFields(intake),
      messages,
    };
  });

const replySchema = z
  .object({
    id: z.string().uuid(),
    text: z.string().max(4000).optional(),
    imageBase64: z.string().optional(),
    imageContentType: z.string().optional(),
    documentBase64: z.string().optional(),
    documentContentType: z.string().optional(),
    documentFilename: z.string().max(240).optional(),
    audioBase64: z.string().optional(),
    audioContentType: z.string().optional(),
    replyToMessageId: z.string().uuid().optional(),
  })
  .refine(
    (d) =>
      Boolean(d.text?.trim()) ||
      Boolean(d.imageBase64) ||
      Boolean(d.documentBase64) ||
      Boolean(d.audioBase64),
    { message: "Informe texto, imagem, áudio ou documento." },
  );

export const replyAsAgent = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i) => replySchema.parse(i))
  .handler(async ({ data, context }) => {
    await requireStaff(context.userId);
    const { data: s } = await supabaseAdmin
      .from("sessions")
      .select("id, phone, line, organization_id")
      .eq("id", data.id)
      .maybeSingle();
    if (!s) throw new Error("Sessão não encontrada");
    await assertSessionBelongsToUserOrg(context.userId, data.id);
    const orgId = s.organization_id as string;
    if (!orgId) throw new Error("Sessão sem organização.");
    const wa = { organizationId: orgId, line: s.line as DbLine };

    const caption = data.text?.trim() ?? "";
    const staffName = await resolveStaffName(context.userId);
    const now = new Date().toISOString();
    await supabaseAdmin
      .from("sessions")
      .update({
        mode: "humano",
        assigned_to: context.userId,
        last_message_at: now,
        staff_seen_at: now,
      })
      .eq("id", s.id);

    let sent = false;
    const meta: Record<string, unknown> = { sent_by: context.userId };

    const insertAgent = async (text: string, metadata: Record<string, unknown>) => {
      const { data: row, error } = await supabaseAdmin
        .from("messages")
        .insert({
          session_id: s.id,
          direction: "out",
          author: "agent",
          text,
          metadata: metadata as never,
        })
        .select("id")
        .single();
      if (error) throw new Error(error.message);
      return row.id as string;
    };

    const patchAgent = async (rowId: string, patch: Record<string, unknown>) => {
      const { data: row } = await supabaseAdmin
        .from("messages")
        .select("metadata")
        .eq("id", rowId)
        .maybeSingle();
      const metadata = {
        ...((row?.metadata as Record<string, unknown> | null) ?? {}),
        ...patch,
      };
      await supabaseAdmin.from("messages").update({ metadata: metadata as never }).eq("id", rowId);
    };

    const markSent = async (rowId: string, waMessageId?: string) => {
      if (!waMessageId) return;
      await patchAgent(rowId, { wa_message_id: waMessageId, delivery_status: "sent" });
    };

    const markFailed = async (rowId: string, reason: string) => {
      await patchAgent(rowId, {
        delivery_status: "failed",
        delivery_error: reason.slice(0, 300),
      });
    };

    if (data.replyToMessageId) {
      const { data: quoted } = await supabaseAdmin
        .from("messages")
        .select("id, text, metadata")
        .eq("id", data.replyToMessageId)
        .eq("session_id", s.id)
        .maybeSingle();
      const quotedWaId = ((quoted?.metadata ?? {}) as MessageMeta).wa_message_id;
      if (!quoted || !quotedWaId) {
        throw new Error(
          "Essa mensagem não pode ser citada. Só mensagens novas, já entregues ao WhatsApp, têm o id da citação.",
        );
      }
      meta.reply_to_wa_message_id = quotedWaId;
      meta.reply_preview = String(quoted.text ?? "").slice(0, 180);
    }
    const replyToWaId = meta.reply_to_wa_message_id as string | undefined;

    if (data.imageBase64) {
      const mediaPath = await storeChatMediaFromBase64(
        s.phone,
        data.imageBase64,
        data.imageContentType ?? "image/jpeg",
        "image",
      );
      meta.media_path = mediaPath;
      meta.media_mime = data.imageContentType ?? "image/jpeg";
      meta.media_kind = "image";
      const imageUrl = await signedChatMediaUrl(mediaPath, 60 * 60);
      if (!imageUrl) throw new Error("Não foi possível gerar URL da imagem.");
      const rowId = await insertAgent(caption || "[imagem]", meta);
      const imgRes = await sendWhatsAppImage(
        wa,
        s.phone,
        imageUrl,
        caption ? agentWhatsAppCaption(staffName, caption) : undefined,
        replyToWaId,
      );
      sent = imgRes.ok;
      if (imgRes.ok) await markSent(rowId, imgRes.messageId);
      else await markFailed(rowId, imgRes.reason ?? "desconhecida");
    } else if (data.documentBase64) {
      const mime = data.documentContentType ?? "application/pdf";
      const mediaPath = await storeChatMediaFromBase64(s.phone, data.documentBase64, mime, "document");
      meta.media_path = mediaPath;
      meta.media_mime = mime;
      meta.media_kind = "document";
      meta.filename = data.documentFilename ?? "documento.pdf";
      const docUrl = await signedChatMediaUrl(mediaPath, 60 * 60);
      if (!docUrl) throw new Error("Não foi possível gerar URL do documento.");
      const rowId = await insertAgent(caption || "[documento]", meta);
      const docRes = await sendWhatsAppDocument(
        wa,
        s.phone,
        docUrl,
        data.documentFilename ?? "documento.pdf",
        caption ? agentWhatsAppCaption(staffName, caption) : undefined,
        replyToWaId,
      );
      sent = docRes.ok;
      if (docRes.ok) {
        await markSent(rowId, docRes.messageId);
        await markQuoteSent(s.id).catch((e) => console.error("[crm] orçamento", e));
      } else await markFailed(rowId, docRes.reason ?? "desconhecida");
    } else if (data.audioBase64) {
      const mime = (data.audioContentType ?? "audio/ogg").split(";")[0].trim() || "audio/ogg";
      const mediaPath = await storeChatMediaFromBase64(s.phone, data.audioBase64, mime, "audio");
      meta.media_path = mediaPath;
      meta.media_mime = mime;
      meta.media_kind = "audio";
      const rowId = await insertAgent("[áudio]", meta);
      const bytes = Uint8Array.from(atob(data.audioBase64), (c) => c.charCodeAt(0));
      const audioRes = await sendWhatsAppAudioBytes(wa, s.phone, bytes, mime);
      sent = audioRes.ok;
      if (audioRes.ok) await markSent(rowId, audioRes.messageId);
      else await markFailed(rowId, audioRes.reason ?? "desconhecida");
      if (caption && audioRes.ok) {
        const parts = agentWhatsAppParts(staffName, caption);
        for (const part of parts) {
          const textRow = await insertAgent(part, { sent_by: context.userId });
          const send = await sendWhatsAppText(wa, s.phone, part);
          if (!send.ok) {
            await markFailed(textRow, send.reason ?? "desconhecida");
            break;
          }
          await markSent(textRow, send.messageId);
        }
      }
    } else if (caption) {
      const parts = agentWhatsAppParts(staffName, caption);
      for (let i = 0; i < parts.length; i++) {
        const partMeta: Record<string, unknown> = {
          ...meta,
          whatsapp_delivered_text: true,
          ...(i > 0 ? { sent_by: context.userId, bubble_part: i + 1 } : {}),
        };
        const rowId = await insertAgent(parts[i] ?? caption, partMeta);
        const send = await sendWhatsAppText(wa, s.phone, parts[i], {
          replyToWaId: i === 0 ? replyToWaId : undefined,
        });
        if (!send.ok) {
          await markFailed(rowId, send.reason ?? "desconhecida");
          sent = false;
          break;
        }
        sent = true;
        await markSent(rowId, send.messageId);
      }
    }

    await supabaseAdmin
      .from("sessions")
      .update({ last_message_at: new Date().toISOString() })
      .eq("id", s.id);

    return { ok: true, sent };
  });

const messageInSessionSchema = z.object({
  sessionId: z.string().uuid(),
  messageId: z.string().uuid(),
});

const editMessageSchema = messageInSessionSchema.extend({
  text: z.string().min(1).max(4000),
});

async function loadStaffOutboundMessage(
  userId: string,
  sessionId: string,
  messageId: string,
) {
  await assertSessionBelongsToUserOrg(userId, sessionId);
  const { data: s } = await supabaseAdmin
    .from("sessions")
    .select("id, phone, line, organization_id")
    .eq("id", sessionId)
    .maybeSingle();
  if (!s?.organization_id) throw new Error("Sessão sem organização.");
  const { data: m } = await supabaseAdmin
    .from("messages")
    .select("id, author, direction, text, metadata, created_at")
    .eq("id", messageId)
    .eq("session_id", sessionId)
    .maybeSingle();
  if (!m) throw new Error("Mensagem não encontrada.");
  if (m.direction !== "out" || m.author === "user") {
    throw new Error("Só mensagens enviadas pelo painel ou Guatá podem ser alteradas.");
  }
  const meta = (m.metadata ?? {}) as MessageMeta;
  if (meta.deleted_at) throw new Error("Esta mensagem já foi apagada.");
  if (!meta.wa_message_id) {
    throw new Error("Mensagem sem id do WhatsApp — não dá para sincronizar com o cliente.");
  }
  return {
    session: s,
    message: m,
    meta,
    wa: { organizationId: s.organization_id as string, line: s.line as DbLine },
  };
}

export const deleteMessageForEveryone = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i) => messageInSessionSchema.parse(i))
  .handler(async ({ data, context }) => {
    await requireStaff(context.userId);
    const { session, message, meta, wa } = await loadStaffOutboundMessage(
      context.userId,
      data.sessionId,
      data.messageId,
    );
    const del = await deleteWhatsAppMessage(wa, meta.wa_message_id!);
    if (!del.ok) {
      throw new Error(
        del.reason?.includes("not_configured")
          ? "WhatsApp não configurado para esta linha."
          : `A Meta não apagou a mensagem: ${del.reason ?? "erro desconhecido"}`,
      );
    }
    await markMessageDeletedLocally(message.id as string, { deleted_by: context.userId });
    await supabaseAdmin
      .from("sessions")
      .update({ last_message_at: new Date().toISOString() })
      .eq("id", session.id);
    return { ok: true };
  });

export const editConversationMessage = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i) => editMessageSchema.parse(i))
  .handler(async ({ data, context }) => {
    await requireStaff(context.userId);
    const { session, message, meta, wa } = await loadStaffOutboundMessage(
      context.userId,
      data.sessionId,
      data.messageId,
    );
    if (meta.media_kind) {
      throw new Error("Edição disponível só para mensagens de texto.");
    }
    const created = new Date(String(message.created_at)).getTime();
    if (Number.isFinite(created) && Date.now() - created > 15 * 60 * 1000) {
      throw new Error("A Meta só permite editar mensagens até 15 minutos após o envio.");
    }
    const newText = data.text.trim();
    const edit = await editWhatsAppText(wa, session.phone as string, meta.wa_message_id!, newText);
    if (!edit.ok) {
      throw new Error(
        edit.reason?.includes("not_configured")
          ? "WhatsApp não configurado para esta linha."
          : `A Meta não aceitou a edição: ${edit.reason ?? "erro desconhecido"}`,
      );
    }
    await markMessageEditedLocally(message.id as string, newText, { edited_by: context.userId });
    await supabaseAdmin
      .from("sessions")
      .update({ last_message_at: new Date().toISOString() })
      .eq("id", session.id);
    return { ok: true };
  });

const reactMessageSchema = z.object({
  sessionId: z.string().uuid(),
  messageId: z.string().uuid(),
  emoji: z.string().max(16),
});

/** Reage (ou remove reação com emoji vazio) a uma mensagem da conversa via Meta. */
export const reactToConversationMessage = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i) => reactMessageSchema.parse(i))
  .handler(async ({ data, context }) => {
    await requireStaff(context.userId);
    await assertSessionBelongsToUserOrg(context.userId, data.sessionId);
    const orgId = await requireActiveOrganization(context.userId);
    const { data: session } = await supabaseAdmin
      .from("sessions")
      .select("id, phone, line, organization_id")
      .eq("id", data.sessionId)
      .eq("organization_id", orgId)
      .maybeSingle();
    if (!session) throw new Error("Conversa não encontrada.");
    const { data: message } = await supabaseAdmin
      .from("messages")
      .select("id, metadata")
      .eq("id", data.messageId)
      .eq("session_id", data.sessionId)
      .maybeSingle();
    if (!message) throw new Error("Mensagem não encontrada.");
    const meta = (message.metadata ?? {}) as MessageMeta;
    const waId = meta.wa_message_id?.trim();
    if (!waId) {
      throw new Error("Essa mensagem não tem id do WhatsApp para reagir.");
    }
    if (meta.deleted_at) throw new Error("Não dá para reagir a mensagem apagada.");
    const wa = {
      organizationId: orgId,
      line: session.line as "descubra" | "viagens",
    };
    const emoji = data.emoji.trim();
    const sent = await sendWhatsAppReaction(wa, session.phone as string, waId, emoji);
    if (!sent.ok) {
      throw new Error(
        sent.reason?.includes("not_configured")
          ? "WhatsApp não configurado para esta linha."
          : `A Meta não aceitou a reação: ${sent.reason ?? "erro desconhecido"}`,
      );
    }
    const { applyWhatsAppReaction } = await import("@/lib/message-revisions.server");
    await applyWhatsAppReaction(waId, emoji, "agent");
    return { ok: true };
  });

export const releaseBot = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i) => idSchema.parse(i))
  .handler(async ({ data, context }) => {
    await requireStaff(context.userId);
    await assertSessionBelongsToUserOrg(context.userId, data.id);
    const { resumeBotForSession } = await import("@/lib/handoff-resume.server");
    await resumeBotForSession(data.id, "owner");
    await supabaseAdmin
      .from("sessions")
      .update({ assigned_to: null, staff_seen_at: new Date().toISOString() })
      .eq("id", data.id);
    return { ok: true };
  });

export const assumeConversation = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i) => idSchema.parse(i))
  .handler(async ({ data, context }) => {
    await requireStaff(context.userId);
    await supabaseAdmin
      .from("sessions")
      .update({ mode: "humano", assigned_to: context.userId, staff_seen_at: new Date().toISOString() })
      .eq("id", data.id);
    return { ok: true };
  });

export const markConversationSeen = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i) => idSchema.parse(i))
  .handler(async ({ data, context }) => {
    await requireStaff(context.userId);
    const { data: row } = await supabaseAdmin
      .from("sessions")
      .select("last_message_at")
      .eq("id", data.id)
      .maybeSingle();
    const lastMs = row?.last_message_at ? new Date(row.last_message_at).getTime() : 0;
    const seenAt = new Date(Math.max(Date.now(), lastMs)).toISOString();
    await supabaseAdmin.from("sessions").update({ staff_seen_at: seenAt }).eq("id", data.id);
    return { ok: true };
  });

/** Marca como vistas todas as conversas ativas com mensagem não lida da org. */
export const markAllConversationsSeen = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await requireStaff(context.userId);
    const orgId = await requireActiveOrganization(context.userId);
    const cutoff = new Date().toISOString();
    const rows: Array<{ id: string; last_message_at: string | null; staff_seen_at: string | null }> = [];
    for (let offset = 0; ; offset += 500) {
      const { data: page, error } = await supabaseAdmin.from("sessions")
        .select("id, last_message_at, staff_seen_at").eq("organization_id", orgId)
        .is("archived_at", null).order("id").range(offset, offset + 499);
      if (error) throw new Error(error.message);
      rows.push(...(page ?? []));
      if ((page?.length ?? 0) < 500) break;
    }
    const updated = await markAttentionSeen(rows, cutoff, async (row, seenAt) => {
      let query = supabaseAdmin.from("sessions").update({ staff_seen_at: seenAt }).eq("id", row.id).eq("organization_id", orgId);
      if (row.last_message_at) query = query.eq("last_message_at", row.last_message_at);
      const { error } = await query;
      if (error) throw new Error(error.message);
    }, async (ids, seenAt) => {
      const { error } = await supabaseAdmin.from("travel_intake").update({ staff_seen_at: seenAt })
        .in("session_id", ids).is("staff_seen_at", null).lte("created_at", cutoff);
      if (error) throw new Error(error.message);
    });
    return { ok: true, updated };
  });

export const setConversationDoNotContact = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i) =>
    z
      .object({
        id: z.string().uuid(),
        active: z.boolean(),
        reason: z.enum(["declined_invite", "manual", "client_request", "deleted"]).optional(),
      })
      .parse(i),
  )
  .handler(async ({ data, context }) => {
    await requireStaff(context.userId);
    await assertSessionBelongsToUserOrg(context.userId, data.id);
    const { setDoNotContact, unsetDoNotContact } = await import("@/lib/contact-opt-out.server");
    if (data.active) await setDoNotContact(data.id, data.reason ?? "manual");
    else await unsetDoNotContact(data.id);
    return { ok: true };
  });

export const setManyDoNotContact = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i) =>
    z
      .object({
        ids: z.array(z.string().uuid()).min(1).max(200),
        reason: z.enum(["declined_invite", "manual", "client_request", "deleted"]).optional(),
      })
      .parse(i),
  )
  .handler(async ({ data, context }) => {
    await requireStaff(context.userId);
    const orgId = await requireActiveOrganization(context.userId);
    const { data: rows } = await supabaseAdmin
      .from("sessions")
      .select("id")
      .eq("organization_id", orgId)
      .in("id", data.ids);
    const allowed = (rows ?? []).map((r) => r.id as string);
    const { setDoNotContactMany } = await import("@/lib/contact-opt-out.server");
    const updated = await setDoNotContactMany(allowed, data.reason ?? "manual");
    return { ok: true, updated };
  });

export const deleteConversations = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i) =>
    z.object({ ids: z.array(z.string().uuid()).min(1).max(100) }).parse(i),
  )
  .handler(async ({ data, context }) => {
    await requireStaff(context.userId);
    const orgId = await requireActiveOrganization(context.userId);
    const { data: rows } = await supabaseAdmin
      .from("sessions")
      .select("id")
      .eq("organization_id", orgId)
      .in("id", data.ids);
    const allowed = (rows ?? []).map((r) => r.id as string);
    const { softDeleteContactsMany } = await import("@/lib/contact-opt-out.server");
    const updated = await softDeleteContactsMany(allowed);
    return { ok: true, updated };
  });

/** Garante que quem já tem template_declined entra em Não contatar. */
export const importDeclinedToOptOut = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await requireStaff(context.userId);
    const orgId = await requireActiveOrganization(context.userId);
    const updated = await backfillDeclinedToOptOut(orgId);
    return { ok: true, updated };
  });

// =========================================================
// TRIAGENS
// =========================================================
const triageFilterSchema = z
  .object({
    status: z.string().optional(),
    line: z.string().optional(),
    consultor: z.string().optional(),
    destino: z.string().optional(),
  })
  .optional();

async function hydrateTriages(rows: Array<Record<string, unknown>>) {
  const sessionIds = rows.map((t) => t.session_id as string).filter(Boolean);
  const assignedIds = rows
    .map((t) => t.assigned_to as string | null)
    .filter((x): x is string => Boolean(x));

  const [{ data: sess }, { data: profs }] = await Promise.all([
    sessionIds.length
      ? supabaseAdmin
          .from("sessions")
          .select("id, contact_name, phone, line")
          .in("id", sessionIds)
      : Promise.resolve({ data: [] as Array<{ id: string; contact_name: string | null; phone: string; line: DbLine }> }),
    assignedIds.length
      ? supabaseAdmin
          .from("profiles")
          .select("id, name")
          .in("id", assignedIds)
      : Promise.resolve({ data: [] as Array<{ id: string; name: string }> }),
  ]);
  const sMap = new Map((sess ?? []).map((s) => [s.id, s]));
  const pMap = new Map((profs ?? []).map((p) => [p.id, p]));

  return rows.map((t) => {
    const s = sMap.get(t.session_id as string);
    const p = pMap.get(t.assigned_to as string);
    const pref = (t.preferencias as Record<string, unknown>) ?? {};
    return {
      id: t.id as string,
      protocol: t.protocol as string,
      name: s?.contact_name ?? s?.phone ?? "—",
      phone: s?.phone ?? "",
      line: s ? dbToUiLine(s.line) : ("descubra_ms" as UiLine),
      destino: (t.destino as string) ?? "—",
      dataIda: (t.data_ida as string) ?? "",
      dataVolta: (t.data_volta as string) ?? "",
      viajantes: ((t.adultos as number) ?? 0) + ((t.criancas as number) ?? 0),
      faixaOrcamento: t.orcamento_brl
        ? `R$ ${Number(t.orcamento_brl).toLocaleString("pt-BR")}`
        : "Sem definir",
      origem: (t.origem as string) ?? undefined,
      preferencias:
        typeof pref === "object" && pref !== null
          ? (pref.preferencias as string | undefined) ?? undefined
          : undefined,
      status: (t.status === "aberta" ? "novo" : t.status) as TriagemStatus,
      assignedTo: (t.assigned_to as string) ?? undefined,
      assignedToName: p?.name?.trim() || undefined,
      notes: (t.notes as string) ?? undefined,
      sessionId: t.session_id as string,
      createdAt: t.created_at as string,
      updatedAt: t.updated_at as string,
    };
  });
}

async function assertTriageInUserOrg(userId: string, triageId: string): Promise<void> {
  const { data: row } = await supabaseAdmin
    .from("travel_intake")
    .select("session_id")
    .eq("id", triageId)
    .maybeSingle();
  if (!row?.session_id) throw new Error("Triagem não encontrada.");
  await assertSessionBelongsToUserOrg(userId, row.session_id as string);
}

export const fetchTriages = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i) => triageFilterSchema.parse(i) ?? {})
  .handler(async ({ data, context }) => {
    await requireStaff(context.userId);
    const orgId = await requireActiveOrganization(context.userId);
    const sessionIds = await sessionIdsForOrganization(orgId);
    if (sessionIds.length === 0) return [];

    let q = supabaseAdmin
      .from("travel_intake")
      .select(
        "id, protocol, destino, origem, status, assigned_to, created_at, updated_at, session_id, adultos, criancas, orcamento_brl, data_ida, data_volta, preferencias",
      )
      .in("session_id", sessionIds)
      .order("created_at", { ascending: false })
      .limit(500);
    if (data?.status && data.status !== "all") {
      const s = data.status === "novo" ? ["aberta", "novo"] : [data.status];
      q = q.in("status", s);
    }
    if (data?.consultor && data.consultor !== "all") q = q.eq("assigned_to", data.consultor);
    if (data?.destino) q = q.ilike("destino", `%${data.destino}%`);
    const { data: rows } = await q;
    let hydrated = await hydrateTriages((rows ?? []) as Array<Record<string, unknown>>);
    if (data?.line && data.line !== "all") hydrated = hydrated.filter((r) => r.line === data.line);
    return hydrated;
  });

const sessionIdSchema = z.object({ sessionId: z.string().uuid() });

export const fetchOpenTriageForSession = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i) => sessionIdSchema.parse(i))
  .handler(async ({ data, context }) => {
    await requireStaff(context.userId);
    await assertSessionBelongsToUserOrg(context.userId, data.sessionId);
    const { data: row } = await supabaseAdmin
      .from("travel_intake")
      .select(
        "id, protocol, destino, origem, status, assigned_to, created_at, updated_at, session_id, adultos, criancas, orcamento_brl, data_ida, data_volta, preferencias, staff_seen_at",
      )
      .eq("session_id", data.sessionId)
      .in("status", ["aberta", "novo", "atribuido", "contactado", "proposta_enviada"])
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (!row) return null;
    const hyd = await hydrateTriages([row as Record<string, unknown>]);
    const item = hyd[0];
    if (!item) return null;
    const pref = (row.preferencias as Record<string, unknown>) ?? {};
    const notes = typeof pref.notes === "string" ? pref.notes : undefined;
    return { ...item, notes, staffSeenAt: row.staff_seen_at as string | null };
  });

export const fetchTriage = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i) => idSchema.parse(i))
  .handler(async ({ data, context }) => {
    await requireStaff(context.userId);
    const { data: row } = await supabaseAdmin
      .from("travel_intake")
      .select(
        "id, protocol, destino, origem, status, assigned_to, created_at, updated_at, session_id, adultos, criancas, orcamento_brl, data_ida, data_volta, preferencias",
      )
      .eq("id", data.id)
      .maybeSingle();
    if (!row) return null;
    await assertTriageInUserOrg(context.userId, data.id);
    const hyd = await hydrateTriages([row as Record<string, unknown>]);
    return hyd[0];
  });

const updateTriageSchema = z.object({
  id: z.string().uuid(),
  status: z.string().optional(),
  assignedTo: z.string().nullable().optional(),
  notes: z.string().max(4000).optional(),
});

export const updateTriage = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i) => updateTriageSchema.parse(i))
  .handler(async ({ data, context }) => {
    await requireStaff(context.userId);
    await assertTriageInUserOrg(context.userId, data.id);
    const patch: Record<string, unknown> = {};
    if (data.status !== undefined)
      patch.status = data.status === "novo" ? "aberta" : data.status;
    if (data.assignedTo !== undefined) patch.assigned_to = data.assignedTo;
    // notes column doesn't exist in DB — armazenamos no preferencias.notes
    if (data.notes !== undefined) {
      const { data: cur } = await supabaseAdmin
        .from("travel_intake")
        .select("preferencias")
        .eq("id", data.id)
        .maybeSingle();
      const pref = ((cur?.preferencias as Record<string, unknown>) ?? {}) as Record<string, unknown>;
      pref.notes = data.notes;
      patch.preferencias = pref as never;
    }
    const { error } = await supabaseAdmin
      .from("travel_intake")
      .update(patch as never)
      .eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

// =========================================================
// CANAL (channel_posts)
// =========================================================
export const fetchChannelPosts = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await requireStaff(context.userId);
    const orgId = await requireActiveOrganization(context.userId);
    const { data: org } = await supabaseAdmin
      .from("organizations")
      .select("is_guata")
      .eq("id", orgId)
      .maybeSingle();
    if (!org?.is_guata) return [];

    const { data } = await supabaseAdmin
      .from("channel_posts")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(200);
    return (data ?? []).map((p) => {
      const meta = (p.metadata ?? {}) as Record<string, unknown>;
      return {
        id: p.id,
        eventId: p.external_id ?? p.id,
        thumbnail:
          p.image_url ??
          "https://images.unsplash.com/photo-1530789253388-582c481c54b0?w=600&h=400&fit=crop",
        title: p.title,
        eventDate: p.event_starts_at ?? p.created_at,
        city: (meta.city as string) ?? (meta.location as string) ?? "",
        link: p.link_url ?? "",
        body: p.body,
        status: p.status === "arquivado" ? "ignorado" : p.status,
        createdAt: p.created_at,
      };
    });
  });

const updatePostSchema = z.object({
  id: z.string().uuid(),
  status: z.string(),
});
export const updateChannelPost = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i) => updatePostSchema.parse(i))
  .handler(async ({ data, context }) => {
    await requireStaff(context.userId);
    const dbStatus = uiToDbStatusPost(data.status);
    const patch: Record<string, unknown> = { status: dbStatus };
    if (dbStatus === "publicado") {
      patch.approved_by = context.userId;
      patch.approved_at = new Date().toISOString();
    }
    const { error } = await supabaseAdmin
      .from("channel_posts")
      .update(patch as never)
      .eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

// =========================================================
// SETTINGS
// =========================================================
import { isDescubraConfigured } from "@/integrations/descubra/admin.server";
import { isMetaConfigured } from "@/lib/meta-send.server";

export const fetchSettings = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await requireStaff(context.userId);
    const orgId = await requireActiveOrganization(context.userId);
    let { data: s } = await supabaseAdmin
      .from("channel_settings")
      .select("*")
      .eq("organization_id", orgId)
      .maybeSingle();
    if (!s) {
      const ins = await supabaseAdmin
        .from("channel_settings")
        .insert({ organization_id: orgId, singleton: false })
        .select("*")
        .single();
      s = ins.data ?? null;
    }

    const { data: org } = await supabaseAdmin
      .from("organizations")
      .select("is_guata, use_descubra_kb")
      .eq("id", orgId)
      .maybeSingle();

    return {
      organizationId: orgId,
      isGuataOrg: Boolean(org?.is_guata),
      useDescubraKb: Boolean(org?.use_descubra_kb),
      metaStatus: ((await isMetaConfigured(orgId, "descubra")) ? "conectado" : "desconectado") as
        | "conectado"
        | "desconectado",
      metaConfiguredDescubra: await isMetaConfigured(orgId, "descubra"),
      metaConfiguredViagens: await isMetaConfigured(orgId, "viagens"),
      descubraSupabaseConfigured: isDescubraConfigured(),
      descubraWebhookSecretConfigured: Boolean(process.env.DESCUBRA_WEBHOOK_SECRET),
      descubraCanalWebhookReady: Boolean(process.env.DESCUBRA_WEBHOOK_SECRET),
      personaDescubra: s?.persona_descubra ?? "",
      personaViagens: s?.persona_viagens ?? "",
      horarioAtendimento: s?.horario_atendimento ?? "",
      mensagemForaHorario: s?.mensagem_fora_horario ?? "",
      mensagemHumano: s?.mensagem_humano ?? "",
    };
  });

const settingsPatchSchema = z.object({
  personaDescubra: z.string().max(4000).optional(),
  personaViagens: z.string().max(4000).optional(),
  horarioAtendimento: z.string().max(200).optional(),
  mensagemForaHorario: z.string().max(2000).optional(),
  mensagemHumano: z.string().max(2000).optional(),
});
export const updateSettings = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i) => settingsPatchSchema.parse(i))
  .handler(async ({ data, context }) => {
    await requireStaff(context.userId);
    const orgId = await requireActiveOrganization(context.userId);
    const patch: Record<string, unknown> = {};
    if (data.personaDescubra !== undefined) patch.persona_descubra = data.personaDescubra;
    if (data.personaViagens !== undefined) patch.persona_viagens = data.personaViagens;
    if (data.horarioAtendimento !== undefined) patch.horario_atendimento = data.horarioAtendimento;
    if (data.mensagemForaHorario !== undefined) patch.mensagem_fora_horario = data.mensagemForaHorario;
    if (data.mensagemHumano !== undefined) patch.mensagem_humano = data.mensagemHumano;

    const { data: existing } = await supabaseAdmin
      .from("channel_settings")
      .select("id")
      .eq("organization_id", orgId)
      .maybeSingle();
    if (existing) {
      const { error } = await supabaseAdmin
        .from("channel_settings")
        .update(patch as never)
        .eq("id", existing.id);
      if (error) throw new Error(error.message);
    } else {
      const { error } = await supabaseAdmin
        .from("channel_settings")
        .insert({ ...patch, organization_id: orgId, singleton: false } as never);
      if (error) throw new Error(error.message);
    }
    return { ok: true };
  });

// =========================================================
// AGENCY SERVICES
// =========================================================
export const fetchServices = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await requireStaff(context.userId);
    const orgId = await requireActiveOrganization(context.userId);
    const { data: org } = await supabaseAdmin
      .from("organizations")
      .select("is_guata")
      .eq("id", orgId)
      .maybeSingle();
    if (!org?.is_guata) return [];

    const { data } = await supabaseAdmin
      .from("agency_services")
      .select("*")
      .order("nome", { ascending: true });
    return (data ?? []).map((s) => ({
      id: s.id,
      nome: s.nome,
      descricao: s.descricao ?? "",
      categoria: s.categoria ?? "",
      keywords: (s.keywords ?? []) as string[],
      ativo: s.ativo,
    }));
  });

const upsertServiceSchema = z.object({
  id: z.string().optional(),
  nome: z.string().min(1).max(200),
  descricao: z.string().max(2000).optional().default(""),
  categoria: z.string().max(100).optional().default(""),
  keywords: z.array(z.string().min(1).max(60)).max(40).optional().default([]),
  ativo: z.boolean().default(true),
});
export const upsertService = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i) => upsertServiceSchema.parse(i))
  .handler(async ({ data, context }) => {
    await requireStaff(context.userId);
    if (data.id) {
      const { error } = await supabaseAdmin
        .from("agency_services")
        .update({
          nome: data.nome,
          descricao: data.descricao,
          categoria: data.categoria,
          keywords: data.keywords,
          ativo: data.ativo,
        })
        .eq("id", data.id);
      if (error) throw new Error(error.message);
      return { id: data.id };
    }
    const { data: ins, error } = await supabaseAdmin
      .from("agency_services")
      .insert({
        nome: data.nome,
        descricao: data.descricao,
        categoria: data.categoria,
        keywords: data.keywords,
        ativo: data.ativo,
      })
      .select("id")
      .single();
    if (error) throw new Error(error.message);
    return { id: ins.id };
  });

export const deleteService = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i) => idSchema.parse(i))
  .handler(async ({ data, context }) => {
    await requireStaff(context.userId);
    const { error } = await supabaseAdmin
      .from("agency_services")
      .delete()
      .eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

// =========================================================
// STAFF (consultores para o select de "Atribuir consultor")
// =========================================================
export const fetchStaff = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await requireStaff(context.userId);
    const orgId = await requireActiveOrganization(context.userId);
    const { data: members } = await supabaseAdmin
      .from("organization_members")
      .select("user_id")
      .eq("organization_id", orgId);
    const memberIds = new Set((members ?? []).map((m) => m.user_id as string));
    if (!memberIds.size) return [] as Array<{ id: string; name: string; role: string }>;

    const { data: roles } = await supabaseAdmin
      .from("user_roles")
      .select("user_id, role")
      .in("user_id", [...memberIds]);
    const ids = (roles ?? []).map((r) => r.user_id).filter((id) => memberIds.has(id));
    if (!ids.length) return [] as Array<{ id: string; name: string; role: string }>;
    const { data: profs } = await supabaseAdmin
      .from("profiles")
      .select("id, name")
      .in("id", ids);
    const roleByUser = new Map((roles ?? []).map((r) => [r.user_id, r.role]));
    return (profs ?? []).map((p) => ({
      id: p.id,
      name: p.name?.trim() || "Consultor",
      role: roleByUser.get(p.id) ?? "consultor",
    }));
  });

export { resolveStaffName };
