/** Guatá Shield — acesso ao banco (server-only). Outras agências só veem motivo e data. */
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import {
  FRAUD_REASONS,
  type FraudReason,
  extractIdentifiers,
  hashIdentifier,
  maskCard,
} from "@/lib/fraud-shield.shared";

export type FraudMatch = {
  count: number;
  agencies: number;
  reasons: string[];
  lastAt: string;
  ownAgency: boolean;
};

export async function findFraudMatches(
  organizationId: string | null,
  input: { phone?: string | null; cpfs?: string[]; cards?: string[]; docs?: string[] },
): Promise<FraudMatch | null> {
  const ors: string[] = [];
  const ph = await hashIdentifier("phone", input.phone);
  if (ph) ors.push(`phone_hash.eq.${ph}`);
  for (const c of input.cpfs ?? []) {
    const h = await hashIdentifier("cpf", c);
    if (h) ors.push(`cpf_hash.eq.${h}`);
  }
  for (const c of input.cards ?? []) {
    const h = await hashIdentifier("card", c);
    if (h) ors.push(`card_hash.eq.${h}`);
  }
  for (const c of input.docs ?? []) {
    const h = await hashIdentifier("doc", c);
    if (h) ors.push(`document_hash.eq.${h}`);
  }
  if (ors.length === 0) return null;
  const { data, error } = await supabaseAdmin
    .from("fraud_flags")
    .select("organization_id, reason, created_at")
    .is("revoked_at", null)
    .or(ors.join(","))
    .order("created_at", { ascending: false })
    .limit(50);
  if (error) {
    console.error("[shield] busca:", error.message);
    return null;
  }
  if (!data || data.length === 0) return null;
  const reasons = [
    ...new Set(data.map((r) => FRAUD_REASONS[r.reason as FraudReason] ?? r.reason)),
  ];
  return {
    count: data.length,
    agencies: new Set(data.map((r) => r.organization_id)).size,
    reasons,
    lastAt: data[0]?.created_at ?? new Date().toISOString(),
    ownAgency: data.some((r) => r.organization_id === organizationId),
  };
}

/** Checa telefone + CPF/cartão digitados na mensagem. */
export async function checkInboundForFraud(organizationId: string, phone: string, text: string) {
  const ids = extractIdentifiers(text);
  return findFraudMatches(organizationId, { phone, cpfs: ids.cpfs, cards: ids.cards });
}

export async function createFraudFlag(input: {
  organizationId: string;
  sessionId: string;
  userId: string;
  reason: FraudReason;
  notes?: string | undefined;
  cpf?: string | undefined;
  card?: string | undefined;
  document?: string | undefined;
}) {
  const { data: sess } = await supabaseAdmin
    .from("sessions")
    .select("phone, intake_data")
    .eq("id", input.sessionId)
    .maybeSingle();
  if (!sess) throw new Error("Conversa não encontrada.");
  // Provas: mídias e trechos recentes da conversa (ficam no histórico da própria agência).
  const { data: msgs } = await supabaseAdmin
    .from("messages")
    .select("id, text, metadata, created_at")
    .eq("session_id", input.sessionId)
    .eq("direction", "in")
    .order("created_at", { ascending: false })
    .limit(30);
  const evidence = (msgs ?? []).map((m) => {
    const meta = (m.metadata ?? {}) as Record<string, unknown>;
    return {
      message_id: m.id,
      at: m.created_at,
      text: String(m.text ?? "").slice(0, 300),
      ...(typeof meta["media_path"] === "string" ? { media_path: meta["media_path"] } : {}),
    };
  });
  const row = {
    organization_id: input.organizationId,
    session_id: input.sessionId,
    created_by: input.userId,
    reason: input.reason,
    notes: input.notes?.slice(0, 2000) ?? null,
    phone_hash: await hashIdentifier("phone", sess.phone),
    cpf_hash: await hashIdentifier("cpf", input.cpf),
    card_hash: await hashIdentifier("card", input.card),
    card_masked: input.card ? maskCard(input.card) : null,
    document_hash: await hashIdentifier("doc", input.document),
    evidence: evidence as never,
  };
  const { error } = await supabaseAdmin.from("fraud_flags").insert(row);
  if (error) throw new Error("Não foi possível salvar a sinalização.");
  const intake = { ...((sess.intake_data ?? {}) as Record<string, unknown>) };
  intake["fraud_flagged_at"] = new Date().toISOString();
  await supabaseAdmin
    .from("sessions")
    .update({ mode: "humano", intake_data: intake as never })
    .eq("id", input.sessionId);
}

export async function listSessionFlags(organizationId: string, sessionId: string) {
  const { data } = await supabaseAdmin
    .from("fraud_flags")
    .select("id, reason, notes, card_masked, created_at, revoked_at")
    .eq("organization_id", organizationId)
    .eq("session_id", sessionId)
    .order("created_at", { ascending: false });
  return (data ?? []).map((r) => ({
    id: r.id,
    reason: FRAUD_REASONS[r.reason as FraudReason] ?? r.reason,
    notes: r.notes,
    cardMasked: r.card_masked,
    createdAt: r.created_at,
    revoked: Boolean(r.revoked_at),
  }));
}

export async function revokeFraudFlag(organizationId: string, flagId: string) {
  const { error } = await supabaseAdmin
    .from("fraud_flags")
    .update({ revoked_at: new Date().toISOString() })
    .eq("id", flagId)
    .eq("organization_id", organizationId);
  if (error) throw new Error("Não foi possível retirar a sinalização.");
}
