import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";

/** Read a bounded recent window, then restore chronological display order. */
export async function loadRecentSessionMessages(
  client: Pick<SupabaseClient<Database>, "from">,
  sessionId: string,
  limit = 1000,
) {
  const { data, error } = await client
    .from("messages")
    .select("id, author, text, created_at, metadata")
    .eq("session_id", sessionId)
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(limit);
  if (error) throw new Error("Não foi possível carregar o histórico da conversa.");
  return (data ?? []).reverse();
}