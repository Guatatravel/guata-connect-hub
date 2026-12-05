import { describe, expect, test } from "bun:test";
import {
  buildReservationWhatsAppText,
  reservationNotificationSchema,
} from "@/lib/reservation-notification.shared";

describe("reservationNotificationSchema", () => {
  test("exige to_phone e message_preview", () => {
    expect(reservationNotificationSchema.safeParse({}).success).toBe(false);
    expect(
      reservationNotificationSchema.safeParse({
        to_phone: "5567992123617",
        message_preview: "Oi",
      }).success,
    ).toBe(true);
  });
});

describe("buildReservationWhatsAppText", () => {
  test("partner menciona Descubra MS", () => {
    const text = buildReservationWhatsAppText({
      to_phone: "5567992123617",
      recipient_name: "Guilherme",
      sender_name: "Pousada Pantanal",
      sender_type: "partner",
      reservation_code: "RES-1",
      message_preview: "Check-in ok",
      action_url: "https://descubrams.com/descubrams/reservas",
    });
    expect(text).toContain("Pousada Pantanal");
    expect(text).toContain("Descubra MS");
    expect(text).toContain("Check-in ok");
    expect(text).toContain("https://descubrams.com/descubrams/reservas");
  });

  test("guest usa texto de painel", () => {
    const text = buildReservationWhatsAppText({
      to_phone: "5567992123617",
      recipient_name: "Ana",
      sender_name: "Turista",
      sender_type: "guest",
      reservation_code: "RES-2",
      message_preview: "Tem café?",
      action_url: "https://example.com",
    });
    expect(text).toContain("Responda pelo painel");
    expect(text).toContain("Turista");
  });
});
