import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "authorization, content-type",
};

const schema = z.object({
  sessionId: z.string().min(4).max(100),
  message: z.string().trim().min(1).max(1500),
  pageContext: z.string().max(120).optional(),
  history: z
    .array(z.object({ role: z.enum(["user", "assistant"]), content: z.string().max(2000) }))
    .max(20)
    .optional(),
  lead: z
    .object({
      origem: z.string().max(120).nullable().optional(),
      destino: z.string().max(120).nullable().optional(),
      datas: z.string().max(120).nullable().optional(),
      pessoas: z.string().max(120).nullable().optional(),
      interesse: z.string().max(120).nullable().optional(),
    })
    .optional(),
});

function safeEqual(a: string, b: string) {
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}

// Limite simples por sessão (por instância): 20 mensagens/minuto.
const hits = new Map<string, number[]>();
function limited(key: string) {
  const now = Date.now();
  const arr = (hits.get(key) ?? []).filter((t) => now - t < 60_000);
  arr.push(now);
  hits.set(key, arr);
  if (hits.size > 5000) hits.clear();
  return arr.length > 20;
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, "Content-Type": "application/json" } });

export const Route = createFileRoute("/api/public/site-chat")({
  server: {
    handlers: {
      OPTIONS: async () => new Response(null, { status: 204, headers: CORS }),
      POST: async ({ request }) => {
        const key = process.env.SITE_CHAT_API_KEY;
        if (!key) return json({ error: "not_configured" }, 503);
        if (!safeEqual(request.headers.get("authorization") ?? "", `Bearer ${key}`)) {
          return json({ error: "unauthorized" }, 401);
        }
        let body: unknown;
        try {
          body = await request.json();
        } catch {
          return json({ error: "invalid_json" }, 400);
        }
        const parsed = schema.safeParse(body);
        if (!parsed.success) return json({ error: "invalid_input" }, 400);
        if (limited(parsed.data.sessionId)) return json({ error: "rate_limited" }, 429);
        try {
          const { runSiteChat } = await import("@/lib/site-chat.server");
          return json(await runSiteChat(parsed.data));
        } catch (e) {
          console.error("[site-chat]", e);
          return json(
            {
              reply: "Tive um probleminha agora. Pode tentar de novo em instantes ou falar com a equipe no WhatsApp?",
              error: "unavailable",
            },
            200,
          );
        }
      },
    },
  },
});
