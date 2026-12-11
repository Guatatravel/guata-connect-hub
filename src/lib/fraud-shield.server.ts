/** Guatá Shield — acesso ao banco (server-only). Admin vê pacote da flag; não lê WhatsApp. */
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import {
  FRAUD_REASONS,
  type FraudReason,
  extractIdentifiers,
  hashIdentifier,
  maskCard,
} from "@/lib/fraud-shield.shared";
import { CHAT_MEDIA_BUCKET, mediaKindFromMime } from "@/lib/chat-media.server";

export type FraudMatch = {
  count: number;
  agencies: number;
  reasons: string[];
  lastAt: string;
  ownAgency: boolean;
  guataValidated: boolean;
};

export type ShieldEvidenceItem = {
  path: string;
  mime: string;
  kind: string;
  filename: string;
  at: string;
};

export type ShieldEvidenceUpload = {
  base64: string;
  mime: string;
  filename: string;
};

const MAX_EVIDENCE_BYTES = 25 * 1024 * 1024;
const ALLOWED_MIME_PREFIXES = ["image/", "audio/", "video/"];
const ALLOWED_MIME_EXACT = new Set([
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.ms-excel",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "text/plain",
]);

function assertAllowedMime(mime: string) {
  const m = mime.toLowerCase().split(";")[0]!.trim();
  if (ALLOWED_MIME_PREFIXES.some((p) => m.startsWith(p)) || ALLOWED_MIME_EXACT.has(m)) return m;
  throw new Error(`Tipo de arquivo não permitido: ${mime}`);
}

export async function isOrgShieldEnabled(organizationId: string): Promise<boolean> {
  const { data } = await supabaseAdmin
    .from("organizations")
    .select("shield_enabled_at")
    .eq("id", organizationId)
    .maybeSingle();
  const raw = (data as { shield_enabled_at?: string | null } | null)?.shield_enabled_at;
  return typeof raw === "string" && raw.length > 0;
}

export async function setOrgShieldEnabled(
  organizationId: string,
  enabled: boolean,
): Promise<{ shieldEnabledAt: string | null }> {
  const shield_enabled_at = enabled ? new Date().toISOString() : null;
  const { error } = await supabaseAdmin
    .from("organizations")
    .update({ shield_enabled_at, updated_at: new Date().toISOString() } as never)
    .eq("id", organizationId);
  if (error) throw new Error(error.message);
  return { shieldEnabledAt: shield_enabled_at };
}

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
    .select("organization_id, reason, created_at, status")
    .is("revoked_at", null)
    .neq("status", "rejeitado")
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
    guataValidated: data.some((r) => r.status === "validado_guata"),
  };
}

/** Checa telefone + CPF/cartão (texto e/ou OCR). Só se a agência ativou o Shield. */
export async function checkInboundForFraud(
  organizationId: string,
  phone: string,
  text: string,
  extra?: { cpfs?: string[]; cards?: string[]; docs?: string[] },
) {
  if (!(await isOrgShieldEnabled(organizationId))) return null;
  const ids = extractIdentifiers(text);
  return findFraudMatches(organizationId, {
    phone,
    cpfs: [...ids.cpfs, ...(extra?.cpfs ?? [])],
    cards: [...ids.cards, ...(extra?.cards ?? [])],
    docs: extra?.docs ?? [],
  });
}

