import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

async function requirePlatformAdmin(userId: string) {
  const { getPanelAuthContext } = await import("@/lib/auth-context.server");
  const ctx = await getPanelAuthContext(userId);
  if (!ctx.isPlatformAdmin) throw new Error("Acesso restrito à administração Guatá.");
  return ctx;
}

function publicAppOrigin(): string {
  const raw =
    process.env.GUATA_PUBLIC_APP_URL?.trim() ||
    process.env.PUBLIC_APP_URL?.trim() ||
    process.env.VITE_APP_URL?.trim() ||
    "";
  return raw.replace(/\/$/, "") || "https://guata-connect-hub.lovable.app";
}

export const fetchChannelApiKeySettings = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await requirePlatformAdmin(context.userId);
    const { getChannelApiKeyStatus } = await import("@/lib/channel-api-key.server");
    const status = await getChannelApiKeyStatus();
    return {
      ...status,
      webhookUrl: `${publicAppOrigin()}/api/webhooks/reservation-notification`,
    };
  });

export const saveChannelApiKey = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i) =>
    z
      .object({
        key: z.string().trim().min(16).max(200).optional(),
        generate: z.boolean().optional(),
      })
      .refine((v) => v.generate || (v.key && v.key.length >= 16), {
        message: "Informe uma chave ou peça para gerar.",
      })
      .parse(i),
  )
  .handler(async ({ data, context }) => {
    await requirePlatformAdmin(context.userId);
    const { generateChannelApiKey, setChannelApiKey, getChannelApiKeyStatus } = await import(
      "@/lib/channel-api-key.server"
    );
    const key = data.generate ? generateChannelApiKey() : data.key!.trim();
    await setChannelApiKey(key);
    const status = await getChannelApiKeyStatus();
    // Devolve a chave só nesta resposta (gerar/salvar) — depois o painel não lê de novo.
    return { ...status, keyOnce: key };
  });

export const clearChannelApiKeySettings = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await requirePlatformAdmin(context.userId);
    const { clearChannelApiKey, getChannelApiKeyStatus } = await import(
      "@/lib/channel-api-key.server"
    );
    await clearChannelApiKey();
    return getChannelApiKeyStatus();
  });
