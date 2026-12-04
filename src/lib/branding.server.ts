/**
 * Logo do portal por organização. Arquivo no bucket privado "branding";
 * o painel/login recebem URL assinada temporária.
 */
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { getGuataOrganizationId } from "@/lib/organizations.server";

const BUCKET = "branding";

async function ensureOrgSettingsRow(organizationId: string) {
  const { data } = await supabaseAdmin
    .from("channel_settings")
    .select("id, logo_url")
    .eq("organization_id", organizationId)
    .maybeSingle();
  if (data) return data;
  const { data: created, error } = await supabaseAdmin
    .from("channel_settings")
    .insert({ organization_id: organizationId, singleton: false })
    .select("id, logo_url")
    .single();
  if (error) throw new Error(error.message);
  return created;
}

export async function getLogoUrlForOrganization(
  organizationId: string,
): Promise<string | null> {
  const row = await ensureOrgSettingsRow(organizationId);
  const path = row?.logo_url as string | null | undefined;
  if (!path) return null;
  const { data, error } = await supabaseAdmin.storage
    .from(BUCKET)
    .createSignedUrl(path, 60 * 60 * 24 * 7);
  if (error) {
    console.error("[branding] signed url:", error.message);
    return null;
  }
  return data?.signedUrl ?? null;
}

/** Login / landing: logo da org Guatá. */
export async function getLogoUrl(): Promise<string | null> {
  const guataId = await getGuataOrganizationId();
  return getLogoUrlForOrganization(guataId);
}

export async function saveLogoForOrganization(
  organizationId: string,
  base64: string,
  contentType: string,
): Promise<string | null> {
  const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
  const ext =
    contentType === "image/svg+xml"
      ? "svg"
      : contentType === "image/jpeg"
        ? "jpg"
        : contentType === "image/webp"
          ? "webp"
          : "png";
  const path = `org/${organizationId}/logo-${Date.now()}.${ext}`;
  const { error } = await supabaseAdmin.storage
    .from(BUCKET)
    .upload(path, bytes, { contentType, upsert: true });
  if (error) throw new Error(`Falha no storage da logo: ${error.message}`);

  const row = await ensureOrgSettingsRow(organizationId);
  const old = row?.logo_url as string | null | undefined;
  const { error: upErr } = await supabaseAdmin
    .from("channel_settings")
    .update({ logo_url: path, updated_at: new Date().toISOString() } as never)
    .eq("id", row.id);
  if (upErr) throw new Error(upErr.message);

  if (old && old !== path) {
    await supabaseAdmin.storage.from(BUCKET).remove([old]);
  }
  return getLogoUrlForOrganization(organizationId);
}

/** @deprecated use saveLogoForOrganization — mantido para Guatá. */
export async function saveLogo(
  base64: string,
  contentType: string,
): Promise<string | null> {
  const guataId = await getGuataOrganizationId();
  return saveLogoForOrganization(guataId, base64, contentType);
}

export async function clearLogoForOrganization(organizationId: string): Promise<void> {
  const row = await ensureOrgSettingsRow(organizationId);
  const old = row?.logo_url as string | null | undefined;
  await supabaseAdmin
    .from("channel_settings")
    .update({ logo_url: null, updated_at: new Date().toISOString() } as never)
    .eq("id", row.id);
  if (old) await supabaseAdmin.storage.from(BUCKET).remove([old]);
}

export async function clearLogo(): Promise<void> {
  const guataId = await getGuataOrganizationId();
  await clearLogoForOrganization(guataId);
}
