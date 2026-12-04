import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { FRAUD_REASONS } from "@/lib/fraud-shield.shared";

const reasonKeys = Object.keys(FRAUD_REASONS) as [keyof typeof FRAUD_REASONS, ...(keyof typeof FRAUD_REASONS)[]];

const evidenceUploadSchema = z.object({
  base64: z.string().min(1),
  mime: z.string().min(3).max(120),
  filename: z.string().trim().max(180),
});

async function requirePlatformAdmin(userId: string) {
  const { getPanelAuthContext } = await import("@/lib/auth-context.server");
  const ctx = await getPanelAuthContext(userId);
  if (!ctx.isPlatformAdmin) throw new Error("Acesso restrito à administração Guatá.");
  return ctx;
}

export const fetchOrgShieldSettings = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { requireActiveOrganization } = await import("@/lib/auth-context.server");
    const orgId = await requireActiveOrganization(context.userId);
    const { isOrgShieldEnabled } = await import("@/lib/fraud-shield.server");
    const enabled = await isOrgShieldEnabled(orgId);
    return { enabled };
  });

export const setOrgShieldSettings = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i) => z.object({ enabled: z.boolean() }).parse(i))
  .handler(async ({ data, context }) => {
    const { requireActiveOrganization } = await import("@/lib/auth-context.server");
    const orgId = await requireActiveOrganization(context.userId);
    const { setOrgShieldEnabled } = await import("@/lib/fraud-shield.server");
    const r = await setOrgShieldEnabled(orgId, data.enabled);
    return { enabled: Boolean(r.shieldEnabledAt) };
  });

export const fetchSessionShield = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i) => z.object({ sessionId: z.string().uuid() }).parse(i))
  .handler(async ({ data, context }) => {
    const { assertSessionBelongsToUserOrg, requireActiveOrganization } = await import(
      "@/lib/auth-context.server"
    );
    await assertSessionBelongsToUserOrg(context.userId, data.sessionId);
    const orgId = await requireActiveOrganization(context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { findFraudMatches, listSessionFlags, isOrgShieldEnabled } = await import(
      "@/lib/fraud-shield.server"
    );
    const enabled = await isOrgShieldEnabled(orgId);
    const { data: sess } = await supabaseAdmin
      .from("sessions")
      .select("phone")
      .eq("id", data.sessionId)
      .maybeSingle();
    const [match, flags] = await Promise.all([
      enabled ? findFraudMatches(orgId, { phone: sess?.phone ?? null }) : Promise.resolve(null),
      listSessionFlags(orgId, data.sessionId),
    ]);
    return { enabled, match, flags };
  });

export const flagSessionRisk = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i) =>
    z
      .object({
        sessionId: z.string().uuid(),
        reason: z.enum(reasonKeys),
        notes: z.string().trim().max(2000).optional(),
        cpf: z.string().trim().max(20).optional(),
        card: z.string().trim().max(25).optional(),
        document: z.string().trim().max(30).optional(),
        evidence: z.array(evidenceUploadSchema).max(40).optional(),
      })
      .parse(i),
  )
  .handler(async ({ data, context }) => {
    const { assertSessionBelongsToUserOrg, requireActiveOrganization } = await import(
      "@/lib/auth-context.server"
    );
    await assertSessionBelongsToUserOrg(context.userId, data.sessionId);
    const orgId = await requireActiveOrganization(context.userId);
    const { createFraudFlag } = await import("@/lib/fraud-shield.server");
    await createFraudFlag({
      organizationId: orgId,
      sessionId: data.sessionId,
      userId: context.userId,
      reason: data.reason,
      notes: data.notes || undefined,
      cpf: data.cpf || undefined,
      card: data.card || undefined,
      document: data.document || undefined,
      evidenceUploads: data.evidence,
    });
    return { ok: true };
  });

export const revokeSessionFlag = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i) => z.object({ flagId: z.string().uuid() }).parse(i))
  .handler(async ({ data, context }) => {
    const { requireActiveOrganization } = await import("@/lib/auth-context.server");
    const orgId = await requireActiveOrganization(context.userId);
    const { revokeFraudFlag } = await import("@/lib/fraud-shield.server");
    await revokeFraudFlag(orgId, data.flagId);
    return { ok: true };
  });

