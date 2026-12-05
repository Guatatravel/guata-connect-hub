/**
 * Disparo Guatá-only: notificação de mensagem de reserva do Descubra MS
 * no WhatsApp oficial da org Guatá (linha descubra). Nunca usa canal de outra agência.
 */
import { getGuataOrganizationId } from "@/lib/organizations.server";
import { sendWhatsAppText } from "@/lib/meta-send.server";
import {
  buildReservationWhatsAppText,
  type ReservationNotificationInput,
} from "@/lib/reservation-notification.shared";

export async function sendReservationNotification(
  input: ReservationNotificationInput,
): Promise<{ ok: true; messageId: string; sentAt: string } | { ok: false; error: string }> {
  const text = buildReservationWhatsAppText(input);
  const organizationId = await getGuataOrganizationId();
  const result = await sendWhatsAppText(
    { organizationId, line: "descubra" },
    input.to_phone,
    text,
    { previewUrl: true },
  );

  if (!result.ok) {
    return { ok: false, error: result.reason || "falha_ao_enviar" };
  }

  return {
    ok: true,
    messageId: result.messageId || "",
    sentAt: new Date().toISOString(),
  };
}
