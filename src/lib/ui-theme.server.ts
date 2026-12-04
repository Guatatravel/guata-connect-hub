import { supabaseAdmin } from "@/integrations/supabase/client.server";
import {
  DEFAULT_SIDEBAR_PRESET,
  isSidebarPreset,
  type SidebarPreset,
} from "@/lib/ui-theme.shared";

export async function getPlatformSidebarPreset(): Promise<SidebarPreset> {
  const { data } = await supabaseAdmin
    .from("platform_ai_policy")
    .select("sidebar_preset")
    .eq("id", 1)
    .maybeSingle();
  const raw = (data as { sidebar_preset?: string | null } | null)?.sidebar_preset;
  return isSidebarPreset(raw) ? raw : DEFAULT_SIDEBAR_PRESET;
}

export async function setPlatformSidebarPreset(preset: SidebarPreset): Promise<void> {
  const { error } = await supabaseAdmin
    .from("platform_ai_policy")
    .update({ sidebar_preset: preset } as never)
    .eq("id", 1);
  if (error) throw new Error(error.message);
}

export async function getOrgSidebarPreset(
  organizationId: string,
): Promise<SidebarPreset | null> {
  const { data } = await supabaseAdmin
    .from("organizations")
    .select("sidebar_preset")
    .eq("id", organizationId)
    .maybeSingle();
  const raw = (data as { sidebar_preset?: string | null } | null)?.sidebar_preset;
  return isSidebarPreset(raw) ? raw : null;
}

export async function setOrgSidebarPreset(
  organizationId: string,
  preset: SidebarPreset | null,
): Promise<void> {
  const { error } = await supabaseAdmin
    .from("organizations")
    .update({
      sidebar_preset: preset,
      updated_at: new Date().toISOString(),
    } as never)
    .eq("id", organizationId);
  if (error) throw new Error(error.message);
}

/** Resolve o preset efetivo: override da org ou ideal Guatá. */
export async function resolveEffectiveSidebarPreset(
  organizationId: string | null | undefined,
): Promise<{
  effective: SidebarPreset;
  orgPreset: SidebarPreset | null;
  platformPreset: SidebarPreset;
}> {
  const platformPreset = await getPlatformSidebarPreset();
  if (!organizationId) {
    return { effective: platformPreset, orgPreset: null, platformPreset };
  }
  const orgPreset = await getOrgSidebarPreset(organizationId);
  return {
    effective: orgPreset ?? platformPreset,
    orgPreset,
    platformPreset,
  };
}
