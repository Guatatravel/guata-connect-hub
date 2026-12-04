import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

/** Público: login/landing — logo da org Guatá. */
export const fetchLogoUrl = createServerFn({ method: "GET" }).handler(async () => {
  const { getLogoUrl } = await import("@/lib/branding.server");
  try {
    return { url: await getLogoUrl() };
  } catch {
    return { url: null as string | null };
  }
});

/** Painel: logo da organização ativa. */
export const fetchActiveOrgLogoUrl = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { requireActiveOrganization } = await import("@/lib/auth-context.server");
    const { getLogoUrlForOrganization } = await import("@/lib/branding.server");
    try {
      const orgId = await requireActiveOrganization(context.userId);
      return { url: await getLogoUrlForOrganization(orgId), organizationId: orgId };
    } catch {
      return { url: null as string | null, organizationId: null as string | null };
    }
  });

const uploadSchema = z.object({
  base64: z.string().min(10).max(3_000_000),
  contentType: z.enum([
    "image/png",
    "image/jpeg",
    "image/webp",
    "image/svg+xml",
  ]),
});

export const uploadLogo = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i) => uploadSchema.parse(i))
  .handler(async ({ data, context }) => {
    const { requireActiveOrganization, getPanelAuthContext } = await import(
      "@/lib/auth-context.server"
    );
    const { userCanManageOrgTeam } = await import("@/lib/organizations.server");
    const { saveLogoForOrganization } = await import("@/lib/branding.server");
    const orgId = await requireActiveOrganization(context.userId);
    const ctx = await getPanelAuthContext(context.userId);
    const can =
      ctx.isPlatformAdmin || (await userCanManageOrgTeam(context.userId, orgId));
    if (!can) throw new Error("Só dono/admin da agência ou admin Guatá pode trocar a logo.");
    return {
      url: await saveLogoForOrganization(orgId, data.base64, data.contentType),
      organizationId: orgId,
    };
  });

export const resetLogo = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { requireActiveOrganization, getPanelAuthContext } = await import(
      "@/lib/auth-context.server"
    );
    const { userCanManageOrgTeam } = await import("@/lib/organizations.server");
    const { clearLogoForOrganization } = await import("@/lib/branding.server");
    const orgId = await requireActiveOrganization(context.userId);
    const ctx = await getPanelAuthContext(context.userId);
    const can =
      ctx.isPlatformAdmin || (await userCanManageOrgTeam(context.userId, orgId));
    if (!can) throw new Error("Só dono/admin da agência ou admin Guatá pode restaurar a logo.");
    await clearLogoForOrganization(orgId);
    return { ok: true, organizationId: orgId };
  });
