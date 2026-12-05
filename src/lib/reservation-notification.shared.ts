import { z } from "zod";

/** Payload do Descubra MS → notificação WhatsApp (somente Guatá). */
export const reservationNotificationSchema = z.object({
  to_phone: z.string().trim().min(10).max(20),
  recipient_name: z.string().trim().max(120).optional(),
  sender_name: z.string().trim().max(120).optional(),
  sender_type: z.enum(["partner", "guest"]).optional().default("partner"),
  reservation_code: z.string().trim().max(80).optional(),
  message_preview: z.string().trim().min(1).max(1500),
  action_url: z.string().trim().url().max(500).optional(),
});

export type ReservationNotificationInput = z.infer<typeof reservationNotificationSchema>;

export function buildReservationWhatsAppText(input: ReservationNotificationInput): string {
  const name = input.recipient_name?.trim();
  const helloPartner = name ? `Olá, ${name}! 🌿` : "Olá! 🌿";
  const helloGuest = name ? `Olá, ${name}! 🔔` : "Olá! 🔔";
  const sender = input.sender_name?.trim() || "alguém";
  const code = input.reservation_code?.trim() || "sua reserva";
  const preview = input.message_preview.trim();
  const url =
    input.action_url?.trim() || "https://descubrams.com/descubrams/reservas";

  if (input.sender_type === "guest") {
    return [
      helloGuest,
      `Você recebeu uma nova mensagem de *${sender}* sobre a reserva *${code}*:`,
      "",
      `💬 "${preview}"`,
      "",
      "Responda pelo painel:",
      `👉 ${url}`,
    ].join("\n");
  }

  return [
    helloPartner,
    `*${sender}* acabou de responder sobre sua reserva *${code}* no Descubra MS:`,
    "",
    `💬 "${preview}"`,
    "",
    "Para conversar e ver detalhes, acesse:",
    `👉 ${url}`,
  ].join("\n");
}
