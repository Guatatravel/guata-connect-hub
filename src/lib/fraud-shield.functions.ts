import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { FRAUD_REASONS } from "@/lib/fraud-shield.shared";

const reasonKeys = Object.keys(FRAUD_REASONS) as [keyof typeof FRAUD_REASONS, ...(keyof typeof FRAUD_REASONS)[]];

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
    const { findFraudMatches, listSessionFlags } = await import("@/lib/fraud-shield.server");
    const { data: sess } = await supabaseAdmin
      .from("sessions")
      .select("phone")
      .eq("id", data.sessionId)
      .maybeSingle();
    const [match, flags] = await Promise.all([
      findFraudMatches(orgId, { phone: sess?.phone ?? null }),
      listSessionFlags(orgId, data.sessionId),
    ]);
    return { match, flags };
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
