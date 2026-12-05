import { createFileRoute } from "@tanstack/react-router";
import { reservationNotificationSchema } from "@/lib/reservation-notification.shared";

function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

const json = (body: unknown, status: number) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });

/**
 * Descubra MS → WhatsApp oficial Guatá.
 * POST /api/webhooks/reservation-notification
 * Authorization: Bearer <GUATA_CHANNEL_API_KEY>
 */
export const Route = createFileRoute("/api/webhooks/reservation-notification")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { resolveChannelApiKey } = await import("@/lib/channel-api-key.server");
        const key = await resolveChannelApiKey();
        if (!key) {
          return json({ ok: false, error: "webhook_nao_configurado" }, 503);
        }
        const auth = request.headers.get("authorization") ?? "";
        if (!timingSafeEqual(auth, `Bearer ${key}`)) {
          return json({ ok: false, error: "unauthorized" }, 401);
        }

        let raw: unknown;
        try {
          raw = await request.json();
        } catch {
          return json({ ok: false, error: "invalid_json" }, 400);
        }

        const parsed = reservationNotificationSchema.safeParse(raw);
        if (!parsed.success) {
          const missingPhone = !String((raw as { to_phone?: unknown })?.to_phone ?? "").trim();
          const missingPreview = !String(
            (raw as { message_preview?: unknown })?.message_preview ?? "",
          ).trim();
          if (missingPhone || missingPreview) {
            return json(
              {
                ok: false,
                error: "to_phone e message_preview são obrigatórios",
              },
              400,
            );
          }
          return json({ ok: false, error: "payload_invalido" }, 400);
        }

        try {
          const { sendReservationNotification } = await import(
            "@/lib/reservation-notification.server"
          );
          const result = await sendReservationNotification(parsed.data);
          if (!result.ok) {
            return json({ ok: false, error: result.error }, 502);
          }
          return json(
            {
              ok: true,
              message_id: result.messageId,
              sent_at: result.sentAt,
            },
            200,
          );
        } catch (e) {
          console.error("[reservation-notification]", e);
          return json(
            {
              ok: false,
              error: e instanceof Error ? e.message : "erro_interno",
            },
            502,
          );
        }
      },
    },
  },
});