async function storeShieldEvidence(
  organizationId: string,
  uploads: ShieldEvidenceUpload[],
): Promise<ShieldEvidenceItem[]> {
  const out: ShieldEvidenceItem[] = [];
  const at = new Date().toISOString();
  for (const file of uploads) {
    const mime = assertAllowedMime(file.mime);
    const bytes = Uint8Array.from(atob(file.base64), (c) => c.charCodeAt(0));
    if (bytes.length === 0) continue;
    if (bytes.length > MAX_EVIDENCE_BYTES) {
      throw new Error(`Arquivo maior que 25 MB: ${file.filename || "anexo"}`);
    }
    const safeName = (file.filename || "anexo").replace(/[^\w.\-]+/g, "_").slice(0, 120);
    const kind = mediaKindFromMime(mime);
    const path = `shield/${organizationId}/${Date.now()}-${crypto.randomUUID()}-${safeName}`;
    const { error } = await supabaseAdmin.storage.from(CHAT_MEDIA_BUCKET).upload(path, bytes, {
      contentType: mime,
      upsert: false,
    });
    if (error) throw new Error(`Falha ao guardar anexo: ${error.message}`);
    out.push({ path, mime, kind, filename: safeName, at });
  }
  return out;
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
  evidenceUploads?: ShieldEvidenceUpload[] | undefined;
}) {
  if (!(await isOrgShieldEnabled(input.organizationId))) {
    throw new Error("Ative o Guatá Shield em Configurações para sinalizar risco.");
  }
  const { data: sess } = await supabaseAdmin
    .from("sessions")
    .select("phone, intake_data")
    .eq("id", input.sessionId)
    .maybeSingle();
  if (!sess) throw new Error("Conversa não encontrada.");

  // Só o que a agência anexou de propósito — não copia o WhatsApp inteiro.
  const evidence = await storeShieldEvidence(input.organizationId, input.evidenceUploads ?? []);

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
    status: "pendente",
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

/**
 * Admin Guatá registra golpe na lista sem abrir conversa de agência.
 * Vai sob a org Guatá, já validado, só com hashes + anexos explícitos.
 */
export async function createAdminFraudFlag(input: {
  userId: string;
  reason: FraudReason;
  notes?: string | undefined;
  phone?: string | undefined;
  cpf?: string | undefined;
  card?: string | undefined;
  document?: string | undefined;
  evidenceUploads?: ShieldEvidenceUpload[] | undefined;
  adminNotes?: string | undefined;
}) {
  const hasIdentifier = Boolean(
    input.phone?.trim() ||
      input.cpf?.trim() ||
      input.card?.trim() ||
      input.document?.trim() ||
      (input.evidenceUploads && input.evidenceUploads.length > 0),
  );
  if (!hasIdentifier) {
    throw new Error("Informe telefone, CPF, cartão, documento ou pelo menos um anexo.");
  }

  const { getGuataOrganizationId } = await import("@/lib/organizations.server");
  const organizationId = await getGuataOrganizationId();
  const evidence = await storeShieldEvidence(organizationId, input.evidenceUploads ?? []);
  const now = new Date().toISOString();

  const row = {
    organization_id: organizationId,
    session_id: null,
    created_by: input.userId,
    reason: input.reason,
    notes: input.notes?.slice(0, 2000) ?? null,
    phone_hash: await hashIdentifier("phone", input.phone),
    cpf_hash: await hashIdentifier("cpf", input.cpf),
    card_hash: await hashIdentifier("card", input.card),
    card_masked: input.card ? maskCard(input.card) : null,
    document_hash: await hashIdentifier("doc", input.document),
    evidence: evidence as never,
    status: "validado_guata",
    validated_by: input.userId,
    validated_at: now,
    admin_notes: input.adminNotes?.slice(0, 2000) ?? null,
  };
  const { error } = await supabaseAdmin.from("fraud_flags").insert(row);
  if (error) throw new Error("Não foi possível salvar a sinalização Guatá.");
}

export async function listSessionFlags(organizationId: string, sessionId: string) {
  const { data } = await supabaseAdmin
    .from("fraud_flags")
    .select("id, reason, notes, card_masked, created_at, revoked_at, status, evidence")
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
    status: (r.status as string) || "pendente",
    evidenceCount: Array.isArray(r.evidence) ? r.evidence.length : 0,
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

export async function listAdminFraudFlags(filter: "pendente" | "validado_guata" | "rejeitado" | "all") {
  let q = supabaseAdmin
    .from("fraud_flags")
    .select(
      "id, organization_id, session_id, reason, notes, card_masked, created_at, revoked_at, status, validated_at, admin_notes, evidence, phone_hash, cpf_hash, document_hash, card_hash",
    )
    .is("revoked_at", null)
    .order("created_at", { ascending: false })
    .limit(100);
  if (filter !== "all") q = q.eq("status", filter);
  const { data, error } = await q;
  if (error) throw new Error(error.message);
  const orgIds = [...new Set((data ?? []).map((r) => r.organization_id))];
  const orgNames = new Map<string, string>();
  if (orgIds.length) {
    const { data: orgs } = await supabaseAdmin.from("organizations").select("id, name").in("id", orgIds);
    for (const o of orgs ?? []) orgNames.set(o.id, o.name);
  }
  return (data ?? []).map((r) => {
    const evidence = Array.isArray(r.evidence) ? (r.evidence as ShieldEvidenceItem[]) : [];
    const reasonKey = (Object.keys(FRAUD_REASONS).includes(r.reason)
      ? r.reason
      : "outro") as FraudReason;
    return {
      id: r.id,
      organizationId: r.organization_id,
      organizationName: orgNames.get(r.organization_id) ?? "Agência",
      sessionId: r.session_id,
      reasonKey,
      reason: FRAUD_REASONS[reasonKey] ?? r.reason,
      notes: r.notes,
      cardMasked: r.card_masked,
      createdAt: r.created_at,
      status: (r.status as string) || "pendente",
      validatedAt: r.validated_at,
      adminNotes: r.admin_notes,
      hasPhoneHash: Boolean(r.phone_hash),
      hasCpfHash: Boolean(r.cpf_hash),
      hasDocHash: Boolean(r.document_hash),
      hasCardHash: Boolean(r.card_hash),
      evidence: evidence.map((e) => ({
        path: e.path,
        mime: e.mime,
        kind: e.kind,
        filename: e.filename,
        at: e.at,
      })),
    };
  });
}

/** Admin edita pacote da sinalização (hashes novos / notas / anexos adicionais). */
export async function updateAdminFraudFlag(input: {
  flagId: string;
  userId: string;
  reason: FraudReason;
  notes?: string | undefined;
  phone?: string | undefined;
  cpf?: string | undefined;
  card?: string | undefined;
  document?: string | undefined;
  adminNotes?: string | undefined;
  evidenceUploads?: ShieldEvidenceUpload[] | undefined;
  clearPhone?: boolean;
  clearCpf?: boolean;
  clearCard?: boolean;
  clearDocument?: boolean;
}) {
  const { data: existing, error: loadErr } = await supabaseAdmin
    .from("fraud_flags")
    .select("id, organization_id, evidence")
    .eq("id", input.flagId)
    .maybeSingle();
  if (loadErr || !existing) throw new Error("Sinalização não encontrada.");

  const prevEvidence = Array.isArray(existing.evidence)
    ? (existing.evidence as ShieldEvidenceItem[])
    : [];
  const added = await storeShieldEvidence(
    existing.organization_id as string,
    input.evidenceUploads ?? [],
  );

  const patch: Record<string, unknown> = {
    reason: input.reason,
    notes: input.notes?.slice(0, 2000) ?? null,
    admin_notes: input.adminNotes?.slice(0, 2000) ?? null,
    evidence: [...prevEvidence, ...added] as never,
  };

  if (input.clearPhone) patch["phone_hash"] = null;
  else if (input.phone?.trim()) patch["phone_hash"] = await hashIdentifier("phone", input.phone);

  if (input.clearCpf) patch["cpf_hash"] = null;
  else if (input.cpf?.trim()) patch["cpf_hash"] = await hashIdentifier("cpf", input.cpf);

  if (input.clearCard) {
    patch["card_hash"] = null;
    patch["card_masked"] = null;
  } else if (input.card?.trim()) {
    patch["card_hash"] = await hashIdentifier("card", input.card);
    patch["card_masked"] = maskCard(input.card);
  }

  if (input.clearDocument) patch["document_hash"] = null;
  else if (input.document?.trim()) {
    patch["document_hash"] = await hashIdentifier("doc", input.document);
  }

  const { error } = await supabaseAdmin
    .from("fraud_flags")
    .update(patch as never)
    .eq("id", input.flagId);
  if (error) throw new Error("Não foi possível editar a sinalização.");
}

export async function setFraudFlagStatus(input: {
  flagId: string;
  status: "validado_guata" | "rejeitado" | "pendente";
  adminUserId: string;
  adminNotes?: string;
}) {
  const patch: Record<string, unknown> = {
    status: input.status,
    admin_notes: input.adminNotes?.slice(0, 2000) ?? null,
  };
  if (input.status === "validado_guata") {
    patch["validated_by"] = input.adminUserId;
    patch["validated_at"] = new Date().toISOString();
  } else if (input.status === "rejeitado") {
    patch["validated_by"] = input.adminUserId;
    patch["validated_at"] = new Date().toISOString();
  } else {
    patch["validated_by"] = null;
    patch["validated_at"] = null;
  }
  const { error } = await supabaseAdmin
    .from("fraud_flags")
    .update(patch as never)
    .eq("id", input.flagId);
  if (error) throw new Error("Não foi possível atualizar a sinalização.");
}
