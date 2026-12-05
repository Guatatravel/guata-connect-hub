import { randomBytes } from "node:crypto";
import { supabaseAdmin } from "@/integrations/supabase/client.server";

export function generateChannelApiKey(): string {
  return randomBytes(32).toString("base64url");
}

/** Preferência: banco (painel). Fallback: env GUATA_CHANNEL_API_KEY. */
export async function resolveChannelApiKey(): Promise<string | null> {
  const { data } = await supabaseAdmin
    .from("platform_ai_policy")
    .select("channel_api_key")
    .eq("id", 1)
    .maybeSingle();
  const fromDb = (data as { channel_api_key?: string | null } | null)?.channel_api_key?.trim();
  if (fromDb) return fromDb;
  const fromEnv = process.env.GUATA_CHANNEL_API_KEY?.trim();
  return fromEnv || null;
}

export async function getChannelApiKeyStatus(): Promise<{
  hasKey: boolean;
  source: "database" | "env" | "none";
}> {
  const { data } = await supabaseAdmin
    .from("platform_ai_policy")
    .select("channel_api_key")
    .eq("id", 1)
    .maybeSingle();
  const fromDb = (data as { channel_api_key?: string | null } | null)?.channel_api_key?.trim();
  if (fromDb) return { hasKey: true, source: "database" };
  if (process.env.GUATA_CHANNEL_API_KEY?.trim()) return { hasKey: true, source: "env" };
  return { hasKey: false, source: "none" };
}

export async function setChannelApiKey(key: string): Promise<void> {
  const trimmed = key.trim();
  if (trimmed.length < 16) throw new Error("A chave precisa ter pelo menos 16 caracteres.");
  const { error } = await supabaseAdmin
    .from("platform_ai_policy")
    .update({ channel_api_key: trimmed } as never)
    .eq("id", 1);
  if (error) throw new Error(error.message);
}

export async function clearChannelApiKey(): Promise<void> {
  const { error } = await supabaseAdmin
    .from("platform_ai_policy")
    .update({ channel_api_key: null } as never)
    .eq("id", 1);
  if (error) throw new Error(error.message);
}
