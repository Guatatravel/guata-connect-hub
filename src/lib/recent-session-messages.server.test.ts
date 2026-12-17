import { describe, expect, test } from "bun:test";
import { loadRecentSessionMessages } from "./recent-session-messages.server";

function fakeClient(total: number, fails = false) {
  const rows = Array.from({ length: total }, (_, index) => ({
    id: String(index).padStart(5, "0"),
    author: "user",
    text: index === total - 1 ? "Oi" : `Mensagem ${index}`,
    created_at: new Date(index * 1000).toISOString(),
    metadata: {},
  }));
  const orders: Array<{ column: string; ascending: boolean }> = [];
  const query = {
    select: () => query,
    eq: (column: string, value: string) => {
      expect(column).toBe("session_id");
      expect(value).toBe("session-test");
      return query;
    },
    order: (column: string, options: { ascending: boolean }) => {
      orders.push({ column, ascending: options.ascending });
      return query;
    },
    limit: async (limit: number) => {
      const sorted = [...rows].sort((a, b) => {
        for (const order of orders) {
          const key = order.column as "created_at" | "id";
          const result = a[key].localeCompare(b[key]);
          if (result) return order.ascending ? result : -result;
        }
        return 0;
      });
      return { data: sorted.slice(0, Math.min(limit, 1000)), error: fails ? { message: "failure" } : null };
    },
  };
  const client = { from: (table: string) => { expect(table).toBe("messages"); return query; } };
  return { client: client as unknown as Parameters<typeof loadRecentSessionMessages>[0], orders };
}

describe("recent conversation history", () => {
  test("reopening a 1069-message chat keeps the latest Oi in chronological order", async () => {
    const { client, orders } = fakeClient(1069);
    for (let reload = 0; reload < 2; reload++) {
      const messages = await loadRecentSessionMessages(client, "session-test");
      expect(messages).toHaveLength(1000);
      expect(messages[0]?.id).toBe("00069");
      expect(messages.at(-1)?.text).toBe("Oi");
      expect(messages.every((row, index) => index === 0 || row.created_at >= messages[index - 1]!.created_at)).toBe(true);
    }
    expect(orders.slice(0, 2)).toEqual([
      { column: "created_at", ascending: false },
      { column: "id", ascending: false },
    ]);
  });
  test("internal summaries also read the latest 200 messages", async () => {
    const { client } = fakeClient(1069);
    const messages = await loadRecentSessionMessages(client, "session-test", 200);
    expect(messages).toHaveLength(200);
    expect(messages[0]?.id).toBe("00869");
    expect(messages.at(-1)?.text).toBe("Oi");
  });
  test("empty history is valid, a failed read is not an empty history", async () => {
    expect(await loadRecentSessionMessages(fakeClient(0).client, "session-test")).toEqual([]);
    await expect(loadRecentSessionMessages(fakeClient(1, true).client, "session-test")).rejects.toThrow("Não foi possível carregar");
  });
});