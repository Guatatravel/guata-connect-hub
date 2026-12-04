import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
const presetSchema = z.enum(["black", "blue", "teal", "green", "indigo"]);

export const fetchUiThemeSettings = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { getPanelAuthContext } = await import("@/lib/auth-context.server");
    const { resolveEffectiveSidebarPreset } = await import("@/lib/ui-theme.server");
    const { userCanManageOrgTeam } = await import("@/lib/organizations.server");
    const ctx = await getPanelAuthContext(context.userId);
    const theme = await resolveEffectiveSidebarPreset(ctx.activeOrganizationId);
    const canEditOrg = ctx.activeOrganizationId
      ? await userCanManageOrgTeam(context.userId, ctx.activeOrganizationId)
      : false;
    return {
      ...theme,
      canEditOrg,
      canEditPlatform: ctx.isPlatformAdmin,
    };
  });

export const setOrgUiTheme = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i) =>
    z
      .object({
        preset: presetSchema.nullable(),
      })
      .parse(i),
  )
  .handler(async ({ data, context }) => {
    const { requireActiveOrganization } = await import("@/lib/auth-context.server");
    const { userCanManageOrgTeam } = await import("@/lib/organizations.server");
    const { setOrgSidebarPreset, resolveEffectiveSidebarPreset } = await import(
      "@/lib/ui-theme.server"
    );
    const orgId = await requireActiveOrganization(context.userId);
    if (!(await userCanManageOrgTeam(context.userId, orgId))) {
      throw new Error("Só dono ou admin da agência pode alterar a aparência.");
    }
    await setOrgSidebarPreset(orgId, data.preset as never);
    return resolveEffectiveSidebarPreset(orgId);
  });

export const setPlatformUiTheme = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i) => z.object({ preset: presetSchema }).parse(i))
  .handler(async ({ data, context }) => {
    const { getPanelAuthContext } = await import("@/lib/auth-context.server");
    const ctx = await getPanelAuthContext(context.userId);
    if (!ctx.isPlatformAdmin) throw new Error("Acesso restrito à administração Guatá.");
    const { setPlatformSidebarPreset, resolveEffectiveSidebarPreset } = await import(
      "@/lib/ui-theme.server"
    );
    await setPlatformSidebarPreset(data.preset as never);
    return resolveEffectiveSidebarPreset(ctx.activeOrganizationId);
  });