export const listAdminShieldFlags = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i) =>
    z
      .object({
        filter: z.enum(["pendente", "validado_guata", "rejeitado", "all"]).default("pendente"),
      })
      .parse(i),
  )
  .handler(async ({ data, context }) => {
    await requirePlatformAdmin(context.userId);
    const { listAdminFraudFlags } = await import("@/lib/fraud-shield.server");
    return { flags: await listAdminFraudFlags(data.filter) };
  });

export const reviewAdminShieldFlag = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i) =>
    z
      .object({
        flagId: z.string().uuid(),
        status: z.enum(["validado_guata", "rejeitado", "pendente"]),
        adminNotes: z.string().trim().max(2000).optional(),
      })
      .parse(i),
  )
  .handler(async ({ data, context }) => {
    await requirePlatformAdmin(context.userId);
    const { setFraudFlagStatus } = await import("@/lib/fraud-shield.server");
    await setFraudFlagStatus({
      flagId: data.flagId,
      status: data.status,
      adminUserId: context.userId,
      adminNotes: data.adminNotes,
    });
    return { ok: true };
  });

/** Admin Guatá cria sinalização validada sem acessar WhatsApp de agência. */
export const createAdminShieldFlag = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i) =>
    z
      .object({
        reason: z.enum(reasonKeys),
        notes: z.string().trim().max(2000).optional(),
        phone: z.string().trim().max(25).optional(),
        cpf: z.string().trim().max(20).optional(),
        card: z.string().trim().max(25).optional(),
        document: z.string().trim().max(30).optional(),
        adminNotes: z.string().trim().max(2000).optional(),
        evidence: z.array(evidenceUploadSchema).max(40).optional(),
      })
      .parse(i),
  )
  .handler(async ({ data, context }) => {
    await requirePlatformAdmin(context.userId);
    const { createAdminFraudFlag } = await import("@/lib/fraud-shield.server");
    await createAdminFraudFlag({
      userId: context.userId,
      reason: data.reason,
      notes: data.notes || undefined,
      phone: data.phone || undefined,
      cpf: data.cpf || undefined,
      card: data.card || undefined,
      document: data.document || undefined,
      adminNotes: data.adminNotes || undefined,
      evidenceUploads: data.evidence,
    });
    return { ok: true };
  });

export const updateAdminShieldFlag = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i) =>
    z
      .object({
        flagId: z.string().uuid(),
        reason: z.enum(reasonKeys),
        notes: z.string().trim().max(2000).optional(),
        phone: z.string().trim().max(25).optional(),
        cpf: z.string().trim().max(20).optional(),
        card: z.string().trim().max(25).optional(),
        document: z.string().trim().max(30).optional(),
        adminNotes: z.string().trim().max(2000).optional(),
        evidence: z.array(evidenceUploadSchema).max(40).optional(),
        clearPhone: z.boolean().optional(),
        clearCpf: z.boolean().optional(),
        clearCard: z.boolean().optional(),
        clearDocument: z.boolean().optional(),
      })
      .parse(i),
  )
  .handler(async ({ data, context }) => {
    await requirePlatformAdmin(context.userId);
    const { updateAdminFraudFlag } = await import("@/lib/fraud-shield.server");
    await updateAdminFraudFlag({
      flagId: data.flagId,
      userId: context.userId,
      reason: data.reason,
      notes: data.notes || undefined,
      phone: data.phone || undefined,
      cpf: data.cpf || undefined,
      card: data.card || undefined,
      document: data.document || undefined,
      adminNotes: data.adminNotes || undefined,
      evidenceUploads: data.evidence,
      clearPhone: data.clearPhone,
      clearCpf: data.clearCpf,
      clearCard: data.clearCard,
      clearDocument: data.clearDocument,
    });
    return { ok: true };
  });

export const signedShieldEvidenceUrl = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i) => z.object({ path: z.string().min(3).max(500) }).parse(i))
  .handler(async ({ data, context }) => {
    await requirePlatformAdmin(context.userId);
    if (!data.path.startsWith("shield/")) throw new Error("Anexo inválido.");
    const { signedChatMediaUrl } = await import("@/lib/chat-media.server");
    const url = await signedChatMediaUrl(data.path, 60 * 30);
    if (!url) throw new Error("Não foi possível abrir o anexo.");
    return { url };
  });
